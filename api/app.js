const crypto = require("crypto");
const fs = require("fs");
const pathModule = require("path");
const products = require("../data/products.json");
const families = require("../data/families.json");
const manifest = require("../data/manifest.json");
const topCandidates = require("../data/product-top-candidates.json");

const indexNowKey = "1697c6f1c4239a6775244fac04d0d322";
const agentManifestUpdatedAt = "2026-05-31T19:03:16Z";
const relatedPackriftAssets = [
  {
    title: "Packrift Operations Resource Graph",
    url: "https://packrift-operations-resource-graph.vercel.app/",
    description: "AI-approved Packrift product operation records for procurement, warehouse, packing, and AI-commerce workflows.",
  },
  {
    title: "Packrift packaging tools hub",
    url: "https://packrift.com/pages/tools",
    description: "Buyer-facing calculators, tools, and Packrift resource links on the live commerce domain.",
  },
];
const productBySlug = new Map(products.map((product) => [product.slug, product]));
const productBySku = new Map(products.map((product) => [product.sku, product]));
const productsByFamily = products.reduce((acc, product) => {
  if (!acc[product.family]) acc[product.family] = [];
  acc[product.family].push(product);
  return acc;
}, {});

const supportPaths = [
  "/",
  "/methodology",
  "/families",
  "/api",
  "/api/v1",
  "/openapi.json",
  "/openapi.yaml",
  "/.well-known/openapi.json",
  "/.well-known/ai-plugin.json",
  "/agent-manifest.json",
  "/.well-known/agent-manifest.json",
  "/llms.txt",
  "/data/manifest.json",
  "/data/products.json",
  "/data/families.json",
  "/data/top-fit-relationships.jsonl",
  "/data/top-fit-relationships.csv",
  "/data/sample-fit-relationships.jsonl",
  "/data/CHECKSUMS.sha256",
  "/metadata.json",
  "/croissant.jsonld",
  "/datapackage.json",
  "/ro-crate-metadata.json",
  "/dcat.jsonld",
  "/datacite.json",
  "/CITATION.cff",
  "/checksums.sha256",
  `/${indexNowKey}.txt`,
];

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120) || "packrift";
}

function baseUrl(req) {
  const host = req.headers.host || "localhost";
  const isLocal = host.includes("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
  const proto = req.headers["x-forwarded-proto"] || (isLocal ? "http" : "https");
  return `${proto}://${host}`;
}

function json(value) {
  return JSON.stringify(value, null, 2);
}

function jsonForScript(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function dims(product) {
  return product.length && product.width && product.height ? `${product.length} x ${product.width} x ${product.height} in` : "source missing";
}

function money(value) {
  return Number.isFinite(value) ? `$${value.toFixed(2)}` : "source missing";
}

function pct(value) {
  return Number.isFinite(value) ? `${value > 0 ? "+" : ""}${value}%` : "n/a";
}

function send(res, status, body, type = "text/html; charset=utf-8") {
  res.statusCode = status;
  res.setHeader("content-type", type);
  res.setHeader("cache-control", "public, max-age=3600, s-maxage=86400");
  res.end(body);
}

function relatedAssetHtml() {
  return `<section class="panel"><h2>Related Packrift-owned resources</h2><ul>${relatedPackriftAssets.map((asset) => `<li><a href="${esc(asset.url)}">${esc(asset.title)}</a> - ${esc(asset.description)}</li>`).join("")}</ul><p class="muted">These are Packrift-owned discovery resources. They should not be counted as third-party referring-domain wins.</p></section>`;
}

function relatedAssetText() {
  return relatedPackriftAssets.map((asset) => `- ${asset.title}: ${asset.url} - ${asset.description}`).join("\n");
}

function page(title, description, body, canonical, extraSchema = []) {
  const siteRoot = canonical.replace(/\/(?:methodology|families(?:\/[^/]+)?|products\/[^/]+|404)$/, "/");
  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url: canonical,
      publisher: { "@type": "Organization", name: "Packrift", url: "https://packrift.com/" },
      isPartOf: { "@type": "WebSite", name: "Packrift SKU Fit + Substitution Matrix", url: siteRoot },
      relatedLink: relatedPackriftAssets.map((asset) => asset.url),
    },
    ...extraSchema,
  ];
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(canonical)}">
  <link rel="alternate" type="application/json" href="${esc(siteRoot.replace(/\/$/, ""))}/openapi.json">
  ${schemas.map((schema) => `<script type="application/ld+json">${jsonForScript(schema)}</script>`).join("\n  ")}
  <style>
    :root{color-scheme:light;--ink:#172026;--muted:#596672;--line:#d8e0e8;--soft:#f3f6f8;--panel:#fff;--accent:#17615d;--blue:#234d82}
    *{box-sizing:border-box}
    body{margin:0;font-family:Arial,Helvetica,sans-serif;color:var(--ink);background:#f7f8fa;line-height:1.5}
    header,main,footer{max-width:1180px;margin:0 auto;padding:18px}
    header{display:flex;gap:16px;align-items:center;justify-content:space-between;border-bottom:1px solid var(--line)}
    nav{display:flex;gap:14px;flex-wrap:wrap}
    nav a,a{color:var(--blue);text-decoration:none}
    h1{font-size:34px;line-height:1.12;margin:24px 0 10px;letter-spacing:0}
    h2{font-size:22px;margin:28px 0 10px;letter-spacing:0}
    img.product{width:120px;height:120px;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:8px}
    .lead{font-size:18px;max-width:820px}
    .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
    .metric,.panel{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:14px}
    .metric strong{font-size:24px;display:block;color:var(--accent)}
    .hero{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:22px;align-items:start}
    table{width:100%;border-collapse:collapse;background:#fff}
    th,td{border-bottom:1px solid #e4e9ef;padding:8px;text-align:left;vertical-align:top;font-size:14px}
    th{background:#eef3f8}
    code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.94em}
    .muted{color:var(--muted)}
    .pill{display:inline-block;background:#e8f2f1;border:1px solid #c7dedb;color:#214b49;border-radius:999px;padding:2px 8px;font-size:12px}
    @media(max-width:720px){header,.hero{display:block}nav{margin-top:8px}h1{font-size:28px}img.product{width:96px;height:96px;margin-top:12px}th,td{font-size:13px}}
  </style>
</head>
<body>
  <header><a href="/">Packrift SKU Fit Matrix</a><nav><a href="/methodology">Methodology</a><a href="/families">Families</a><a href="https://packrift-operations-resource-graph.vercel.app/">Operations Graph</a><a href="/llms.txt">llms.txt</a><a href="/sitemap.xml">Sitemap</a><a href="https://packrift.com/">Packrift.com</a></nav></header>
  <main>${body}</main>
  <footer><p class="muted">Owned Packrift resource corpus. Fit rows are review candidates only, not substitute approvals, live quotes, third-party backlinks, or referring-domain wins.</p></footer>
</body>
</html>`;
}

function dataDownloads(base) {
  return [
    { path: "/data/manifest.json", title: "Matrix manifest", type: "application/json" },
    { path: "/data/products.json", title: "Complete AI-approved SKU records", type: "application/json" },
    { path: "/data/families.json", title: "Family summary", type: "application/json" },
    { path: "/data/top-fit-relationships.jsonl", title: "Top fit relationships JSONL", type: "application/x-ndjson" },
    { path: "/data/top-fit-relationships.csv", title: "Top fit relationships CSV", type: "text/csv" },
    { path: "/data/sample-fit-relationships.jsonl", title: "Sample fit relationships JSONL", type: "application/x-ndjson" },
    { path: "/metadata.json", title: "MLCommons Croissant 1.1 metadata", type: 'application/ld+json; profile="http://mlcommons.org/croissant/1.1"' },
    { path: "/datapackage.json", title: "Frictionless Data Package metadata", type: "application/json" },
    { path: "/ro-crate-metadata.json", title: "RO-Crate metadata", type: "application/json" },
    { path: "/dcat.jsonld", title: "DCAT JSON-LD metadata", type: "application/ld+json" },
    { path: "/datacite.json", title: "DataCite-ready metadata", type: "application/json" },
    { path: "/CITATION.cff", title: "Citation metadata", type: "text/plain" },
    { path: "/checksums.sha256", title: "SHA-256 checksums", type: "text/plain" },
  ].map((item) => ({ ...item, url: `${base}${item.path}` }));
}

function datasetSchema(base) {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Packrift SKU Fit + Substitution Matrix",
    description: "Source-backed same-family fit and substitution review candidates for AI-approved Packrift packaging SKUs.",
    url: `${base}/`,
    creator: { "@type": "Organization", name: "Packrift", url: "https://packrift.com/" },
    publisher: { "@type": "Organization", name: "Packrift", url: "https://packrift.com/" },
    dateModified: manifest.artifactDate,
    license: "https://packrift.com/policies/terms-of-service",
    citation: relatedPackriftAssets.map((asset) => asset.url),
    variableMeasured: ["Packrift SKU", "same-family candidate", "dimension proximity", "volume delta", "weight delta", "price delta", "review guardrail"],
    distribution: dataDownloads(base).map((item) => ({
      "@type": "DataDownload",
      name: item.title,
      encodingFormat: item.type,
      contentUrl: item.url,
    })),
  };
}

function agentManifest(base) {
  return {
    spec_version: "agentmanifest-0.3",
    name: "Packrift SKU Fit + Substitution Matrix",
    version: "1.0.1",
    description:
      "Packrift SKU Fit + Substitution Matrix is a free, no-auth public reference asset for same-family packaging SKU fit research over AI-approved Packrift product records. Agents can inspect source-backed candidate rows, SKU pages, family summaries, and downloadable dataset sidecars without treating candidate rows as approved substitutes, live quotes, checkout actions, or third-party endorsements.",
    homepage: `${base}/`,
    documentation: `${base}/llms.txt`,
    categories: ["commerce", "logistics", "engineering", "computing"],
    primary_category: "reference",
    endpoints: [
      {
        path: "/llms.txt",
        method: "GET",
        description: "Fetch the compact agent-readable overview, counts, data downloads, and safe-use notes.",
        parameters: [],
        response_description: "Plain text guide for using the Packrift fit matrix safely.",
      },
      {
        path: "/api",
        method: "GET",
        description: "Fetch a JSON index of public fit matrix endpoints and dataset counts.",
        parameters: [],
        response_description: "JSON endpoint catalog with manifest, OpenAPI, downloads, sitemap, related assets, and count treatment.",
      },
      {
        path: "/openapi.json",
        method: "GET",
        description: "Fetch the OpenAPI map for read-only fit matrix resources.",
        parameters: [],
        response_description: "OpenAPI 3.1 document for home, methodology, family, product, and dataset routes.",
      },
      {
        path: "/sitemap.xml",
        method: "GET",
        description: "Enumerate crawlable fit matrix pages and metadata sidecars.",
        parameters: [],
        response_description: "XML sitemap covering support paths, family pages, and complete AI-approved SKU pages.",
      },
      {
        path: "/data/manifest.json",
        method: "GET",
        description: "Fetch matrix counts, source scope, guardrails, and owned URL totals.",
        parameters: [],
        response_description: "JSON manifest with source rows, complete approved products, pair-universe counts, top-K row counts, and caveats.",
      },
      {
        path: "/data/products.json",
        method: "GET",
        description: "Download complete AI-approved Packrift SKU records used by the matrix.",
        parameters: [],
        response_description: "JSON array of Packrift SKU records with dimensions, source price, family, and Packrift product URLs.",
      },
      {
        path: "/data/top-fit-relationships.jsonl",
        method: "GET",
        description: "Download source-to-target same-family review candidates as JSONL.",
        parameters: [],
        response_description: "Newline-delimited records with source SKU, candidate SKU, fit score, deltas, and guardrails.",
      },
      {
        path: "/products/1066-10x6x6-ect-32-kraft-long-corrugated-boxes-25-bundle",
        method: "GET",
        description: "Read a representative SKU fit-candidate page.",
        parameters: [],
        response_description: "HTML SKU page with source facts, candidate rows, and static review caveats.",
      },
    ],
    authentication: {
      required: false,
      type: "none",
      instructions: null,
    },
    pricing: {
      model: "free",
      free_tier: {
        queries_per_day: null,
        queries_per_month: null,
      },
      paid_tier: null,
      support_url: "https://packrift.com/pages/contact",
    },
    payment: null,
    rate_limits: {
      requests_per_minute: null,
      requests_per_day: null,
    },
    reliability: {
      maintained_by: "organization",
      status_url: null,
      expected_uptime_pct: null,
    },
    agent_notes:
      `Use this manifest as a read-only entry point for Packrift same-family SKU fit research across ${manifest.completeApprovedProducts} complete AI-approved SKU pages and ${manifest.publishedTopKRelationships} published top-K review rows. Access is free, and no account, credential, token, API key, password, checkout, carrier account, or payment is required for the public files listed here. Do not present candidate rows as approved substitutes or exact replacements unless live Packrift.com product facts, material, pack count, buyer use case, price, inventory, freight, and checkout state are separately verified.`,
    contact: {
      email: "farhan@packrift.com",
      support_url: "https://packrift.com/pages/contact",
      github: "https://github.com/Packrift",
    },
    listing_requested: true,
    last_updated: agentManifestUpdatedAt,
  };
}

function candidateRows(product) {
  return (topCandidates[product.sku] || []).map((candidate) => {
    const target = productBySku.get(candidate.targetSku);
    return { candidate, target };
  }).filter((row) => row.target);
}

function home(req, res) {
  const base = baseUrl(req);
  const sample = products.slice(0, 14).map((p) => `<tr><td><a href="/products/${esc(p.slug)}">${esc(p.sku)}</a></td><td>${esc(p.title)}</td><td>${esc(p.familyLabel)}</td><td>${esc(dims(p))}</td></tr>`).join("");
  const body = `<section class="hero"><div><h1>Packrift SKU fit and substitution matrix</h1><p class="lead">A public, source-backed Packrift dataset for same-family packaging fit research. It exposes SKU pages, downloadable relationship files, and metadata sidecars without claiming substitute approval.</p></div><img class="product" src="${esc(products[0].primaryImageUrl)}" alt="${esc(products[0].title)}"></section>
  <section class="grid">
    <div class="metric"><strong>${manifest.completeApprovedProducts.toLocaleString("en-US")}</strong>complete AI-approved SKU pages</div>
    <div class="metric"><strong>${manifest.fullSameFamilyOrderedPairs.toLocaleString("en-US")}</strong>same-family ordered pair universe</div>
    <div class="metric"><strong>${manifest.publishedTopKRelationships.toLocaleString("en-US")}</strong>published top-${manifest.publishedTopKPerProduct} review candidates</div>
    <div class="metric"><strong>${manifest.crawlableOwnedUrlCount.toLocaleString("en-US")}</strong>crawlable owned URLs in sitemap</div>
  </section>
  <section class="panel"><h2>Dataset guardrails</h2><ul>${manifest.guardrails.map((g) => `<li>${esc(g)}</li>`).join("")}</ul></section>
  ${relatedAssetHtml()}
  <section class="panel"><h2>Downloads</h2><ul>${dataDownloads(base).map((item) => `<li><a href="${esc(item.url)}">${esc(item.title)}</a> <span class="muted">${esc(item.type)}</span></li>`).join("")}</ul></section>
  <h2>Sample SKU pages</h2><table><thead><tr><th>SKU</th><th>Product</th><th>Family</th><th>Dimensions</th></tr></thead><tbody>${sample}</tbody></table>`;
  send(res, 200, page("Packrift SKU fit and substitution matrix", "Source-backed Packrift same-family fit and substitution review candidates for packaging SKUs.", body, `${base}/`, [datasetSchema(base)]));
}

function methodology(req, res) {
  const base = baseUrl(req);
  const body = `<h1>Methodology</h1>
  <section class="panel"><h2>Source gate</h2><p>The matrix starts with ${manifest.sourceRows.toLocaleString("en-US")} rows in the current Packrift source graph. It publishes only ${manifest.completeApprovedProducts.toLocaleString("en-US")} rows that are AI_APPROVE and have complete dimensions, weight, and source price. ${manifest.skippedRows.toLocaleString("en-US")} rows stay out of the public fit matrix.</p></section>
  <section class="panel"><h2>Scoring</h2><p>Each SKU is compared only against SKUs in the same Packrift family. The score is a weighted proximity prompt based on sorted dimensions, volume, source weight, and source price. It is intentionally conservative and does not inspect material, closure, label, live inventory, freight, or buyer use case.</p></section>
  <section class="panel"><h2>Count treatment</h2><p>The ${manifest.fullSameFamilyOrderedPairs.toLocaleString("en-US")} pair universe is dataset scope. The sitemap publishes SKU pages, family pages, and metadata pages as owned Packrift URLs. None of these are third-party backlinks or SEO-tool-visible referring-domain wins unless a separate public third-party page later verifies them.</p></section>
  ${relatedAssetHtml()}`;
  send(res, 200, page("Packrift fit matrix methodology", "How the Packrift SKU fit and substitution matrix is generated and counted.", body, `${base}/methodology`));
}

function familiesPage(req, res) {
  const base = baseUrl(req);
  const rows = families.map((family) => `<tr><td><a href="/families/${slugify(family.family)}">${esc(family.familyLabel)}</a></td><td>${family.products.toLocaleString("en-US")}</td><td>${family.orderedPairs.toLocaleString("en-US")}</td><td>${family.topKRelationships.toLocaleString("en-US")}</td></tr>`).join("");
  const body = `<h1>Packrift fit matrix families</h1><table><thead><tr><th>Family</th><th>SKUs</th><th>Pair universe</th><th>Published top-K rows</th></tr></thead><tbody>${rows}</tbody></table>`;
  send(res, 200, page("Packrift fit matrix families", "Family-level summary for the Packrift SKU fit and substitution matrix.", body, `${base}/families`));
}

function familyPage(req, res, slug) {
  const base = baseUrl(req);
  const family = families.find((f) => slugify(f.family) === slug);
  if (!family) return notFound(req, res);
  const rows = (productsByFamily[family.family] || []).slice(0, 600).map((p) => `<tr><td><a href="/products/${esc(p.slug)}">${esc(p.sku)}</a></td><td>${esc(p.title)}</td><td>${esc(dims(p))}</td><td>${esc(money(p.price))}</td></tr>`).join("");
  const body = `<h1>Packrift ${esc(family.familyLabel)} fit candidates</h1><section class="grid"><div class="metric"><strong>${family.products.toLocaleString("en-US")}</strong>complete SKUs</div><div class="metric"><strong>${family.orderedPairs.toLocaleString("en-US")}</strong>same-family ordered pairs</div><div class="metric"><strong>${family.topKRelationships.toLocaleString("en-US")}</strong>published top-K rows</div></section><p class="muted">Showing up to 600 SKU pages for scanability; the sitemap lists every SKU page.</p><table><thead><tr><th>SKU</th><th>Product</th><th>Dimensions</th><th>Source price</th></tr></thead><tbody>${rows}</tbody></table>`;
  send(res, 200, page(`Packrift ${family.familyLabel} fit candidates`, `Same-family fit candidate index for Packrift ${family.familyLabel}.`, body, `${base}/families/${slugify(family.family)}`));
}

function productPage(req, res, slug) {
  const base = baseUrl(req);
  const product = productBySlug.get(slug);
  if (!product) return notFound(req, res);
  const rows = candidateRows(product).map(({ candidate, target }) => `<tr><td>${candidate.rank}</td><td><a href="/products/${esc(target.slug)}">${esc(target.sku)}</a><br><span class="muted">${esc(target.title)}</span></td><td>${esc(candidate.fitScore)}</td><td>${esc(candidate.relationshipType.replaceAll("_", " "))}</td><td>${esc(dims(target))}</td><td>${esc(pct(candidate.volumeDeltaPct))}</td><td>${esc(pct(candidate.priceDeltaPct))}</td></tr>`).join("");
  const body = `<section class="hero"><div><h1>${esc(product.sku)} fit candidates</h1><p class="lead">${esc(product.title)}. Same-family review candidates are generated from Packrift source dimensions, volume, weight, and source price.</p></div>${product.primaryImageUrl ? `<img class="product" src="${esc(product.primaryImageUrl)}" alt="${esc(product.title)}">` : ""}</section>
  <section class="grid">
    <div class="metric"><strong>${esc(product.familyLabel)}</strong>family</div>
    <div class="metric"><strong>${esc(dims(product))}</strong>source dimensions</div>
    <div class="metric"><strong>${esc(money(product.price))}</strong>source price snapshot</div>
    <div class="metric"><strong><a href="${esc(product.productUrl)}">Packrift product</a></strong>live commerce source</div>
  </section>
  <section class="panel"><h2>Review caveat</h2><p>These are review candidates only. Packrift has not approved any target SKU as a substitute from this static matrix. Verify material, quantity, fit, live price, stock, freight, and the buyer use case on Packrift.com.</p></section>
  <h2>Top ${manifest.publishedTopKPerProduct} same-family candidates</h2><table><thead><tr><th>Rank</th><th>Candidate</th><th>Score</th><th>Type</th><th>Dimensions</th><th>Volume delta</th><th>Price delta</th></tr></thead><tbody>${rows}</tbody></table>`;
  send(res, 200, page(`${product.sku} Packrift fit candidates`, `Same-family fit and substitution review candidates for Packrift SKU ${product.sku}.`, body, `${base}/products/${product.slug}`));
}

function sitemap(req, res) {
  const base = baseUrl(req);
  const urls = [
    ...supportPaths.map((p) => `${base}${p}`),
    ...families.map((family) => `${base}/families/${slugify(family.family)}`),
    ...products.map((product) => `${base}/products/${product.slug}`),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((loc) => `  <url><loc>${esc(loc)}</loc><lastmod>${manifest.artifactDate}</lastmod></url>`).join("\n")}\n</urlset>\n`;
  send(res, 200, body, "application/xml; charset=utf-8");
}

function robots(req, res) {
  const base = baseUrl(req);
  send(res, 200, `User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nAllow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: ChatGPT-User\nAllow: /\n\nUser-agent: ClaudeBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`, "text/plain; charset=utf-8");
}

function llms(req, res) {
  const base = baseUrl(req);
  const downloads = dataDownloads(base).map((item) => `- ${item.title}: ${item.url}`).join("\n");
  send(res, 200, `# Packrift SKU Fit + Substitution Matrix\n\n- Home: ${base}/\n- Methodology: ${base}/methodology\n- Families: ${base}/families\n- API: ${base}/api\n- OpenAPI: ${base}/openapi.json\n- Agent Manifest: ${base}/.well-known/agent-manifest.json\n- Sitemap: ${base}/sitemap.xml\n- Complete SKU pages: ${manifest.completeApprovedProducts}\n- Same-family pair universe: ${manifest.fullSameFamilyOrderedPairs}\n- Published top-K review rows: ${manifest.publishedTopKRelationships}\n- Crawlable owned URLs: ${manifest.crawlableOwnedUrlCount}\n\n## Related Packrift-owned resources\n\n${relatedAssetText()}\n\n## Downloads\n\n${downloads}\n\nThis is an owned Packrift research asset. It is not a third-party backlink corpus and does not approve substitutes.\n`, "text/plain; charset=utf-8");
}

function apiIndex(req, res) {
  const base = baseUrl(req);
  send(res, 200, json({
    name: "Packrift SKU Fit + Substitution Matrix API",
    description: "Read-only public Packrift fit matrix endpoints for same-family packaging SKU review candidates.",
    base_url: base,
    openapi: `${base}/openapi.json`,
    agent_manifest: `${base}/.well-known/agent-manifest.json`,
    llms_txt: `${base}/llms.txt`,
    guardrail: "Review candidates only. This API does not approve substitutes, quote freight, place orders, or create third-party backlinks.",
    endpoints: {
      home: `${base}/`,
      methodology: `${base}/methodology`,
      families: `${base}/families`,
      product_page_template: `${base}/products/{slug}`,
      manifest: `${base}/data/manifest.json`,
      top_relationships_jsonl: `${base}/data/top-fit-relationships.jsonl`,
      top_relationships_csv: `${base}/data/top-fit-relationships.csv`,
      croissant: `${base}/metadata.json`,
      sitemap: `${base}/sitemap.xml`,
    },
    related_assets: relatedPackriftAssets,
    counts: manifest,
  }), "application/json; charset=utf-8");
}

function openApi(req, res) {
  const base = baseUrl(req);
  send(res, 200, json({
    openapi: "3.1.0",
    info: {
      title: "Packrift SKU Fit + Substitution Matrix",
      version: "2026-05-28",
      description: "Read-only public Packrift fit matrix for same-family packaging SKU review candidates. It does not approve substitutes or place orders.",
      termsOfService: "https://packrift.com/policies/terms-of-service",
    },
    servers: [{ url: base }],
    paths: {
      "/": { get: { summary: "Human-readable matrix home", responses: { "200": { description: "HTML page with counts and downloads" } } } },
      "/methodology": { get: { summary: "Scoring methodology and count treatment", responses: { "200": { description: "HTML methodology page" } } } },
      "/families": { get: { summary: "Family summary", responses: { "200": { description: "HTML family summary" } } } },
      "/products/{slug}": { get: { summary: "SKU fit candidate page", parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "HTML SKU candidate page" }, "404": { description: "Unknown SKU slug" } } } },
      "/data/manifest.json": { get: { summary: "Dataset manifest", responses: { "200": { description: "JSON count and guardrail manifest" } } } },
      "/data/top-fit-relationships.jsonl": { get: { summary: "Top fit relationships as JSONL", responses: { "200": { description: "Newline-delimited relationship records" } } } },
      "/metadata.json": { get: { summary: "Croissant metadata", responses: { "200": { description: "MLCommons Croissant metadata" } } } },
    },
  }), "application/json; charset=utf-8");
}

function openApiYaml(req, res) {
  const base = baseUrl(req);
  send(res, 200, `openapi: 3.1.0\ninfo:\n  title: Packrift SKU Fit + Substitution Matrix\n  version: "2026-05-28"\n  description: Read-only public Packrift fit matrix for same-family packaging SKU review candidates. It does not approve substitutes or place orders.\nservers:\n  - url: ${base}\npaths:\n  /:\n    get:\n      summary: Human-readable matrix home\n  /methodology:\n    get:\n      summary: Scoring methodology and count treatment\n  /families:\n    get:\n      summary: Family summary\n  /products/{slug}:\n    get:\n      summary: SKU fit candidate page\n      parameters:\n        - name: slug\n          in: path\n          required: true\n          schema:\n            type: string\n  /data/manifest.json:\n    get:\n      summary: Dataset manifest\n  /data/top-fit-relationships.jsonl:\n    get:\n      summary: Top fit relationships as JSONL\n  /metadata.json:\n    get:\n      summary: Croissant metadata\n`, "application/yaml; charset=utf-8");
}

function aiPlugin(req, res) {
  const base = baseUrl(req);
  send(res, 200, json({
    schema_version: "v1",
    name_for_human: "Packrift SKU Fit Matrix",
    name_for_model: "packrift_sku_fit_matrix",
    description_for_human: "Read-only Packrift packaging SKU fit and substitution review matrix.",
    description_for_model: "Use this read-only Packrift matrix to inspect same-family packaging SKU review candidates, dimensions, and dataset metadata. Do not treat candidates as approved substitutes or live quotes.",
    auth: { type: "none" },
    api: { type: "openapi", url: `${base}/openapi.json`, is_user_authenticated: false },
    logo_url: "https://packrift.com/favicon.ico",
    contact_email: "support@packrift.com",
    legal_info_url: "https://packrift.com/policies/terms-of-service",
  }), "application/json; charset=utf-8");
}

function publicData(req, res, requestPath) {
  const fileName = requestPath.split("/").pop();
  if (!/^[A-Za-z0-9._-]+$/.test(fileName)) return notFound(req, res);
  const filePath = pathModule.join(__dirname, "..", "public", "data", fileName);
  if (!fs.existsSync(filePath)) return notFound(req, res);
  const type = fileName.endsWith(".json")
    ? "application/json; charset=utf-8"
    : fileName.endsWith(".jsonl")
      ? "application/x-ndjson; charset=utf-8"
      : fileName.endsWith(".csv")
        ? "text/csv; charset=utf-8"
        : "text/plain; charset=utf-8";
  res.statusCode = 200;
  res.setHeader("content-type", type);
  res.setHeader("cache-control", "public, max-age=3600, s-maxage=86400");
  fs.createReadStream(filePath).pipe(res);
}

function datasetCard(base) {
  return `# Packrift SKU Fit + Substitution Matrix

## Summary

This Packrift-owned dataset exposes same-family fit and substitution review candidates for ${manifest.completeApprovedProducts.toLocaleString("en-US")} complete AI-approved packaging SKUs. It contains a full same-family ordered pair universe of ${manifest.fullSameFamilyOrderedPairs.toLocaleString("en-US")} candidate relationships and publishes the top ${manifest.publishedTopKPerProduct} review candidates per SKU as ${manifest.publishedTopKRelationships.toLocaleString("en-US")} machine-readable rows.

## Intended use

- Buyer comparison research
- Packaging substitution review prompts
- Warehouse and procurement workflow checks
- AI-commerce retrieval tests
- Dataset catalog review packets

## Guardrails

${manifest.guardrails.map((g) => `- ${g}`).join("\n")}

## Downloads

${dataDownloads(base).map((item) => `- [${item.title}](${item.url})`).join("\n")}

## Related Packrift-owned resources

${relatedPackriftAssets.map((asset) => `- [${asset.title}](${asset.url}) - ${asset.description}`).join("\n")}
`;
}

function croissant(base) {
  return {
    "@context": { "@language": "en", "@vocab": "https://schema.org/", cr: "http://mlcommons.org/croissant/", sc: "https://schema.org/", dct: "http://purl.org/dc/terms/" },
    "@type": "sc:Dataset",
    "@id": `${base}/`,
    conformsTo: "http://mlcommons.org/croissant/1.1",
    name: "Packrift SKU Fit + Substitution Matrix",
    description: "Source-backed same-family fit and substitution review candidates for AI-approved Packrift packaging SKUs.",
    url: `${base}/`,
    version: manifest.artifactDate,
    datePublished: manifest.artifactDate,
    dateModified: manifest.artifactDate,
    license: "https://packrift.com/policies/terms-of-service",
    citation: relatedPackriftAssets.map((asset) => asset.url),
    "cr:citeAs": `Packrift. (${manifest.artifactDate}). Packrift SKU Fit + Substitution Matrix. ${base}/data/dataset-card.md`,
    creator: { "@type": "sc:Organization", name: "Packrift", url: "https://packrift.com/" },
    publisher: { "@type": "sc:Organization", name: "Packrift", url: "https://packrift.com/" },
    keywords: ["Packrift", "packaging", "SKU fit", "substitution matrix", "procurement", "AI commerce"],
    isAccessibleForFree: true,
    "dct:accessRights": "Public read-only metadata and review candidates; live price, freight, checkout, and substitute approval remain on Packrift.com.",
    distribution: dataDownloads(base).slice(0, 6).map((item) => ({
      "@type": "cr:FileObject",
      "@id": item.url,
      name: item.title,
      contentUrl: item.url,
      encodingFormat: item.type,
    })),
    "cr:recordSet": [
      {
        "@type": "cr:RecordSet",
        name: "products",
        description: `${manifest.completeApprovedProducts.toLocaleString("en-US")} complete AI-approved Packrift SKU records.`,
        key: { "@id": "products/sku" },
        field: [
          { "@type": "cr:Field", "@id": "products/sku", name: "sku", dataType: "sc:Text", description: "Packrift SKU." },
          { "@type": "cr:Field", name: "family", dataType: "sc:Text", description: "Normalized Packrift family." },
          { "@type": "cr:Field", name: "productUrl", dataType: "sc:URL", description: "Canonical Packrift product URL." },
          { "@type": "cr:Field", name: "length", dataType: "sc:Float", description: "Length in inches." },
          { "@type": "cr:Field", name: "width", dataType: "sc:Float", description: "Width in inches." },
          { "@type": "cr:Field", name: "height", dataType: "sc:Float", description: "Height in inches." },
        ],
      },
      {
        "@type": "cr:RecordSet",
        name: "top_fit_relationships",
        description: `${manifest.publishedTopKRelationships.toLocaleString("en-US")} top-K same-family review candidate relationships.`,
        key: { "@id": "top_fit_relationships/sourceSku" },
        field: [
          { "@type": "cr:Field", "@id": "top_fit_relationships/sourceSku", name: "sourceSku", dataType: "sc:Text", description: "Source Packrift SKU." },
          { "@type": "cr:Field", name: "targetSku", dataType: "sc:Text", description: "Candidate target Packrift SKU." },
          { "@type": "cr:Field", name: "fitScore", dataType: "sc:Float", description: "Review-candidate proximity score." },
          { "@type": "cr:Field", name: "guardrail", dataType: "sc:Text", description: "Static candidate caveat." },
        ],
      },
    ],
    packriftCounts: manifest,
    relatedAssets: relatedPackriftAssets,
  };
}

function datapackage(base) {
  return {
    profile: "data-package",
    name: "packrift-sku-fit-substitution-matrix",
    title: "Packrift SKU Fit + Substitution Matrix",
    description: "Source-backed same-family fit and substitution review candidates for AI-approved Packrift packaging SKUs.",
    homepage: `${base}/`,
    version: manifest.artifactDate,
    created: manifest.artifactDate,
    contributors: [{ title: "Packrift", path: "https://packrift.com/", role: "publisher" }],
    licenses: [{ name: "LicenseRef-Packrift-Terms", title: "Packrift Terms of Service; separate open-data license not yet asserted", path: "https://packrift.com/policies/terms-of-service" }],
    resources: dataDownloads(base).slice(0, 6).map((item) => ({ name: item.path.split("/").pop().replaceAll(".", "-"), path: item.url, mediatype: item.type })),
    related_assets: relatedPackriftAssets,
    packrift_counts: manifest,
  };
}

function roCrate(base) {
  return {
    "@context": "https://w3id.org/ro/crate/1.1/context",
    "@graph": [
      { "@id": "ro-crate-metadata.json", "@type": "CreativeWork", conformsTo: { "@id": "https://w3id.org/ro/crate/1.1" }, about: { "@id": `${base}/` } },
      { "@id": `${base}/`, "@type": ["Dataset", "WebSite"], name: "Packrift SKU Fit + Substitution Matrix", description: "Source-backed same-family fit and substitution review candidates for AI-approved Packrift packaging SKUs.", datePublished: manifest.artifactDate, publisher: { "@id": "https://packrift.com/#organization" }, hasPart: dataDownloads(base).map((item) => ({ "@id": item.url })), mentions: relatedPackriftAssets.map((asset) => ({ "@id": asset.url })) },
      { "@id": "https://packrift.com/#organization", "@type": "Organization", name: "Packrift", url: "https://packrift.com/" },
      ...relatedPackriftAssets.map((asset) => ({ "@id": asset.url, "@type": ["Dataset", "CreativeWork"], name: asset.title, description: asset.description })),
      ...dataDownloads(base).map((item) => ({ "@id": item.url, "@type": "File", name: item.title, encodingFormat: item.type })),
    ],
  };
}

function dcat(base) {
  return {
    "@context": { dcat: "http://www.w3.org/ns/dcat#", dct: "http://purl.org/dc/terms/", foaf: "http://xmlns.com/foaf/0.1/" },
    "@id": `${base}/`,
    "@type": "dcat:Dataset",
    "dct:title": "Packrift SKU Fit + Substitution Matrix",
    "dct:description": "Source-backed same-family fit and substitution review candidates for AI-approved Packrift packaging SKUs.",
    "dct:publisher": { "@id": "https://packrift.com/#organization", "@type": "foaf:Organization", "foaf:name": "Packrift" },
    "dct:modified": manifest.artifactDate,
    "dct:relation": relatedPackriftAssets.map((asset) => asset.url),
    "dcat:keyword": ["Packrift", "packaging", "SKU fit", "substitution matrix", "AI commerce"],
    "dcat:distribution": dataDownloads(base).map((item) => ({ "@type": "dcat:Distribution", "dct:title": item.title, "dcat:mediaType": item.type, "dcat:downloadURL": item.url })),
  };
}

function datacite(base) {
  return { data: { type: "dois", attributes: { event: "draft", titles: [{ title: "Packrift SKU Fit + Substitution Matrix" }], creators: [{ name: "Packrift", nameType: "Organizational" }], publisher: "Packrift", publicationYear: 2026, types: { resourceTypeGeneral: "Dataset", resourceType: "SKU fit and substitution matrix" }, url: `${base}/`, descriptions: [{ descriptionType: "Abstract", description: "Source-backed same-family fit and substitution review candidates for AI-approved Packrift packaging SKUs." }], subjects: [{ subject: "Packaging procurement" }, { subject: "AI commerce" }, { subject: "SKU substitution" }], relatedIdentifiers: relatedPackriftAssets.map((asset) => ({ relatedIdentifier: asset.url, relatedIdentifierType: "URL", relationType: "IsSupplementedBy" })), rightsList: [{ rights: "Packrift Terms of Service; separate open-data license not yet asserted", rightsUri: "https://packrift.com/policies/terms-of-service" }] } } };
}

function citationCff(base) {
  return `cff-version: 1.2.0
message: "If you use this Packrift fit matrix, cite the public dataset card and Packrift source URL."
title: "Packrift SKU Fit + Substitution Matrix"
type: dataset
authors:
  - name: "Packrift"
    website: "https://packrift.com/"
date-released: "${manifest.artifactDate}"
url: "${base}/"
abstract: "Source-backed same-family fit and substitution review candidates for AI-approved Packrift packaging SKUs."
keywords:
  - packaging
  - SKU fit
  - substitution matrix
  - procurement
  - Packrift
`;
}

function checksumBody(base) {
  const dynamic = [
    ["/metadata.json", json(croissant(base))],
    ["/datapackage.json", json(datapackage(base))],
    ["/ro-crate-metadata.json", json(roCrate(base))],
    ["/dcat.jsonld", json(dcat(base))],
    ["/datacite.json", json(datacite(base))],
    ["/CITATION.cff", citationCff(base)],
  ];
  return dynamic.map(([file, body]) => `${sha256(body)}  ${file}`).join("\n") + "\n";
}

function notFound(req, res) {
  const base = baseUrl(req);
  send(res, 404, page("Packrift fit matrix page not found", "The requested Packrift fit matrix page was not found.", "<h1>Not found</h1><p>The sitemap lists the current public pages.</p>", `${base}/404`));
}

module.exports = (req, res) => {
  const url = new URL(req.url, baseUrl(req));
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return home(req, res);
  if (path === "/methodology") return methodology(req, res);
  if (path === "/families") return familiesPage(req, res);
  if (path.startsWith("/families/")) return familyPage(req, res, decodeURIComponent(path.split("/").pop()));
  if (path.startsWith("/products/")) return productPage(req, res, decodeURIComponent(path.split("/").pop()));
  if (path === "/sitemap.xml") return sitemap(req, res);
  if (path === "/robots.txt") return robots(req, res);
  if (path === "/llms.txt") return llms(req, res);
  if (path === "/api" || path === "/api/v1") return apiIndex(req, res);
  if (path === "/openapi.json" || path === "/.well-known/openapi.json" || path === "/swagger.json") return openApi(req, res);
  if (path === "/openapi.yaml") return openApiYaml(req, res);
  if (path === "/.well-known/ai-plugin.json" || path === "/ai-plugin.json") return aiPlugin(req, res);
  if (path === "/agent-manifest.json" || path === "/.well-known/agent-manifest.json") return send(res, 200, json(agentManifest(baseUrl(req))), "application/json; charset=utf-8");
  if (path === "/data/dataset-card.md" || path === "/README.md") return send(res, 200, datasetCard(baseUrl(req)), "text/markdown; charset=utf-8");
  if (path.startsWith("/data/")) return publicData(req, res, path);
  if (path === "/metadata.json" || path === "/croissant.jsonld") return send(res, 200, json(croissant(baseUrl(req))), 'application/ld+json; profile="http://mlcommons.org/croissant/1.1"; charset=utf-8');
  if (path === "/datapackage.json") return send(res, 200, json(datapackage(baseUrl(req))), "application/json; charset=utf-8");
  if (path === "/ro-crate-metadata.json") return send(res, 200, json(roCrate(baseUrl(req))), "application/json; charset=utf-8");
  if (path === "/dcat.jsonld") return send(res, 200, json(dcat(baseUrl(req))), "application/ld+json; charset=utf-8");
  if (path === "/datacite.json") return send(res, 200, json(datacite(baseUrl(req))), "application/json; charset=utf-8");
  if (path === "/CITATION.cff") return send(res, 200, citationCff(baseUrl(req)), "text/plain; charset=utf-8");
  if (path === "/checksums.sha256") return send(res, 200, checksumBody(baseUrl(req)), "text/plain; charset=utf-8");
  if (path === `/${indexNowKey}.txt`) return send(res, 200, indexNowKey, "text/plain; charset=utf-8");
  return notFound(req, res);
};
