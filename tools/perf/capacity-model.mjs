#!/usr/bin/env node
// D1 — capacity and FinOps model. Every input is either measured (web request budget JSON, production readings JSON) or an
// explicit assumption named in ASSUMPTIONS; the output CSV gives, per scenario, requests, egress and database growth, and the
// share of each free-plan quota they use. Usage:
//   node tools/perf/capacity-model.mjs [--budget docs/v2/performance/raw/web-request-budget.after.json] [--out file.csv]
// It models the web client (the bench measures it); the Android app reads the same RPCs and is counted with the same figures,
// which is an approximation listed in FINOPS_CAPACITY.md.
import { readFileSync, writeFileSync } from 'node:fs';

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const ROOT = new URL('../..', import.meta.url).pathname;
const readJSON = p => JSON.parse(readFileSync(p.startsWith('/') ? p : `${ROOT}/${p}`, 'utf8'));
const prod = readJSON('docs/v2/performance/raw/production-readings.json');
const Q = prod.quotas_free_plan;

const CATALOGUE = new Set(['sports', 'achievements_config', 'global_config', 'mobs', 'bosses', 'creatures', 'talents', 'fun_stats', 'shop_items'].map(t => `GET /rest/v1/${t}`));
function perSession(budgetPath) {
  const b = readJSON(budgetPath), pages = Object.values(b.pages);
  const loads = pages.map(p => p.loadRequests.median), returns = pages.map(p => p.requestsPerReturn.median);
  const catalogueReads = Object.entries(pages[0].loadRequests.byEndpoint).filter(([k]) => CATALOGUE.has(k)).reduce((s, [, n]) => s + n, 0);
  const avg = xs => xs.reduce((a, c) => a + c, 0) / xs.length;
  return { sha: b.sha, firstLoad: Math.max(...loads), nextLoad: Math.max(0, avg(loads) - catalogueReads), perReturn: avg(returns), catalogueReads };
}

// Measured: row JSON of the catalogues read at a cold start (production, 08/12/2026), in KB.
const CATALOGUE_KB_RAW = 880 + 9.1 + 0.2 + 3.2 + 4.4 + 5.1 + 5.4 + 22.5;
const GZIP_RATIO = 416356 / 30600; // measured on the shipped sports catalogue; the API's own compression is UNKNOWN
// Assumptions (not measured: each one is a sensitivity of the model, see FINOPS_CAPACITY.md).
const ASSUMPTIONS = {
  pageKB: 15,            // account reads of one page (profile, history manifest, progression…), uncompressed
  returnKB: 6,           // account reads of one full tab-return refresh, uncompressed
  dbKBPerDauDay: 7,      // one session row, ~3 analytics events, one reconciliation report, audit rows
  peakHourShare: 0.15,   // share of a day's requests in its busiest hour
  catalogueSessionsShare: 1.0, // share of sessions that start more than 10 minutes after the previous one (catalogue re-read)
  sportsChangesPerMonth: 2,    // changes of public.sports in production per month (each one makes every client read it again)
};
const SPORTS_KB = 880, SPORTS_CEILING_DAYS = 7, VERSION_KB = 0.03;
const PROFILES = {
  low: { dauMau: 0.10, sessions: 1, pages: 3, returns: 2 },
  central: { dauMau: 0.20, sessions: 2, pages: 5, returns: 3 },
  high: { dauMau: 0.35, sessions: 3, pages: 8, returns: 5 },
};
const MAUS = [50, 500, 2000, 5000, 10000, 50000];

// sportsVersion: the sports table is read in full only on a first visit, once per SPORTS_CEILING_DAYS and after each change;
// every other session asks only its version (VERSION_KB).
function model(s, catalogueKB, sportsKB = 0) {
  const rows = [];
  for (const mau of MAUS) for (const [name, p] of Object.entries(PROFILES)) {
    const dau = mau * p.dauMau;
    const reqPerDau = p.sessions * (s.firstLoad + (p.pages - 1) * s.nextLoad + p.returns * s.perReturn);
    const visitDays = 30 * p.dauMau;
    const sportsReadsPerVisitDay = Math.min(visitDays, 30 / SPORTS_CEILING_DAYS + ASSUMPTIONS.sportsChangesPerMonth) / visitDays;
    const catalogueKBPerDau = sportsKB
      ? p.sessions * ASSUMPTIONS.catalogueSessionsShare * (catalogueKB - sportsKB + VERSION_KB) + sportsReadsPerVisitDay * sportsKB
      : p.sessions * ASSUMPTIONS.catalogueSessionsShare * catalogueKB;
    const kbPerDau = catalogueKBPerDau + p.sessions * (p.pages * ASSUMPTIONS.pageKB + p.returns * (s.perReturn > 1 ? ASSUMPTIONS.returnKB : 0.5));
    const reqMonth = dau * reqPerDau * 30, egressGBMonth = dau * kbPerDau * 30 / 1024 / 1024;
    const peakRps = dau * reqPerDau * ASSUMPTIONS.peakHourShare / 3600;
    const dbMBYear = dau * ASSUMPTIONS.dbKBPerDauDay * 365 / 1024;
    rows.push({ mau, profile: name, dau: Math.round(dau), reqPerDau: +reqPerDau.toFixed(1), reqMonth: Math.round(reqMonth), peakRps: +peakRps.toFixed(2), peakRpsX3: +(peakRps * 3).toFixed(2), peakRpsX10: +(peakRps * 10).toFixed(2), egressGBMonth: +egressGBMonth.toFixed(2), egressPctFree: Math.round(100 * egressGBMonth / Q.egress_uncached_gb_month), dbMBYear: +dbMBYear.toFixed(1), dbPctFreeYear: Math.round(100 * (36 + dbMBYear) / Q.database_size_mb_per_project), mauPctFree: +(100 * mau / Q.mau).toFixed(1) });
  }
  return rows;
}

const budgets = { before: arg('before', 'docs/v2/performance/raw/web-request-budget.before.json'), after: arg('after', 'docs/v2/performance/raw/web-request-budget.after.json') };
const out = [];
for (const [state, path] of Object.entries(budgets)) {
  const s = perSession(path);
  for (const [compression, kb] of [['raw', CATALOGUE_KB_RAW], ['gzip-estimate', CATALOGUE_KB_RAW / GZIP_RATIO]]) {
    for (const r of model(s, kb)) out.push({ state, sha: s.sha.slice(0, 8), compression, ...r });
  }
  // Projection, not a measurement: backlog #6 as coded (sports catalogue version), once the proposed migration is applied.
  if (state === 'after') for (const [compression, kb, sportsKB] of [['raw', CATALOGUE_KB_RAW, SPORTS_KB], ['gzip-estimate', CATALOGUE_KB_RAW / GZIP_RATIO, SPORTS_KB / GZIP_RATIO]]) {
    for (const r of model(s, kb, sportsKB)) out.push({ state: 'projection-sports-version', sha: s.sha.slice(0, 8), compression, ...r });
  }
}
const header = Object.keys(out[0]);
const csv = [header.join(','), ...out.map(r => header.map(k => r[k]).join(','))].join('\n') + '\n';
const file = arg('out', null);
if (file) writeFileSync(file, csv); else process.stdout.write(csv);
console.error(JSON.stringify({ catalogueKBRaw: +CATALOGUE_KB_RAW.toFixed(1), catalogueKBGzipEstimate: +(CATALOGUE_KB_RAW / GZIP_RATIO).toFixed(1), assumptions: ASSUMPTIONS, before: perSession(budgets.before), after: perSession(budgets.after) }));
