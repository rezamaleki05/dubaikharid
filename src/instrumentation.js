// Never inherit a shared production callback origin on isolated Vercel previews.
// NextAuth parses its URL during module evaluation, before any request handler.
export function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.VERCEL_ENV !== 'preview') return;
  const host = process.env.VERCEL_URL;
  if (!host || !/^[a-z0-9-]+\.vercel\.app$/i.test(host)) return;
  process.env.NEXTAUTH_URL = 'https://' + host;
  process.env.NEXTAUTH_URL_INTERNAL = process.env.NEXTAUTH_URL;
}
