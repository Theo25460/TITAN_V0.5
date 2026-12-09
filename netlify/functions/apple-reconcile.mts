// Netlify compiles this TypeScript entrypoint with esbuild; the implementation stays testable as a plain module.
// Scheduled hourly (UTC). Nothing is exposed to players: Netlify invokes it, and it does nothing unless APPLE_BILLING_ENABLED=true.
export { default } from '../../functions/apple-reconcile.mjs';
export const config = { schedule: '37 * * * *' };
