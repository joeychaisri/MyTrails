const { chromium } = require('/home/joey/affiliate/scripts/node_modules/playwright-core');
const BASE = process.env.MT_BASE || 'http://127.0.0.1:4702';
const IMG = '/tmp/claude-1001/-home-joey/ec260f53-dfd2-543d-bf9c-402098527aa1/scratchpad/site/img/';
const results = [];
let browser;
async function page(role) {
  browser = browser || await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1.5, acceptDownloads: true });
  await ctx.addInitScript(r => { if (!localStorage.getItem('mt_role')) { localStorage.setItem('mt_role', r); localStorage.setItem('mt_org_id', 'org1'); localStorage.setItem('mt_org_name', 'Trail Events Co.'); } }, role);
  const p = await ctx.newPage(); p._errs = []; p.on('pageerror', e => p._errs.push(e.message.slice(0, 160)));
  p.go = async (path) => { await p.goto(BASE + path); await p.waitForTimeout(900); };
  p.txt = async () => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
  return p;
}
function expect(cond, msg) { if (!cond) throw new Error(msg); }
async function has(p, re, msg) { const t = await p.txt(); expect(re.test(t), (msg || 'missing ' + re) ); }
async function hasNot(p, re, msg) { const t = await p.txt(); expect(!re.test(t), (msg || 'unexpected ' + re)); }
async function t(id, role, journey, name, fn) {
  if (process.env.ONLY && !new RegExp(process.env.ONLY).test(id)) return;
  const p = await page(/^(admin|แอดมิน)/.test(role) ? 'admin' : 'organizer');
  const r = { id, role, journey, name, pass: false, note: '' };
  try { const note = await fn(p); r.pass = true; r.note = note || ''; if (p._errs.length) { r.pass = false; r.note = 'page error: ' + p._errs[0]; } }
  catch (e) { r.note = e.message.split('\n')[0].slice(0, 400); if (r.note.startsWith('OBS:')) { r.pass = 'obs'; r.note = r.note.slice(4).trim(); results.push(r); console.log('OBS ', id, name, '→ ' + r.note); await p.context().close(); return; } if (process.env.DBG) { try { const d = p.getByRole('dialog'); console.log('   DBG', ((await d.count()) ? await d.last().innerText() : await p.txt()).replace(/\s+/g, ' ').slice(+(process.env.DBG_FROM || 0), +(process.env.DBG_FROM || 0) + 900)); } catch {} } try { await p.screenshot({ path: `/tmp/claude-1001/-home-joey/ec260f53-dfd2-543d-bf9c-402098527aa1/scratchpad/cases/FAIL-${id}.png` }); } catch {} }
  results.push(r); console.log(r.pass ? 'PASS' : 'FAIL', id, name, r.pass ? '' : '→ ' + r.note);
  await p.context().close();
}
const confirm = async (p) => { await p.getByRole('button', { name: 'Confirm', exact: true }).click(); await p.waitForTimeout(500); };
const shot = async (p, name, opts = {}) => { await p.screenshot({ path: IMG + name + '.png', ...opts }); };
const done = async (file) => { require('fs').writeFileSync(file, JSON.stringify(results, null, 1)); await browser?.close(); const f = results.filter(r => !r.pass), o = results.filter(r => r.pass === 'obs'); console.log(`\n${results.length - f.length - o.length} passed · ${o.length} observations · ${f.length} failed of ${results.length}`); };
const obs = m => { throw new Error('OBS: ' + m); };
// Refund dialog: enter the runner's bank account (they gave it by contacting us), then approve.
globalThis.fillPayTo = async p => { await p.locator('#refund-bank').click(); await p.waitForTimeout(150); await p.getByRole('option', { name: /SCB/ }).click(); await p.waitForTimeout(150); await p.locator('#refund-account').fill('222-3-44455-6'); };
globalThis.okRefund = async p => { await fillPayTo(p); await p.getByRole('button', { name: 'Approve refund' }).click(); await p.waitForTimeout(200); };
module.exports = { obs, t, page, expect, has, hasNot, confirm, shot, done, results, BASE };
