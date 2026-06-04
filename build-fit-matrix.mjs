import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const graphPath = process.env.PRODUCT_GRAPH_PATH;
if (!graphPath) {
  throw new Error("Set PRODUCT_GRAPH_PATH to a private Packrift product graph CSV before rebuilding the matrix.");
}
const outDir = path.join(root, "data");
const publicDataDir = path.join(root, "public", "data");
const artifactDate = "2026-05-28";
const topK = 20;
const supportPublicUrls = 28;

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (quoted) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  if (cell.length || row.length) row.push(cell);
  if (row.length) rows.push(row);
  const [headers, ...data] = rows;
  return data.filter((r) => r.some((v) => String(v || "").trim())).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] || ""])));
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140) || "packrift";
}

function num(value) {
  const n = Number(String(value || "").replace(/[$,]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function pct(from, to) {
  return from && to ? Number((((to - from) / from) * 100).toFixed(2)) : null;
}

function safeRound(value, places = 2) {
  return Number.isFinite(value) ? Number(value.toFixed(places)) : null;
}

function dims(product) {
  return [product.length, product.width, product.height].filter(Boolean);
}

function sortedDims(product) {
  return dims(product).sort((a, b) => b - a);
}

function familyLabel(value) {
  return String(value || "packaging_supplies").replaceAll("_", " ").trim() || "packaging supplies";
}

function compactProduct(row, index, usedSlugs) {
  const sku = String(row.sku || row.variant_id || `row-${index + 1}`).trim();
  const title = String(row.title || sku).trim();
  const handle = String(row.handle || "").trim();
  const baseSlug = `${slugify(sku)}-${slugify(handle || title)}`.slice(0, 180);
  const seen = usedSlugs.get(baseSlug) || 0;
  usedSlugs.set(baseSlug, seen + 1);
  const slug = seen ? `${baseSlug}-${seen + 1}` : baseSlug;
  const length = num(row.metafield_length_in || row.title_length_in);
  const width = num(row.metafield_width_in || row.title_width_in);
  const height = num(row.metafield_height_in || row.title_height_in);
  const weight = num(row.weight_value);
  const price = num(row.price);
  const inventory = Number(row.inventory);
  const volume = length && width && height ? length * width * height : null;
  const missing = [];
  if (!length || !width || !height) missing.push("complete_dimensions");
  if (!weight) missing.push("weight");
  if (!price) missing.push("price");
  return {
    id: index + 1,
    slug,
    sku,
    title,
    handle,
    family: row.family || "packaging_supplies",
    familyLabel: familyLabel(row.family),
    productType: row.product_type || familyLabel(row.family),
    productUrl: `https://packrift.com/products/${handle}`,
    offerId: row.offer_id || "",
    productId: row.product_id || "",
    variantId: row.variant_id || "",
    price,
    inventory: Number.isFinite(inventory) ? inventory : null,
    weight,
    weightUnit: row.weight_unit || "",
    length,
    width,
    height,
    volume: safeRound(volume),
    dimensionsStatus: row.dimensions_status || "",
    merchantStatus: row.merchant_status || "",
    merchantAvailability: row.merchant_availability || "",
    imageStatus: row.image_status || "",
    primaryImageUrl: row.primary_image_url || "",
    sourceRowHash: row.source_row_hash || "",
    missing,
  };
}

function scorePair(source, target) {
  const sd = sortedDims(source);
  const td = sortedDims(target);
  const completeDims = sd.length === 3 && td.length === 3;
  const dimPenalty = completeDims ? sd.reduce((sum, d, i) => sum + Math.abs(td[i] - d) / Math.max(d, 0.01), 0) / 3 : 1;
  const volumePenalty = source.volume && target.volume ? Math.abs(Math.log(target.volume / source.volume)) : 0.75;
  const weightPenalty = source.weight && target.weight ? Math.min(Math.abs(target.weight - source.weight) / Math.max(source.weight, 0.01), 1.5) : 0.5;
  const pricePenalty = source.price && target.price ? Math.min(Math.abs(target.price - source.price) / Math.max(source.price, 0.01), 1.5) : 0.35;
  const raw = 100 - dimPenalty * 48 - volumePenalty * 22 - weightPenalty * 12 - pricePenalty * 8;
  const score = Math.max(0, Math.min(100, raw));
  const containsByDims = completeDims && td.every((d, i) => d >= sd[i]);
  const relationshipType = containsByDims && target.volume >= source.volume
    ? "larger_same_family_candidate"
    : target.volume && source.volume && Math.abs(target.volume - source.volume) / source.volume <= 0.12
      ? "near_size_same_family_candidate"
      : "same_family_review_candidate";
  return {
    fitScore: safeRound(score, 1),
    dimensionDeltaPct: safeRound(dimPenalty * 100, 2),
    volumeDeltaPct: pct(source.volume, target.volume),
    weightDeltaPct: pct(source.weight, target.weight),
    priceDeltaPct: pct(source.price, target.price),
    relationshipType,
  };
}

function relationshipRow(source, target, rank, metrics) {
  return {
    sourceSku: source.sku,
    targetSku: target.sku,
    rank,
    fitScore: metrics.fitScore,
    relationshipType: metrics.relationshipType,
    family: source.family,
    familyLabel: source.familyLabel,
    sourceTitle: source.title,
    targetTitle: target.title,
    sourceUrl: source.productUrl,
    targetUrl: target.productUrl,
    sourceSlug: source.slug,
    targetSlug: target.slug,
    sourceDimensionsIn: [source.length, source.width, source.height],
    targetDimensionsIn: [target.length, target.width, target.height],
    sourceVolumeCuIn: source.volume,
    targetVolumeCuIn: target.volume,
    volumeDeltaPct: metrics.volumeDeltaPct,
    weightDeltaPct: metrics.weightDeltaPct,
    priceDeltaPct: metrics.priceDeltaPct,
    guardrail: "Review candidate only. Packrift has not approved this SKU as a substitute; verify material, quantity, live price, stock, freight, and buyer use case on Packrift.com.",
  };
}

function csvEscape(value) {
  const text = Array.isArray(value) ? value.join(" x ") : String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function makeCsv(rows) {
  const headers = [
    "sourceSku",
    "targetSku",
    "rank",
    "fitScore",
    "relationshipType",
    "family",
    "sourceTitle",
    "targetTitle",
    "sourceUrl",
    "targetUrl",
    "sourceDimensionsIn",
    "targetDimensionsIn",
    "volumeDeltaPct",
    "weightDeltaPct",
    "priceDeltaPct",
  ];
  return `${headers.join(",")}\n${rows.map((row) => headers.map((h) => csvEscape(row[h])).join(",")).join("\n")}\n`;
}

function sha256(body) {
  return crypto.createHash("sha256").update(body).digest("hex");
}

function main() {
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(publicDataDir, { recursive: true });
  const sourceRows = parseCsv(fs.readFileSync(graphPath, "utf8"));
  const statusCounts = sourceRows.reduce((acc, row) => {
    const status = row.status || "missing";
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {});
  const usedSlugs = new Map();
  const products = sourceRows
    .filter((row) => row.status === "AI_APPROVE" && row.handle && row.sku && row.title && row.product_id && row.variant_id)
    .map((row, index) => compactProduct(row, index, usedSlugs))
    .filter((product) => product.length && product.width && product.height && product.price && product.weight);
  const byFamily = products.reduce((acc, product) => {
    if (!acc[product.family]) acc[product.family] = [];
    acc[product.family].push(product);
    return acc;
  }, {});
  const topRelationships = [];
  let fullSameFamilyOrderedPairs = 0;
  const familySummary = Object.entries(byFamily).map(([family, rows]) => {
    fullSameFamilyOrderedPairs += rows.length * Math.max(rows.length - 1, 0);
    return {
      family,
      familyLabel: rows[0].familyLabel,
      products: rows.length,
      orderedPairs: rows.length * Math.max(rows.length - 1, 0),
      topKRelationships: rows.length * Math.min(topK, Math.max(rows.length - 1, 0)),
      productTypes: [...new Set(rows.map((p) => p.productType).filter(Boolean))].slice(0, 25),
    };
  }).sort((a, b) => b.products - a.products);
  for (const rows of Object.values(byFamily)) {
    for (const source of rows) {
      const ranked = rows
        .filter((target) => target.sku !== source.sku)
        .map((target) => ({ target, metrics: scorePair(source, target) }))
        .sort((a, b) => b.metrics.fitScore - a.metrics.fitScore || Math.abs(a.metrics.volumeDeltaPct || 0) - Math.abs(b.metrics.volumeDeltaPct || 0))
        .slice(0, topK);
      ranked.forEach((entry, index) => topRelationships.push(relationshipRow(source, entry.target, index + 1, entry.metrics)));
    }
  }
  const files = new Map();
  files.set("products.json", JSON.stringify(products));
  files.set("families.json", JSON.stringify(familySummary, null, 2));
  files.set("top-fit-relationships.jsonl", `${topRelationships.map((row) => JSON.stringify(row)).join("\n")}\n`);
  files.set("top-fit-relationships.csv", makeCsv(topRelationships));
  files.set("sample-fit-relationships.jsonl", `${topRelationships.slice(0, 2500).map((row) => JSON.stringify(row)).join("\n")}\n`);
  files.set("product-top-candidates.json", JSON.stringify(topRelationships.reduce((acc, row) => {
    if (!acc[row.sourceSku]) acc[row.sourceSku] = [];
    acc[row.sourceSku].push({
      targetSku: row.targetSku,
      targetSlug: row.targetSlug,
      rank: row.rank,
      fitScore: row.fitScore,
      relationshipType: row.relationshipType,
      volumeDeltaPct: row.volumeDeltaPct,
      weightDeltaPct: row.weightDeltaPct,
      priceDeltaPct: row.priceDeltaPct,
    });
    return acc;
  }, {})));
  const manifest = {
    artifactDate,
    sourceGraph: graphPath,
    sourceRows: sourceRows.length,
    sourceStatusCounts: statusCounts,
    completeApprovedProducts: products.length,
    skippedRows: sourceRows.length - products.length,
    familyCount: familySummary.length,
    fullSameFamilyOrderedPairs,
    publishedTopKPerProduct: topK,
    publishedTopKRelationships: topRelationships.length,
    crawlableSkuPages: products.length,
    crawlableFamilyPages: familySummary.length,
    crawlableOwnedUrlCount: products.length + familySummary.length + supportPublicUrls,
    crawlablePackriftMentions: products.length * Math.min(topK, 20) + topRelationships.length + familySummary.length,
    guardrails: [
      "This is an owned Packrift fit and substitution research asset, not a third-party backlink or referring-domain win.",
      "Relationships are review candidates only; Packrift has not approved substitutes from this static matrix.",
      "The score uses same-family dimension, volume, weight, and source price proximity from the current source graph.",
      "Live price, stock, checkout, freight, fit approval, and purchasing decisions remain on Packrift.com.",
      "AI_FIX, AI_HOLD, incomplete-dimension, missing-price, and missing-weight rows are excluded from the public fit matrix.",
      "The full same-family pair universe is counted as dataset scope, not as crawlable backlink pages.",
    ],
  };
  files.set("manifest.json", JSON.stringify(manifest, null, 2));
  const checksums = [...files.entries()].map(([name, body]) => `${sha256(body)}  data/${name}`).join("\n") + "\n";
  files.set("CHECKSUMS.sha256", checksums);
  const runtimeFiles = new Set(["products.json", "families.json", "manifest.json", "product-top-candidates.json"]);
  for (const [name, body] of files) {
    fs.writeFileSync(path.join(publicDataDir, name), body);
    if (runtimeFiles.has(name)) fs.writeFileSync(path.join(outDir, name), body);
  }
  console.log(JSON.stringify(manifest, null, 2));
}

main();
