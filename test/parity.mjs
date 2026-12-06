// REVENUE_EXECUTION.md: parity check — Worker answers (over HTTP, MCP tools/call) vs the site's own calculator JS
// loaded straight from tool_sites/v2/widgets (read-only), plus the browser-captured page headlines in
// tool_sites/v2/data/engine_values.json. Usage: node test/parity.mjs [base_url]   (default http://127.0.0.1:8799)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SITE = path.resolve(ROOT, '..', 'tool_sites', 'v2');
const BASE = (process.argv[2] || 'http://127.0.0.1:8799').replace(/\/$/, '');
const TOOLS = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'tools.json'), 'utf8'));

function loadSite(slug) { // run the site's file as the page/Node would, no copy involved
  const code = fs.readFileSync(path.join(SITE, 'widgets', slug, 'calc.js'), 'utf8');
  const module = { exports: {} };
  const ctx = { module, exports: module.exports, console, Number, Math, String, Object, Array, JSON, Error, Set, Map, URL };
  ctx.globalThis = ctx;
  vm.runInNewContext(code, ctx, { filename: slug + '/calc.js' });
  return module.exports;
}
function siteFields(slug) {
  const s = fs.readFileSync(path.join(SITE, 'widgets', slug, 'data.html'), 'utf8');
  return JSON.parse(s.match(/<script[^>]*id="tool-data"[^>]*>([\s\S]*?)<\/script>/)[1]);
}
let rpcId = 0;
async function call(name, args) {
  const res = await fetch(BASE + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } }) });
  const j = await res.json();
  if (j.error) return { error: j.error.message };
  if (j.result.isError) return { error: j.result.content[0].text };
  return j.result.structuredContent;
}
const headNumber = v => String(Number(v !== 0 && Math.abs(v) < 0.005 ? v.toPrecision(2) : v.toFixed(2)));
const displayB = x => Number.isInteger(x) ? String(x) : String(Number(x.toFixed(4)));
const fmt1 = n => n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// expected result straight from the site engine, built the way each page's render() builds its input
function expectField(t, eng, data, units, values) {
  if (t.engine_type === 'a') {
    const input = Object.fromEntries(data.fields.map(f => [f.key, { value: values[f.key], kind: f.kind, zero: !!f.zero, opt: !!f.opt }]));
    const r = eng.calculate(data.id, input, units);
    return { headline: r.head || headNumber(r.purchase) + ' ' + r.unit, summary: (r.summary ? [r.summary] : []).concat((r.lines || []).filter(Boolean)), steps: r.steps.filter(Boolean) };
  }
  if (t.engine_type === 'b') {
    const r = eng.calculate(data.id, Object.fromEntries(data.fields.map(f => [f.key, { ...f, value: values[f.key] }])), units);
    return { headline: displayB(r.purchase) + ' ' + r.unit, summary: r.lines, steps: r.steps };
  }
  const r = eng.calculate(data.id, values, units);
  return { headline: r.head, summary: r.lines, steps: r.steps };
}
const SWITCH = {
  a: { f: { ft: 3.280839895013123, in: 0.3937007874015748, sqft: 3.280839895013123 ** 2, cuft: 3.280839895013123 ** 3, density: 0.8427774677779523, ton: 1.1023113109 }, conv: (x, f) => Number((x / f).toPrecision(15)) },
  b: { f: { ft: 3.280839895013123, in: 0.3937007874015748, lbyd3: 0.764554857984 / 0.45359237, perft: 1 / 3.280839895013123 }, conv: (x, f) => Number((x * (1 / f)).toFixed(6)) },
  c: { f: { area: 0.3048 * 0.3048, feet: 0.3048, inches: 25.4, floz: 29.5735295625, gal: 3.785411784 }, conv: (x, f) => Number((x * f).toPrecision(12)) },
};

const results = []; // {tool, case, ok, why}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function checkCase(t, label, args, expected) {
  const got = await call(t.name, args);
  let ok, why = '';
  if (expected.error) { ok = !!got.error; why = ok ? '' : 'site errors, worker did not: ' + expected.error; }
  else if (got.error) { ok = false; why = 'worker error: ' + got.error; }
  else {
    ok = ['headline', 'summary', 'steps'].every(k => expected[k] === undefined || same(got[k], expected[k]));
    if (!ok) why = `headline got "${got.headline}" want "${expected.headline}"` + (same(got.steps, expected.steps) ? '' : ' (steps differ)') + (same(got.summary, expected.summary) ? '' : ' (summary differ)');
    if (ok && !got.calculator_url.startsWith('https://twocutweb.com/tools/')) { ok = false; why = 'bad calculator_url'; }
  }
  results.push({ tool: t.name, case: label, ok, why, kind: 'engine', bothError: !!expected.error });
}
const tryExp = f => { try { return f(); } catch (e) { return { error: e.message }; } };

// 1) engine parity, field tools
for (const t of TOOLS.filter(x => x.fields)) {
  const eng = loadSite(t.slug), data = siteFields(t.slug), sw = SWITCH[t.engine_type];
  const defaults = Object.fromEntries(t.fields.map(f => [f.key, f.default]));
  const metricDefaults = Object.fromEntries(t.fields.map(f => { const fac = sw.f[f.kind]; return [f.key, fac && f.default !== '' && f.type !== 'select' ? String(sw.conv(Number(f.default), fac)) : f.default]; }));
  await checkCase(t, 'defaults-us', {}, tryExp(() => expectField(t, eng, data, 'us', defaults)));
  await checkCase(t, 'defaults-metric', { units: 'metric' }, tryExp(() => expectField(t, eng, data, 'metric', metricDefaults)));
  const scaled = {}; for (const f of t.fields) if (f.type !== 'select' && f.default !== '' && Number(f.default) > 0 && !Number.isInteger(Number(f.default))) scaled[f.key] = String(Number(f.default) * 1.5);
  for (const f of t.fields) if (f.type !== 'select' && f.default !== '' && Number.isInteger(Number(f.default)) && Number(f.default) > 1 && !/count|rows|rooms|zones|openings|posts|door/.test(f.key)) scaled[f.key] = String(Number(f.default) + 3);
  await checkCase(t, 'changed-us', scaled, tryExp(() => expectField(t, eng, data, 'us', { ...defaults, ...scaled })));
  for (const f of t.fields.filter(x => x.type === 'select')) for (const o of f.options) if (o.value !== f.default)
    await checkCase(t, `${f.key}=${o.value}`, { [f.key]: o.value }, tryExp(() => expectField(t, eng, data, 'us', { ...defaults, [f.key]: o.value })));
}
// 2) plywood + deck engine parity
{
  const t = TOOLS.find(x => x.name === 'plywood'), eng = loadSite('plywood');
  const cases = [[{}, {}], [{ material: 'marine', thickness: '1/2', count: 10 }, {}], [{ material: 'mdf', thickness: '18', thickness_unit: 'mm', width: 1220, length: 2440, size_unit: 'mm', count: 3 }, {}], [{ material: 'osb', thickness: '7/16', count: 40 }, {}]];
  for (const [args] of cases) {
    const input = { material: args.material ?? 'softwood', thickness: String(args.thickness ?? '3/4'), thicknessUnit: args.thickness_unit ?? 'in', width: String(args.width ?? 4), length: String(args.length ?? 8), sizeUnit: args.size_unit ?? 'ft', count: String(args.count ?? 1) };
    const r = eng.calculate(input), metric = input.thicknessUnit === 'mm' || input.sizeUnit === 'mm';
    const got = await call('plywood', args);
    const ok = !got.error && got.headline === (metric ? fmt1(r.totalKg) + ' kg' : fmt1(r.totalLb) + ' lb') && got.result.total_lb === r.totalLb && got.result.sheet_kg === r.sheetKg;
    results.push({ tool: 'plywood', case: JSON.stringify(args), ok, why: ok ? '' : JSON.stringify(got).slice(0, 200), kind: 'engine' });
  }
  const d = loadSite('deck');
  const base = { unit: 'us', len: '16', wid: '12', width: '5.5', gap: '0.1875', board: '16', sp: '16', waste: '10', fasten: 'screws', sbox: '', ccover: '50', cbox: '90', species: 'sp', size: '2x10', span: '', over: '0', pboard: '', pjoist: '', pbox: '' };
  for (const args of [{}, { len: '20', wid: '14', board: '12' }, { fasten: 'clips', size: '2x8', species: 'df', pboard: '25', pjoist: '30', pbox: '40' }, { unit: 'metric' }]) {
    const input = { ...base, ...args };
    if (args.unit === 'metric') Object.assign(input, { len: '4.8768', wid: '3.6576', width: '139.7', gap: '4.7625', sp: '406.4', ccover: '4.645152' });
    const exp = tryExp(() => { const r = d.calculateDeck(input); return { headline: r.summary, summary: r.lines, steps: r.steps }; });
    await checkCase(t && TOOLS.find(x => x.name === 'deck'), JSON.stringify(args), args, exp);
  }
}
// 3) browser-captured page headlines (engine_values.json, main panel, US units)
const golden = JSON.parse(fs.readFileSync(path.join(SITE, 'data', 'engine_values.json'), 'utf8'));
const DECK_KEYS = { 'deck-len': 'len', 'deck-wid': 'wid', 'board-len': 'board' };
for (const [gid, g] of Object.entries(golden)) {
  if (g.panel !== 'main' || g.headline == null) continue;
  const t = TOOLS.find(x => x.slug === g.slug); if (!t) continue;
  let args = { ...g.inputs };
  if (t.name === 'deck') args = Object.fromEntries(Object.entries(g.inputs).map(([k, v]) => [DECK_KEYS[k] || k, v]));
  if (t.name === 'plywood') {
    const keys = Object.keys(g.inputs);
    if (keys.some(k => !['material', 'thickness', 'count', 'size'].includes(k)) || g.inputs.size === 'custom') continue; // ambiguous id/name pairs
    args = { material: g.inputs.material, thickness: g.inputs.thickness, count: g.inputs.count };
    if (g.inputs.size) { const [w, l] = g.inputs.size.split('x'); args.width = w; args.length = l; }
    for (const k of Object.keys(args)) if (args[k] === undefined) delete args[k];
  }
  const got = await call(t.name, args);
  const ok = !got.error && got.headline === g.headline;
  results.push({ tool: t.name, case: 'golden ' + gid, ok, why: ok ? '' : `got "${got.headline || got.error}" page "${g.headline}" inputs ${JSON.stringify(g.inputs)}`, kind: 'golden' });
}
// 4) every calculator_url is in the live sitemap
const sitemap = await (await fetch('https://twocutweb.com/sitemap.xml')).text();
const locs = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
for (const t of TOOLS) results.push({ tool: t.name, case: 'url in sitemap', ok: locs.has(t.url), why: t.url, kind: 'url' });
for (const sub of ['marine-plywood-weight/', 'mdf-weight/', 'osb-weight/']) results.push({ tool: 'plywood', case: 'url ' + sub, ok: locs.has('https://twocutweb.com/tools/plywood/' + sub), why: sub, kind: 'url' });

const by = {};
for (const r of results) { by[r.tool] ??= { pass: 0, fail: 0, engine: 0, golden: 0, fails: [] }; const b = by[r.tool]; r.ok ? b.pass++ : (b.fail++, b.fails.push(r.case + ': ' + r.why)); if (r.ok && r.kind !== 'url') b[r.kind]++; }
let failTotal = 0;
for (const [k, b] of Object.entries(by)) { failTotal += b.fail; console.log(`${b.fail ? 'FAIL' : 'PASS'} ${k.padEnd(28)} engine ${String(b.engine).padStart(3)}  page-golden ${String(b.golden).padStart(3)}  fail ${b.fail}`); for (const f of b.fails.slice(0, 4)) console.log('     - ' + f); }
console.log(`(engine cases where site and worker both rejected the input: ${results.filter(r => r.bothError).length})`);
console.log(`\n${results.length} checks, ${results.length - failTotal} passed, ${failTotal} failed (base ${BASE})`);
fs.writeFileSync(path.join(HERE, 'parity_last.json'), JSON.stringify({ base: BASE, at: new Date().toISOString(), summary: by }, null, 1));
process.exit(failTotal ? 1 : 0);
