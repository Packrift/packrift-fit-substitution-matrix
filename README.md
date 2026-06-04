# Packrift SKU Fit + Substitution Matrix Public Source

This repository is the public source-of-record package for the Packrift SKU Fit + Substitution Matrix:

https://packrift-fit-substitution-matrix.vercel.app/

The matrix is a read-only Packrift-owned public corpus that turns AI-approved, complete product records into same-family fit and substitution review candidates. It is not a third-party backlink, directory submission, live quote, freight approval, checkout action, approved substitute list, or product-fit guarantee.

## Included Public Corpus

- App source for the public Vercel matrix generator: `api/app.js`
- Sanitized rebuild script: `build-fit-matrix.mjs`
- Public Vercel routing config: `vercel.json`
- Public manifests and source data: `data/` and `public/data/`
- Public generated sidecars: sitemap, robots, `llms.txt`, OpenAPI JSON/YAML, Agent Manifest, AI plugin manifest, DataPackage, RO-Crate, DCAT, DataCite, CFF, Croissant metadata, and checksum files
- Five representative generated HTML samples for source/readback parity checks

The live sitemap currently contains 2,547 unique URLs. The public manifest records 2,510 complete approved products, 50,092 published top-fit relationship rows, 2,231,322 same-family ordered candidate pairs, and 100,301 crawlable owned Packrift mentions.

## Rebuild Boundary

`build-fit-matrix.mjs` is included for source transparency, but it intentionally requires `PRODUCT_GRAPH_PATH` to be set before rebuilding. The private Packrift product graph CSV is not included in this repository.

## Boundary

This package contains only already-public source code, public data, sanitized rebuild logic, and public generated sidecars for the Fit + Substitution Matrix. It excludes Vercel project state, deployment receipts, IndexNow receipts, Wayback receipts, Not Human Search receipts, local QA bodies/headers, original status files, local source paths, credentials, tokens, vendor pricing, internal margin math, customer records, order records, cart records, payment records, private freight data, private feed operations, checkout promises, live availability guarantees, live price guarantees, substitute-approval claims, carrier-rule-compliance claims, solver-optimality claims, third-party endorsement claims, and search-ranking claims.

Current price, inventory, freight, checkout, and purchasing decisions stay on Packrift.com.

## Count Treatment

For the Packrift authority ledger, GitHub repo counts as one verified third-party source surface after public GitHub readback passes. Software Heritage counts as one verified non-GitHub archive/source surface only after the SWH request reaches `succeeded/full` or equivalent `save_task_status: succeeded` plus `visit_status: full` with a non-null snapshot, the snapshot maps to the corrected GitHub commit, and archived file checksums match the local package.

Do not count raw files, API views, README views, browser duplicates, the already-counted live Fit + Substitution Matrix routes, the existing Fit + Substitution Gateway source package, sitemap URLs, live sidecars, IndexNow receipts, Wayback captures, the already-counted Not Human Search report, Packrift.com product pages, or this local package folder separately.

## Validation

The validation receipt for this package is `package-validation-2026-06-04-0626-UTC.json`.
