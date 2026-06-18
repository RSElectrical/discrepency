# Stock Discrepancy Log

Internal warehouse log for stock discrepancies.

## What it tracks

- SKU, discrepancy quantity, date, issue type, warehouse name, and warehouse notes.
- Daily grouped view of all logged discrepancies.
- Office actions for marking a discrepancy as seen or resolved.
- Warehouse action for logging stock taken out to fix a discrepancy.
- Timeline entries for each update.

## Useful Commands

```bash
pnpm run dev
pnpm run build
pnpm run lint
```

## Netlify deployment

This repository is ready to connect to Netlify from the `main` branch.
Netlify will use `netlify.toml`, install with `pnpm`, and run `pnpm run build`.

The deployed app stores discrepancy records in Netlify Blobs under the
`stock-discrepancy-log` store. Local development stores records in
`.data/stock-discrepancies.json`, which is ignored by Git.

The previous Cloudflare/Sites build path is still available with:

```bash
pnpm run build:cloudflare
pnpm run dev:cloudflare
```
