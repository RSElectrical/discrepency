export function getDb(): never {
  throw new Error(
    "This Netlify build stores stock discrepancies with Netlify Blobs. Use db/discrepancies.ts for application data access."
  );
}
