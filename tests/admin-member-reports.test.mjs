// E3 (E3-06, App Store rule 1.2): the team reads and decides the reports the apps send, from the admin page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const admin = fs.readFileSync(new URL('../js/admin.js', import.meta.url), 'utf8');
const sql = ['20261208220000_e3_content_moderation.sql', '20261207110100_guild_message_report.sql']
    .map(f => fs.readFileSync(new URL(`../supabase/proposed/${f}`, import.meta.url), 'utf8')).join('\n');

test('the admin page has a view for the members’ reports, reached from the menu', () => {
    assert.match(admin, /\{ id: 'member-reports', label: 'Signalements des membres', icon: '[^']+', custom: 'memberReports' \}/);
    assert.match(admin, /item\.custom === 'memberReports'\) await renderMemberReports\(force\)/);
});

test('it reads both queues and calls each resolver with an action the server accepts', () => {
    for (const fn of ['titan_content_reports_admin_list_v1', 'titan_guild_message_reports_admin_list_v1', 'titan_content_report_resolve_v1', 'titan_guild_message_report_resolve_v1']) {
        assert.ok(admin.includes(`'${fn}'`), `${fn} is called`);
        assert.ok(sql.includes(`function public.${fn}(`), `${fn} exists in a proposed migration`);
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
