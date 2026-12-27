// Netlify compiles this TypeScript entrypoint with esbuild; the implementation stays testable as a plain module.
// Four times an hour (UTC). Nothing is exposed to players: Netlify invokes it, and it does nothing unless PUSH_ENABLED=true.
export { default } from '../../functions/avis-envoi.mjs';
export const config = { schedule: '7,22,37,52 * * * *' };
