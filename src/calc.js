// REVENUE_EXECUTION.md: public discovery channel for twocutweb.com. Runs the site's own calculator engines
// (copied verbatim into ./vendor by scripts/sync_from_site.py) and points every answer back to the calculator page.
import TOOLS_JSON from './tools.json';
import { ENGINES } from './engines.js';

const SITE = 'https://twocutweb.com';
const FT_PER_M = 3.280839895013123, IN_PER_CM = 0.3937007874015748;
// metric default = page's own unit-switch conversion of the US default, per engine
const SWITCH = {
  a: { f: { ft: FT_PER_M, in: IN_PER_CM, sqft: FT_PER_M ** 2, cuft: FT_PER_M ** 3, density: 0.8427774677779523, ton: 1.1023113109 }, conv: (x, f) => Number((x / f).toPrecision(15)) },
  b: { f: { ft: FT_PER_M, in: IN_PER_CM, lbyd3: 0.764554857984 / 0.45359237, perft: 1 / FT_PER_M }, conv: (x, f) => Number((x * (1 / f)).toFixed(6)) },
  c: { f: { area: 0.3048 * 0.3048, feet: 0.3048, inches: 25.4, floz: 29.5735295625, gal: 3.785411784 }, conv: (x, f) => Number((x * f).toPrecision(12)) },
};
const METRIC_UNIT = { ft: 'm', in: 'cm', sqft: 'm²', cuft: 'm³', density: 't/m³', ton: 't', lbyd3: 'kg/m³', perft: '$/m' };

export const TOOLS = TOOLS_JSON.map(t => ({ ...t }));
const BY_NAME = Object.fromEntries(TOOLS.map(t => [t.name, t]));

const PLYWOOD_PAGES = { marine: 'marine-plywood-weight/', mdf: 'mdf-weight/', osb: 'osb-weight/' };
const NOTE = 'Estimate only: check product labels and local codes. Open calculator_url for the interactive calculator, diagrams, sources and step-by-step explanation.';

function metricUnit(t, f) {
  if (t.engine_type === 'c') return f.unit_metric;
  return METRIC_UNIT[f.kind] || f.unit_us;
}

// ---------- JSON Schemas ----------
function fieldSchema(t, f) {
  const unit = f.unit_us ? ` Unit: ${f.unit_us} (US) / ${metricUnit(t, f) || f.unit_us} (metric).` : '';
  if (f.type === 'select') {
    return { type: 'string', enum: f.options.map(o => o.value), default: f.default,
      description: `${f.label}. Options: ${f.options.map(o => `${o.value} = ${o.label}`).join('; ')}.` };
  }
  const d = f.default === '' ? ' Optional, leave out to skip.' : ` Default (US units): ${f.default}.`;
  return { type: ['number', 'string'], description: `${f.label}.${unit}${d}` };
}

const UNITS_PROP = { type: 'string', enum: ['us', 'metric'], default: 'us',
  description: 'Unit system for every length/area/volume input: "us" (feet, inches, ft², ft³) or "metric" (m, cm or mm, m², m³). Defaults are converted when "metric" is chosen.' };

const PLYWOOD_SCHEMA = { type: 'object', properties: {
  material: { type: 'string', enum: ['softwood', 'hardwood', 'osb', 'mdf', 'particleboard', 'marine'], default: 'softwood', description: 'Panel type: softwood plywood, hardwood plywood, OSB, MDF, particleboard or marine plywood.' },
  thickness: { type: 'string', default: '3/4', description: 'Sheet thickness, e.g. "3/4", "1/2", "23/32" (inches) or "18", "12" (millimeters, set thickness_unit to "mm").' },
  thickness_unit: { type: 'string', enum: ['in', 'mm'], default: 'in', description: 'Unit of thickness.' },
  width: { type: ['number', 'string'], default: 4, description: 'Sheet width (default 4 ft).' },
  length: { type: ['number', 'string'], default: 8, description: 'Sheet length (default 8 ft).' },
  size_unit: { type: 'string', enum: ['ft', 'in', 'mm'], default: 'ft', description: 'Unit of width and length.' },
  count: { type: ['integer', 'string'], default: 1, description: 'Number of sheets (1-10,000).' } } };

const DECK_FIELDS = {
  unit: ['us', 'Unit system: "us" (ft, in) or "metric" (m, mm).', ['us', 'metric']],
  len: ['16', 'Deck length along the house (ft or m), boards run this way.'],
  wid: ['12', 'Deck depth away from the house (ft or m); joist span direction.'],
  width: ['5.5', 'Actual board face width (in or mm).'],
  gap: ['0.1875', 'Gap between boards (in or mm).'],
  board: ['16', 'Board length you will buy, in feet.', ['8', '10', '12', '16', '20']],
  sp: ['16', 'Joist spacing on center (in or mm).'],
  waste: ['10', 'Extra boards for waste, percent.'],
  fasten: ['screws', 'Fastening: face screws or hidden clips.', ['screws', 'clips']],
  sbox: ['', 'Optional: screws per box.'],
  ccover: ['50', 'Hidden clips: deck area one box covers (ft² or m²).'],
  cbox: ['90', 'Hidden clips: clips per box.'],
  species: ['sp', 'Joist species for the span check: sp = Southern Pine, df = Douglas Fir-Larch/Hem-Fir/SPF, rw = Redwood/cedar/Ponderosa.', ['sp', 'df', 'rw']],
  size: ['2x10', 'Joist size for the span check.', ['2x6', '2x8', '2x10', '2x12']],
  span: ['', 'Optional: actual joist span if different from the deck depth (ft or m).'],
  over: ['0', 'Joist overhang past the beam (ft or m).'],
  pboard: ['', 'Optional: price per board ($).'],
  pjoist: ['', 'Optional: price per joist ($).'],
  pbox: ['', 'Optional: price per box of screws/clips ($).'],
};
const DECK_METRIC = { len: 4.8768, wid: 3.6576, width: 139.7, gap: 4.7625, sp: 406.4, ccover: 4.645152 };

export function inputSchema(t) {
  if (t.engine_type === 'plywood') return PLYWOOD_SCHEMA;
  if (t.engine_type === 'deck') return { type: 'object', properties: Object.fromEntries(Object.entries(DECK_FIELDS).map(([k, [d, desc, e]]) =>
    [k, e ? { type: 'string', enum: e, default: d, description: desc } : { type: ['number', 'string'], description: desc + (d ? ` Default (US): ${d}.` : '') }])) };
  return { type: 'object', properties: { units: UNITS_PROP, ...Object.fromEntries(t.fields.map(f => [f.key, fieldSchema(t, f)])) } };
}

export function toolTitle(t) {
  if (t.engine_type === 'plywood') return 'Plywood, OSB, MDF & Marine Plywood Sheet Weight Calculator';
  if (t.engine_type === 'deck') return 'Deck Board, Joist & Screw Calculator';
  return t.title.replace(/&amp;/g, '&');
}

export function toolDescription(t) {
  if (t.engine_type === 'plywood') return 'Weight of plywood, OSB, MDF, particleboard or marine plywood sheets in lb and kg (per sheet and total, with density range). Same engine as ' + t.url;
  if (t.engine_type === 'deck') return 'Deck boards, joists and screws/hidden clips for one rectangular deck, with least-waste board length and AWC DCA 6 joist span check. Same engine as ' + t.url;
  return `${t.description} Same engine as ${t.url} — returns the headline answer, summary lines, worked steps and the calculator page link.`;
}

// ---------- computing ----------
class InputError extends Error {}

function str(v) { return v === undefined || v === null ? undefined : String(v); }

function fieldInputs(t, args) {
  const units = args.units === undefined ? 'us' : String(args.units);
  if (!['us', 'metric'].includes(units)) throw new InputError('units must be "us" or "metric".');
  const sw = SWITCH[t.engine_type];
  const known = new Set(['units', ...t.fields.map(f => f.key)]);
  for (const k of Object.keys(args)) if (!known.has(k)) throw new InputError(`Unknown input "${k}". Valid inputs: ${[...known].join(', ')}.`);
  const values = {};
  for (const f of t.fields) {
    let v = str(args[f.key]);
    if (v === undefined) {
      v = f.default;
      const fac = sw.f[f.kind];
      if (units === 'metric' && fac && v !== '' && f.type !== 'select') v = String(sw.conv(Number(v), fac));
    }
    if (f.type === 'select' && !f.options.some(o => o.value === v)) throw new InputError(`${f.key} must be one of: ${f.options.map(o => o.value).join(', ')}.`);
    values[f.key] = v;
  }
  return { units, values };
}

// headline helpers mirror the page renderers
const headNumber = v => String(Number(v !== 0 && Math.abs(v) < 0.005 ? v.toPrecision(2) : v.toFixed(2)));
const displayB = x => Number.isInteger(x) ? String(x) : String(Number(x.toFixed(4)));
const fmt1 = n => n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function compute(name, args = {}) {
  const t = BY_NAME[name];
  if (!t) throw new InputError(`Unknown tool "${name}".`);
  const eng = ENGINES[t.engine];
  if (args === null || typeof args !== 'object' || Array.isArray(args)) throw new InputError('Arguments must be an object.');
  let out;
  try {
    if (t.engine_type === 'a' || t.engine_type === 'b' || t.engine_type === 'c') {
      const { units, values } = fieldInputs(t, args);
      let r, headline;
      if (t.engine_type === 'a') {
        const input = Object.fromEntries(t.fields.map(f => [f.key, { value: values[f.key], kind: f.kind, zero: !!f.zero, opt: !!f.opt }]));
        r = eng.calculate(t.engine_id, input, units);
        headline = r.head || (headNumber(r.purchase) + ' ' + r.unit);
        out = { headline, summary: (r.summary ? [r.summary] : []).concat((r.lines || []).filter(Boolean)), steps: r.steps.filter(Boolean),
          purchase: r.purchase, purchase_unit: r.unit, required: r.required, base: r.base };
      } else if (t.engine_type === 'b') {
        const input = Object.fromEntries(t.fields.map(f => [f.key, { key: f.key, label: f.label, kind: f.kind, zero: f.zero, ...(f.opt ? { opt: true } : {}), value: values[f.key] }]));
        r = eng.calculate(t.engine_id, input, units);
        out = { headline: displayB(r.purchase) + ' ' + r.unit, summary: r.lines, steps: r.steps, purchase: r.purchase, purchase_unit: r.unit };
      } else {
        r = eng.calculate(t.engine_id, values, units);
        out = { headline: r.head, summary: r.lines, steps: r.steps };
      }
      out.inputs_used = { units, ...values };
    } else if (t.engine_type === 'plywood') {
      const known = new Set(Object.keys(PLYWOOD_SCHEMA.properties));
      for (const k of Object.keys(args)) if (!known.has(k)) throw new InputError(`Unknown input "${k}". Valid inputs: ${[...known].join(', ')}.`);
      const input = { material: str(args.material) ?? 'softwood', thickness: str(args.thickness) ?? '3/4', thicknessUnit: str(args.thickness_unit) ?? 'in',
        width: str(args.width) ?? '4', length: str(args.length) ?? '8', sizeUnit: str(args.size_unit) ?? 'ft', count: str(args.count) ?? '1' };
      const r = eng.calculate(input);
      const metric = input.thicknessUnit === 'mm' || input.sizeUnit === 'mm';
      out = { headline: metric ? fmt1(r.totalKg) + ' kg' : fmt1(r.totalLb) + ' lb',
        summary: [`${r.count} sheet${r.count === 1 ? '' : 's'}: ${fmt1(r.totalLb)} lb / ${fmt1(r.totalKg)} kg total`,
          `Per sheet: ${fmt1(r.sheetLb)} lb / ${fmt1(r.sheetKg)} kg (density range ${fmt1(r.minLb)}–${fmt1(r.maxLb)} lb)`,
          `Weight per area: ${fmt1(r.lbPerFt2)} lb/ft² / ${fmt1(r.kgPerM2)} kg/m²`],
        steps: [], result: { total_lb: r.totalLb, total_kg: r.totalKg, sheet_lb: r.sheetLb, sheet_kg: r.sheetKg, lb_per_ft2: r.lbPerFt2, kg_per_m2: r.kgPerM2,
          density_range_total_lb: [r.totalMinLb, r.totalMaxLb], sheet_area_ft2: r.areaFt2 }, inputs_used: input };
      out.calculator_url = t.url + (PLYWOOD_PAGES[r.material] || '');
    } else if (t.engine_type === 'deck') {
      if (args.units !== undefined && args.unit === undefined) { args = { ...args, unit: args.units }; delete args.units; }
      const known = new Set(Object.keys(DECK_FIELDS));
      for (const k of Object.keys(args)) if (!known.has(k)) throw new InputError(`Unknown input "${k}". Valid inputs: ${[...known].join(', ')}.`);
      const unit = str(args.unit) ?? 'us';
      const d = {};
      for (const [k, [def, , e]] of Object.entries(DECK_FIELDS)) {
        let v = str(args[k]);
        if (v === undefined) v = unit === 'metric' && DECK_METRIC[k] !== undefined ? String(DECK_METRIC[k]) : def;
        if (e && !e.includes(v)) throw new InputError(`${k} must be one of: ${e.join(', ')}.`);
        d[k] = v;
      }
      const r = eng.calculateDeck(d);
      out = { headline: r.summary, summary: r.lines, steps: r.steps, result: { boards_to_buy: r.buy, joists: r.joists, screws: r.screws, boxes: r.boxes, rows: r.rows, span_ok: r.spanOk }, inputs_used: d };
    }
  } catch (e) {
    if (e instanceof InputError) throw e;
    throw new InputError(e && e.message ? e.message : String(e));
  }
  return { tool: t.name, ...out, calculator_url: out.calculator_url || t.url, source: 'TwoCut free calculators — ' + SITE, note: NOTE };
}

export { InputError, BY_NAME };
