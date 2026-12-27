// E3 (E3-06, App Store rule 1.2): the team reads and decides the reports the apps send, from the admin page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const admin = fs.readFileSync(new URL('../js/admin.js', import.meta.url), 'utf8');
const sql = ['20261208220000_e3_content_moderation.sql', '20261207110100_guild_message_report.sql']
    .map(f => fs.readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), 'utf8')).join('\n');

test('the admin page has a view for the members’ reports, reached from the menu', () => {
    assert.match(admin, /\{ id: 'member-reports', label: 'Signalements des membres', icon: '[^']+', custom: 'memberReports' \}/);
    assert.match(admin, /item\.custom === 'memberReports'\) await renderMemberReports\(force\)/);
});

test('it reads both queues and calls each resolver with an action the server accepts', () => {
    for (const fn of ['titan_content_reports_admin_list_v1', 'titan_guild_message_reports_admin_list_v1', 'titan_content_report_resolve_v1', 'titan_guild_message_report_resolve_v1']) {
        assert.ok(admin.includes(`'${fn}'`), `${fn} is called`);
        assert.ok(sql.includes(`function public.${fn}(`), `${fn} exists in a migration`);
    }
    assert.match(sql, /p_action not in \('dismiss', 'hide'\)/);
    assert.match(sql, /p_action not in \('dismiss', 'hide_message'\)/);
    assert.match(admin, /const hide = queue === 'guild' \? 'hide_message' : 'hide';/);
    assert.match(admin, /data-member-report-act="dismiss"/);
});

test('every value shown comes through escapeHtml, and a missing migration is named instead of failing', () => {
    const view = admin.slice(admin.indexOf('function memberReportRows'), admin.indexOf('async function resolveMemberReport'));
    for (const field of ['r.reason', 'r.details', 'r.sender', 'r.id', 'r.sameTarget']) assert.ok(view.includes(`escapeHtml(${field}`) || view.includes(`escapeHtml(REPORT_REASONS[${field}]`), `${field} escaped`);
    assert.match(view, /escapeHtml\(String\(text \|\| ''\)\.slice\(0, 300\)\)/);
    assert.match(view, /migration \$\{migration\} à appliquer/);
});

test('a report whose text went with an erased account says so, and keeps its two decisions', () => {
    const view = admin.slice(admin.indexOf('const MEMBER_REPORT_KINDS'), admin.indexOf('function memberReportTable'));
    const rows = new Function('escapeHtml', 'formatDate', 'REPORT_REASONS', 'buttonMarkup', `${view}; return memberReportRows;`)(String, String, {}, (label) => `[${label}]`);
    for (const [queue, report] of [['content', { kind: 'profile', snapshot: null }], ['guild', { sender: null, content: null }]]) {
        const row = rows([{ id: 'r', at: 'jour', reason: 'other', ...report }], queue);
        assert.match(row, /<small>Texte effacé avec le compte de son auteur\.<\/small>/);
        assert.doesNotMatch(row, /«\s*»|null/);
        assert.match(row, /\[Ignorer\][\s\S]*\[Masquer pour tous\]/);
    }
    assert.match(rows([{ id: 'r', at: 'jour', reason: 'other', kind: 'moment', snapshot: 'Bonjour' }], 'content'), /« Bonjour »/);
});
