/* REVENUE_EXECUTION.md: arithmetic runs locally; product data is entered by the visitor. */
(function (root) {
  'use strict';
  const FT_PER_M = 3.280839895013123;
  const IN_PER_CM = 0.3937007874015748;
  const SQFT_PER_M2 = FT_PER_M ** 2;
  const CUFT_PER_M3 = FT_PER_M ** 3;
  const L_PER_US_GALLON = 3.785411784;
  const metricArea = n => `${formatNumber(n / SQFT_PER_M2)} m²`;
  const metricVolume = n => `${formatNumber(n / CUFT_PER_M3, n / CUFT_PER_M3 < 1 ? 4 : 2)} m³`;
  const SWITCH_FACTORS = {
    ft: FT_PER_M, in: IN_PER_CM, sqft: SQFT_PER_M2, cuft: CUFT_PER_M3,
    density: 0.8427774677779523, ton: 1.1023113109
  };
  // Display only: preserve calculation precision and package ceilings.
  // E6: the result head (the number the visitor buys or asked for) keeps 2 decimals, the old precision
  function headNumber(value) {
    return String(Number(value !== 0 && Math.abs(value) < 0.005 ? value.toPrecision(2) : value.toFixed(2)));
  }
  // E6 rule: worked steps keep 2 decimals (they must recompute from the numbers shown); the summary lines under the head
  // read at most 1 decimal from 10 up. Lines with arithmetic (=), money, inch/mm/cm sizes and order lengths are left as they are.
  const prose = s => /[=≈]/.test(s) ? s : String(s).replace(/(^|[^\d.,$])(\d{1,3}(?:,\d{3})+|\d{2,})\.(\d{2,})(?![\d.])(?!\s?(?:in(?![²³])\b|″|"|mm\b|cm\b|(?:yd|m) of\b))/g,
    (m, pre, i, f) => { if (f.length === 2 && f[1] === '5') return m;  // x.x5 shown: the true value may sit either side, keep it
      const r = Math.round(Number(i.replace(/,/g, '') + '.' + f) * 10 * (1 + 1e-12)) / 10;
      return pre + (i.includes(',') ? r.toLocaleString('en-US', {maximumFractionDigits: 1}) : String(r)); });
  function formatNumber(value, digits = 2) {
    if (value !== 0 && Math.abs(value) < 0.5 * 10 ** -digits) return String(Number(value.toPrecision(2)));
    // half-up on the decimal reading (11.35 -> 11.4 even when the float is 11.349999...)
    return String(Number((Math.sign(value) * Math.round(Math.abs(value) * 10 ** digits * (1 + 1e-12)) / 10 ** digits).toFixed(digits)));
  }
  // W4: say why an entry failed (empty, not a number, too large) instead of one generic sentence
  function badMsg(key, spec) {
    const label = key.replaceAll('_', ' '), raw = String(spec && typeof spec === 'object' ? spec.value : (spec == null ? '' : spec)).trim();
    if (!raw) return 'Enter a valid ' + label + '.';
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(raw)) return 'Enter ' + label + ' as a plain number, such as 12 or 12.5.';
    if (Math.abs(Number(raw)) > 10000000) return 'The ' + label + ' is too large for this calculator.';
    return 'Enter a valid ' + label + '.';
  }
  const usd = n => '$' + n.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  // E1 (2026-11-25) result card: head = what the visitor asked for, then purchase units, cost, allowance.
  const int = n => Math.round(n).toLocaleString('en-US');
  // nearest 1/16 in, the way a tape measure reads ("7 11/16")
  function frac16(x) {
    let w = Math.floor(x), s = Math.round((x - w) * 16);
    if (s === 16) { w += 1; s = 0; }
    if (!s) return String(w);
    let d = 16; while (s % 2 === 0) { s /= 2; d /= 2; }
    return (w ? w + ' ' : '') + s + '/' + d;
  }
  const stockLen = ft => `${ft} ft`;
  // optional price field: blank = no cost line
  const priced = p => typeof p === 'number' && Number.isFinite(p) && p >= 0;
  const costLine = (parts) => {
    const used = parts.filter(([, q, p]) => priced(p) && q > 0);
    if (!used.length) return null;
    const total = used.reduce((s, [, q, p]) => s + q * p, 0);
    // one of a thing reads singular ("1 can of primer"): first plural count word only
    const one = n => n.replace(/\b(boxes|cartons|rolls|bags|cans|sheets|buckets|blocks|bricks|caps|pavers|studs|boards|tons|tonnes)\b/, w => w === 'boxes' ? 'box' : w.slice(0, -1));
    return `Estimated cost: ${usd(total)} (${used.map(([name, q, p, qt]) => `${qt || int(q)} ${q === 1 ? one(name) : name} × ${usd(p)}`).join(' + ')})`;
  };
  function noun(count, singular, plural = singular + 's') { return count === 1 ? singular : plural; }
  function ceil(value) {
    // Snap only machine rounding noise at an integer; positive fractions still need one package.
    const nearest = Math.round(value);
    return nearest > 0 && Math.abs(value - nearest) <= 4 * Number.EPSILON * Math.abs(value)
      ? nearest : Math.ceil(value);
  }
  // e3fix D8 (critic E2): a division step shows its quotient, then the round-up only when there is one
  // e6 integration: "≈" instead of "=" when the shown (rounded) dividend does not give the shown quotient
  const eqShown = (a, b) => formatNumber(Number(formatNumber(a)) / b) === formatNumber(a / b) ? '=' : '≈';
  const eqText = (sa, sb, q) => { const n = s => Number(String(s).replace(/[^\d.]/g, '')); return formatNumber(n(sa) / n(sb)) === q ? '=' : '≈'; };
  // per-hole volume under 10 ft³ keeps both decimals (1.40, not 1.4) so it reads like the 6.16 it multiplies into
  const vol2 = x => Math.abs(x) < 10 ? x.toFixed(2) : formatNumber(x);
  const divUp = (x, n) => Math.abs(x - n) <= 1e-9 * Math.max(1, Math.abs(n)) ? `${formatNumber(x)}` : `${formatNumber(x)}, rounded up`; // e3final D8
  const upTo = (x, n) => Math.abs(x - n) <= 1e-9 * Math.max(1, Math.abs(n)) ? `${n}` : `${formatNumber(x)}, rounded up to ${n}`;
/* REVENUE_EXECUTION.md: staged N2 arithmetic; no external requests. Insert before calculate(). */
function n2Validate(input, integers = []) {
  for (const [key, spec] of Object.entries(input)) {
    if (spec.value == null || (typeof spec.value === 'string' && spec.value.trim() === ''))
      throw Error(badMsg(key, input[key]));
  }
  for (const key of integers) {
    if (!Number.isSafeInteger(Number(input[key].value)))
      throw Error('Enter a whole number for ' + key.replaceAll('_', ' ') + '.');
  }
}
function n2Result(base, required, purchase, unit, steps, extra = {}) {
  if (![base, required, purchase, ...Object.values(extra).filter(x => typeof x === 'number')].every(Number.isFinite)
      || !Number.isSafeInteger(purchase) || !Number.isSafeInteger(required))
    throw Error('Result exceeds the supported range.');
  return {base, required, purchase, unit: noun(purchase, unit, unit =='box' ? 'boxes' : unit + 's'), steps, ...extra};
}

  // REVENUE_EXECUTION.md: N3 validation, used by the three new switch cases only.
  function n3Validate(input) {
    for (const [key, spec] of Object.entries(input)) {
      if (!spec.opt && String(spec.value).trim() === '') throw Error(badMsg(key, input[key]));
    }
  }
  function n3Safe(n) {
    if (!Number.isSafeInteger(n) || n < 0) throw Error('Result exceeds the supported range.');
  }
  function n3Integer(n, label) {
    if (!Number.isSafeInteger(n) || n < 1) throw Error('Enter a positive whole number for ' + label + '.');
  }

/* N4 helpers: insert inside the existing IIFE, immediately before calculate().
 * REVENUE_EXECUTION.md: local purchase arithmetic; no external submission. */
function n4Validate(input, v, keys, integers = []) {
  for (const key of keys) {
    const raw = input[key]?.value;
    if (raw === null || raw === undefined || (typeof raw !== 'number' && typeof raw !== 'string') ||
        (typeof raw === 'string' && !raw.trim()) || !Number.isFinite(v[key]))
      throw Error(badMsg(key, input[key]));
  }
  for (const key of integers) if (!Number.isSafeInteger(v[key]))
    throw Error(key.replaceAll('_', ' ') + ' must be a whole number.');
}
function n4Result(base, required, purchase, unit, steps, extra = {}) {
  if (![base, required, purchase, ...Object.values(extra)].every(Number.isFinite) ||
      !Number.isSafeInteger(purchase) || purchase < 0)
    throw Error('Result exceeds the supported range.');
  return {base, required, purchase, unit: purchase === 1 ? unit : unit + 's', steps, ...extra};
}

  function calculate(id, input, system = 'us') {
    if (!['us', 'metric'].includes(system)) throw Error('Choose US or metric units.');
    const v = {};
    for (const [key, spec] of Object.entries(input)) {
      // E1: optional fields (prices, extra materials) may stay blank; the case leaves the line out
      if (spec.opt && String(spec.value).trim() === '') { v[key] = null; continue; }
      const n = Number(spec.value);
      if (spec.value === '' || !Number.isFinite(n) || n < (spec.zero ? 0 : 0.000000001) || n > 10000000)
        throw Error(badMsg(key, input[key]));
      let factor = 1;
      if (system === 'metric') factor = ({ ft: FT_PER_M, in: IN_PER_CM, sqft: SQFT_PER_M2, cuft: CUFT_PER_M3 })[spec.kind] || 1;
      v[key] = n * factor;
    }
    const waste = 1 + (v.waste || 0) / 100;
    const area = (v.length || 0) * (v.width || 0);
    let base, required, packs, unit, steps, summary, lines, tsHead;
    switch (id) {
      case 'concrete': {
        // E1: round slab (diameter), bagged-mix weight from the QUIKRETE 1101 bag size, bag vs ready-mix cost from visitor prices.
        const round = v.shape === 1;
        if (round && !(v.diameter > 0)) throw Error('Enter the slab diameter.');
        const slabArea = round ? Math.PI * (v.diameter / 2) ** 2 : area;
        base = slabArea * v.depth / 12;
        required = base * waste;
        packs = ceil(required / v.bag_yield);
        unit = 'bags'; steps = system === 'metric'
          ? [`Slab volume: ${metricArea(slabArea)} × ${formatNumber(v.depth * 2.54)} cm = ${metricVolume(base)}`, `Volume with ${formatNumber(v.waste || 0)}% extra: ${metricVolume(base)} × ${formatNumber(waste, 4)} = ${metricVolume(required)}`, `Bags: ${metricVolume(required)} ÷ ${formatNumber(v.bag_yield / CUFT_PER_M3, 4)} m³ per bag = ${upTo(required / v.bag_yield, packs)}`]
          : [`Slab volume: ${formatNumber(slabArea)} ft² × ${formatNumber(v.depth)} in ÷ 12 = ${formatNumber(base)} ft³`, `Volume with ${formatNumber(v.waste || 0)}% extra: ${formatNumber(base)} ft³ × ${formatNumber(waste, 4)} = ${formatNumber(required)} ft³`, `Bags: ${formatNumber(required)} ft³ ÷ ${formatNumber(v.bag_yield)} ft³ per bag = ${upTo(required / v.bag_yield, packs)}`];
        if (round) steps.unshift(system === 'metric' ? `Round slab: π × (${formatNumber(v.diameter / FT_PER_M)} m ÷ 2)² = ${metricArea(slabArea)}` : `Round slab: π × (${formatNumber(v.diameter)} ft ÷ 2)² = ${formatNumber(slabArea)} ft²`);
        const lbOf = {0.6: 80, 0.45: 60, 0.375: 50, 0.3: 40}[String(Math.round(v.bag_yield * 1000) / 1000)];
        const yd3 = required / 27, mixCost = priced(v.mix_price) ? yd3 * v.mix_price + (priced(v.delivery) ? v.delivery : 0) : null;
        const bagCost = priced(v.bag_price) ? ceil(required / v.bag_yield) * v.bag_price : null;
        lines = [
          lbOf ? (system === 'metric' ? `Bagged mix to carry: ${int(ceil(required / v.bag_yield) * lbOf * 0.45359237)} kg` : `Bagged mix to carry: ${int(ceil(required / v.bag_yield) * lbOf)} lb in ${lbOf} lb bags`) : null,
          bagCost !== null ? `Bags: ${ceil(required / v.bag_yield)} × ${usd(v.bag_price)} = ${usd(bagCost)}` : null,
          mixCost !== null ? `Ready-mix: ${formatNumber(yd3)} yd³ × ${usd(v.mix_price)}${priced(v.delivery) && v.delivery ? ` + ${usd(v.delivery)} delivery` : ''} = ${usd(mixCost)}` : null,
          bagCost !== null && mixCost !== null ? `${bagCost <= mixCost ? 'Bags' : 'Ready-mix'} cost ${usd(Math.abs(bagCost - mixCost))} less with these prices` : null
        ];
        // d2: exact cubic yards (US only; metric already shows m³) and QUIKRETE 1101 data-sheet yields (50 lb 0.375 ft³, 60 lb 0.45 ft³), same waste + ceil as the main count.
        // d3: ready-mix quantity shown under the headline (own <p>, no <strong>, so the headline selector still hits the bag count first).
        summary = system === 'metric'
          ? `Ready-mix volume: ${metricVolume(required)} with waste (${metricVolume(base)} before waste)`
          : `Ready-mix volume: ${headNumber(required / 27)} yd³ with waste (${headNumber(base / 27)} yd³ before waste)`;
        // d3r3: the yd³ step line was removed (it repeated the Ready-mix summary under the headline mid-steps); waste step now names the entered % extra.
        for (const [lb, kg, y] of [[60, '27.2', 0.45], [50, '22.6', 0.375]]) {
          const n = ceil(required / y);
          steps.push(system === 'metric'
            ? `Alternative: ${kg} kg QUIKRETE 1101 bag (approx. ${formatNumber(y / CUFT_PER_M3, 4)} m³ yield): ${n} ${noun(n, 'bag')} (${metricVolume(required)} ÷ ${formatNumber(y / CUFT_PER_M3, 4)} m³ = ${divUp(required / y, n)})`
            : `Alternative: ${lb} lb QUIKRETE 1101 bag (${y === 0.375 ? '3/8' : formatNumber(y)} ft³ yield): ${n} ${noun(n, 'bag')} (${formatNumber(required)} ft³ ÷ ${y === 0.375 ? '3/8' : formatNumber(y)} ft³ = ${divUp(required / y, n)})`);  // e3fix D7: 0.375 printed as 0.38 before
        }
        break;
      }
      case 'paver': {
        // E1: shape (rectangle, circle, L), gravel base and bedding sand volumes, edge restraint length, joint-sand bags from the
        // label coverage, optional prices. Base density is the visitor's figure (same input as the gravel calculator).
        const met = system === 'metric';
        const shape = v.shape || 0;
        if (![0, 1, 2].includes(shape)) throw Error('Choose a patio shape.');
        let patio, perim, areaStep;
        const A = a => met ? metricArea(a) : `${formatNumber(a)} ft²`, L = n => met ? `${formatNumber(n / FT_PER_M)} m` : `${formatNumber(n)} ft`;
        if (shape === 1) {
          if (!(v.diameter > 0)) throw Error('Enter the circle diameter.');
          patio = Math.PI * (v.diameter / 2) ** 2; perim = Math.PI * v.diameter;
          areaStep = `π × (${L(v.diameter)} ÷ 2)² = ${A(patio)}`;
        } else if (shape === 2) {
          if (!(v.length_2 > 0 && v.width_2 > 0)) throw Error('Enter both sides of the second rectangle.');
          patio = area + v.length_2 * v.width_2; perim = 2 * (Math.max(v.length, v.length_2) + v.width + v.width_2);
          areaStep = `${L(v.length)} × ${L(v.width)} + ${L(v.length_2)} × ${L(v.width_2)} = ${A(patio)}`;
        } else { patio = area; perim = 2 * (v.length + v.width); areaStep = `${L(v.length)} × ${L(v.width)} = ${A(patio)}`; }
        const cellIn = (v.paver_length + v.joint) * (v.paver_width + v.joint), paverArea = cellIn / 144;
        base = patio / paverArea;
        required = ceil(base * waste);
        packs = ceil(required / v.per_pack);
        const baseFt3 = patio * v.base_depth / 12, sandFt3 = patio * v.sand_depth / 12;
        const tons = baseFt3 / 27 * (met ? v.base_density * 0.8427774677779523 : v.base_density);
        const tonText = t => met ? `${formatNumber(t / SWITCH_FACTORS.ton, 1)} metric tonnes` : `${formatNumber(t, 1)} US tons`;
        const volText = f => met ? metricVolume(f) : `${formatNumber(f / 27)} yd³ (${formatNumber(f)} ft³)`;
        const jsBags = v.joint_sand_cov > 0 ? ceil(patio / v.joint_sand_cov) : 0;
        const inch = n => met ? `${formatNumber(n * 2.54)} cm` : `${frac16(n)} in`;
        unit = 'packs';
        const head = `${int(required)} ${noun(required, 'paver')}`;
        const lines = [
          `${packs} ${noun(packs, 'pack')} of ${v.per_pack} ${noun(v.per_pack, 'paver')}`,
          `Gravel base ${inch(v.base_depth)} deep: ${volText(baseFt3)}, about ${tonText(tons)}`,
          `Bedding sand ${inch(v.sand_depth)} deep: ${volText(sandFt3)}`,
          `Edge restraint: ${L(perim)} around the patio`,
          jsBags ? `Joint sand: ${jsBags} ${noun(jsBags, 'bag')} at ${A(v.joint_sand_cov)} per bag (label coverage)` : null,
          costLine([['pavers', required, v.paver_price], ['US tons of base', tons, v.base_price, formatNumber(tons, 1)], ['ft of edging', perim, v.edging_price, formatNumber(perim)]]),
          `Includes ${formatNumber(v.waste)}% extra for cuts; the bare area takes ${int(ceil(base))} ${noun(ceil(base), 'paver')}`
        ];
        steps = [
          `Patio area: ${areaStep}`,
          `Patio ${A(patio)} ÷ effective paver cell ${met ? `${formatNumber(cellIn * 6.4516)} cm²` : `${formatNumber(paverArea)} ft²`}: (${inch(v.paver_length)} + ${inch(v.joint)} joint) × (${inch(v.paver_width)} + ${inch(v.joint)}) = ${met ? formatNumber(cellIn * 6.4516) + ' cm²' : formatNumber(cellIn) + ' in²'}; ${formatNumber(base, 1)} cells`,
          `Allowing cuts: ${required} ${noun(required, 'paver')} (${formatNumber(base, 1)} × ${formatNumber(waste, 4)}, rounded up)`,
          `Packs: ${required} ÷ ${v.per_pack} ${noun(v.per_pack, 'paver')} per pack = ${upTo(required / v.per_pack, packs)} ${noun(packs, 'pack')}`,
          `Base: ${A(patio)} × ${inch(v.base_depth)} = ${volText(baseFt3)}; × ${formatNumber(v.base_density)} ${met ? 't/m³' : 'US tons/yd³'} = ${tonText(tons)}`,
          `Sand: ${A(patio)} × ${inch(v.sand_depth)} = ${volText(sandFt3)}`,
          `Edging: ${shape === 1 ? `π × ${L(v.diameter)}` : shape === 2 ? `2 × (${L(Math.max(v.length, v.length_2))} + ${L(v.width)} + ${L(v.width_2)})` : `2 × (${L(v.length)} + ${L(v.width)})`} = ${L(perim)}`
        ];
        return {base, required, purchase: packs, unit: noun(packs, 'pack'), head, lines, steps, area: patio, cell: paverArea, base_ft3: baseFt3, sand_ft3: sandFt3, tons, perimeter: perim};
      }
      case 'mulch': {
        // E1: entered area overrides length × width; bag vs bulk cost from the visitor's quotes (bulk rounded to the entered step).
        const bed = v.direct_area > 0 ? v.direct_area : area;
        if (!(bed > 0)) throw Error('Enter an area or both bed dimensions.');
        base = bed * v.depth / 12;
        required = base * waste;
        packs = ceil(required / v.bag_volume);
        unit = 'bags'; steps = system === 'metric'
          ? [`Bed volume: ${metricArea(bed)} × ${formatNumber(v.depth * 2.54)} cm = ${metricVolume(base)}`, `With ${formatNumber(v.waste)}% for settling and spillage: ${metricVolume(base)} × ${formatNumber(waste, 4)} = ${metricVolume(required)}`, `Bags: ${metricVolume(required)} ÷ ${formatNumber(v.bag_volume / CUFT_PER_M3, 4)} m³ per bag = ${upTo(required / v.bag_volume, packs)}`]
          : [`Bed volume: ${formatNumber(bed)} ft² × ${formatNumber(v.depth)} in ÷ 12 = ${formatNumber(base)} ft³`, `With ${formatNumber(v.waste)}% for settling and spillage: ${formatNumber(base)} ft³ × ${formatNumber(waste, 4)} = ${formatNumber(required)} ft³`, `Bags: ${formatNumber(required)} ft³ ÷ ${formatNumber(v.bag_volume)} ft³ per bag = ${upTo(required / v.bag_volume, packs)}`];
        const met = system === 'metric', yd3 = required / 27, m3 = required / CUFT_PER_M3;
        const bagCost = priced(v.bag_price) ? packs * v.bag_price : null;
        const bulkQ = met ? m3 : yd3, bulkCost = priced(v.bulk_price) ? bulkQ * v.bulk_price + (priced(v.delivery) ? v.delivery : 0) : null;
        lines = [
          met ? `Bulk equivalent: ${metricVolume(required)}` : `Bulk equivalent: ${formatNumber(yd3)} yd³ (${formatNumber(required)} ft³)`,
          bagCost !== null ? `Bags: ${packs} × ${usd(v.bag_price)} = ${usd(bagCost)}` : null,
          bulkCost !== null ? `Bulk: ${formatNumber(bulkQ)} ${met ? 'm³' : 'yd³'} × ${usd(v.bulk_price)}${priced(v.delivery) && v.delivery ? ` + ${usd(v.delivery)} delivery` : ''} = ${usd(bulkCost)}` : null,
          bagCost !== null && bulkCost !== null ? `${bagCost <= bulkCost ? 'Bags' : 'Bulk'} cost ${usd(Math.abs(bagCost - bulkCost))} less with these prices` : null,
          `Includes ${formatNumber(v.waste)}% extra for settling and spillage`
        ];
        break;
      }
      case 'gravel': {
        base = area * v.depth / 12;
        const cubicYards = base / 27;
        const density = system === 'metric' ? v.density * 0.8427774677779523 : v.density;
        required = cubicYards * density * waste;
        const step = system === 'metric' ? v.purchase_step * 1.1023113109 : v.purchase_step;
        packs = ceil(required / step) * v.purchase_step;
        unit = system === 'metric' ? 'metric tonnes' : 'US short tons';
        steps = system === 'metric'
          ? [`Base volume: ${formatNumber(v.length / FT_PER_M)} m × ${formatNumber(v.width / FT_PER_M)} m × ${formatNumber(v.depth * 2.54)} cm = ${metricVolume(base)}`, `Weight: ${metricVolume(base)} × ${formatNumber(v.density)} t/m³ × ${formatNumber(waste, 4)} = ${formatNumber(required / SWITCH_FACTORS.ton, 1)} metric ${noun(required / SWITCH_FACTORS.ton, "tonne")}`, `Rounded up to the ${formatNumber(v.purchase_step)} t delivery step: ${formatNumber(packs)} metric ${noun(packs, "tonne")}`]
          : [`Base volume: ${formatNumber(v.length)} ft × ${formatNumber(v.width)} ft × ${formatNumber(v.depth)} in ÷ 12 = ${formatNumber(base)} ft³ = ${formatNumber(cubicYards)} yd³`, `Weight: ${formatNumber(cubicYards)} yd³ × ${formatNumber(v.density)} tons per yd³ × ${formatNumber(waste, 4)} = ${formatNumber(required, 1)} US short ${noun(required, "ton")}`, `Rounded up to the ${formatNumber(v.purchase_step)} ton delivery step: ${formatNumber(packs)} US short ${noun(packs, "ton")}`];
        // E1: cubic yards with the same allowance, and price per ton or per yd³ from the visitor's quote (+ delivery).
        const yd3 = cubicYards * waste, met = system === 'metric';
        const qty = met ? packs : packs;  // purchase in the entered delivery unit
        const tonCost = priced(v.ton_price) ? qty * v.ton_price + (priced(v.delivery) ? v.delivery : 0) : null;
        const ydCost = priced(v.yd_price) ? (met ? base * waste / CUFT_PER_M3 : yd3) * v.yd_price + (priced(v.delivery) ? v.delivery : 0) : null;
        lines = [
          met ? `Volume with ${formatNumber(v.waste)}% extra: ${metricVolume(base * waste)}` : `Volume with ${formatNumber(v.waste)}% extra: ${formatNumber(yd3)} yd³ (${formatNumber(base * waste)} ft³)`,
          tonCost !== null ? `Priced by the ton: ${formatNumber(qty, 1)} × ${usd(v.ton_price)}${priced(v.delivery) && v.delivery ? ` + ${usd(v.delivery)} delivery` : ''} = ${usd(tonCost)}` : null,
          ydCost !== null ? `Priced by the ${met ? 'm³' : 'yd³'}: ${formatNumber(met ? base * waste / CUFT_PER_M3 : yd3)} × ${usd(v.yd_price)}${priced(v.delivery) && v.delivery ? ` + ${usd(v.delivery)} delivery` : ''} = ${usd(ydCost)}` : null,
          `Includes ${formatNumber(v.waste)}% extra for spreading and compaction`
        ];
        break;
      }
      case 'paint': {
        // E1: head = gallons of paint (cans on line 2); room mode (four walls of L × W × H, doors and windows by count, ceiling
        // optional); primer coat; optional price per can. Coverage stays the visitor's label value.
        const met = system === 'metric';
        const room = v.mode === 1;
        if (![0, 1].includes(v.mode || 0)) throw Error('Choose walls or a whole room.');
        if (!Number.isSafeInteger(v.doors) || !Number.isSafeInteger(v.windows)) throw Error('Enter whole numbers of doors and windows.');
        const walls = room ? 2 * (v.room_length + v.room_width) * v.height : v.length * v.height;
        const open = v.openings + v.doors * v.door_area + v.windows * v.window_area;
        const ceilingA = room && v.ceiling === 1 ? v.room_length * v.room_width : 0;
        base = walls - open + ceilingA;
        if (walls - open <= 0) throw Error('Openings must be smaller than the wall area.');
        required = base * v.coats * waste / v.coverage;
        packs = ceil(required / v.can_size);
        const primer = v.primer === 1 ? base * waste / v.coverage : 0, primerCans = primer ? ceil(primer / v.can_size) : 0;
        const A = a => met ? metricArea(a) : `${formatNumber(a)} ft²`, G = g => met ? `${formatNumber(g * L_PER_US_GALLON)} L` : `${formatNumber(g)} ${noun(g, 'gallon')}`;
        const L = x => met ? `${formatNumber(x / FT_PER_M)} m` : `${formatNumber(x)} ft`;
        const lines = [
          `${packs} ${noun(packs, 'can')} of ${G(v.can_size)}`,
          primer ? `Primer, one coat: ${G(primer)}, ${primerCans} ${noun(primerCans, 'can')}` : null,
          costLine([['cans of paint', packs, v.can_price], ['cans of primer', primerCans, v.primer_price]]),
          `Includes ${formatNumber(v.waste)}% extra; ${formatNumber(v.coats)} ${noun(v.coats, 'coat')} over ${A(base)}`
        ];
        steps = [
          room ? `Walls: 2 × (${L(v.room_length)} + ${L(v.room_width)}) × ${L(v.height)} = ${A(walls)}` : `Walls: ${L(v.length)} × ${L(v.height)} = ${A(walls)}`,
          `Openings: ${A(v.openings)}${v.doors ? ` + ${v.doors} ${noun(v.doors, 'door')} × ${A(v.door_area)}` : ''}${v.windows ? ` + ${v.windows} ${noun(v.windows, 'window')} × ${A(v.window_area)}` : ''}${v.doors || v.windows ? ` = ${A(open)}` : ''}`,
          `Paintable area: ${A(walls)} − ${A(open)} = ${A(walls - open)}${ceilingA ? ` + ceiling ${A(ceilingA)} = ${A(base)}` : ''}`,
          `Paint: ${A(base)} × ${formatNumber(v.coats)} ${noun(v.coats, 'coat')} × ${formatNumber(waste, 4)} ÷ ${met ? formatNumber(v.coverage / SQFT_PER_M2 / L_PER_US_GALLON) + ' m²/L' : formatNumber(v.coverage) + ' ft²/gal'} = ${G(required)}`,
          `Cans: ${G(required)} ÷ ${G(v.can_size)} per can = ${formatNumber(required / v.can_size, 1)}, rounded up to ${packs}`
        ];
        return {base, required, purchase: packs, unit: noun(packs, 'can'), head: met ? G(required) : `${headNumber(required)} ${noun(required, 'gallon')}`, lines, steps, primer};
      }
      case 'drywall': {
        // E1: head = sheets (packs on line 2); room mode (length × width × height: four walls, ceiling optional); door and window counts
        // with their sizes; sheet size list sets the two sheet fields; screws, joint compound and tape from label values; optional price.
        const met = system === 'metric';
        const room = v.mode === 1;
        if (![0, 1].includes(v.mode || 0)) throw Error('Choose walls or a whole room.');
        const wallArea = room ? 2 * (v.room_length + v.room_width) * v.height : v.length * v.height;
        const ceilingArea = room && v.ceiling === 1 ? v.room_length * v.room_width : 0;
        if (room && !(v.room_length > 0 && v.room_width > 0)) throw Error('Enter the room length and width.');
        const openArea = v.openings + v.doors * v.door_area + v.windows * v.window_area;
        if (!Number.isSafeInteger(v.doors) || !Number.isSafeInteger(v.windows)) throw Error('Enter whole numbers of doors and windows.');
        base = wallArea - openArea + ceilingArea;
        if (wallArea - openArea <= 0) throw Error('Openings must be smaller than the wall area.');
        const sheetArea = v.sheet_width * v.sheet_height;
        required = ceil(base * waste / sheetArea);
        packs = ceil(required / v.per_pack);
        const A = a => met ? metricArea(a) : `${formatNumber(a)} ft²`, L = x => met ? `${formatNumber(x / FT_PER_M)} m` : `${formatNumber(x)} ft`;
        const screws = v.screws_per_sheet > 0 ? ceil(required * v.screws_per_sheet) : 0;
        const mud = v.mud_cov > 0 ? ceil(base / v.mud_cov) : 0, tape = v.tape_cov > 0 ? ceil(base / v.tape_cov) : 0;
        const lines = [
          `${packs} ${noun(packs, 'pack')} of ${v.per_pack} ${noun(v.per_pack, 'sheet')} (${L(v.sheet_width)} × ${L(v.sheet_height)})`,
          screws ? `Screws: ${int(screws)} at ${formatNumber(v.screws_per_sheet)} per sheet` : null,
          mud ? `Joint compound: ${mud} ${noun(mud, 'bucket')} at ${A(v.mud_cov)} per bucket` : null,
          tape ? `Joint tape: ${tape} ${noun(tape, 'roll')} at ${A(v.tape_cov)} of board per roll` : null,
          costLine([['sheets', required, v.sheet_price], ['buckets of compound', mud, v.mud_price], ['rolls of tape', tape, v.tape_price]]),
          `Includes ${formatNumber(v.waste)}% extra for cuts; the board area is ${A(base)}`
        ];
        steps = [
          room ? `Walls: 2 × (${L(v.room_length)} + ${L(v.room_width)}) × ${L(v.height)} = ${A(wallArea)}` : `Walls: ${L(v.length)} × ${L(v.height)} = ${A(wallArea)}`,
          `Openings: ${A(v.openings)}${v.doors ? ` + ${v.doors} ${noun(v.doors, 'door')} × ${A(v.door_area)}` : ''}${v.windows ? ` + ${v.windows} ${noun(v.windows, 'window')} × ${A(v.window_area)}` : ''}${v.doors || v.windows ? ` = ${A(openArea)}` : ''}`,
          `Net wall: ${A(wallArea)} − ${A(openArea)} = ${A(wallArea - openArea)}${ceilingArea ? `; plus ceiling ${L(v.room_length)} × ${L(v.room_width)} = ${A(ceilingArea)}; board area ${A(base)}` : ''}`,
          `Sheets: ${A(base)} × ${formatNumber(waste, 4)} ÷ ${A(sheetArea)} per sheet = ${formatNumber(base * waste / sheetArea, 1)}, rounded up to ${required}`,
          `Packs: ${required} ÷ ${v.per_pack} per pack, rounded up to ${packs}`
        ];
        return {base, required, purchase: packs, unit: noun(packs, 'pack'), head: `${required} ${noun(required, 'sheet')}`, lines, steps, screws, mud, tape};
      }
      case 'flooring': {
        // E1: up to 10 rooms or areas (an L-shaped room = two rectangles), straight or diagonal allowance, underlayment rolls from the
        // label coverage, trim length = room perimeters minus door openings, optional prices. Geometry only, no product presets.
        const met = system === 'metric';
        const n = v.rooms || 1;
        if (!Number.isSafeInteger(n) || n < 1 || n > 10) throw Error('Choose 1 to 10 rooms.');
        const rooms = [[v.length, v.width]];
        for (let i = 2; i <= n; i++) {
          const l = v['length_' + i], w = v['width_' + i];
          if (!l && !w) continue;  // a row not filled in yet is skipped, not an error
          if (!(l > 0 && w > 0)) throw Error(`Enter both sides of room ${i}.`);
          rooms.push([l, w]);
        }
        if (!(v.length > 0 && v.width > 0)) throw Error('Enter both sides of room 1.');
        base = rooms.reduce((t, [l, w]) => t + l * w, 0);
        const diag = v.layout === 1, pct = diag ? v.diag_waste : v.waste;
        if (![0, 1].includes(v.layout || 0)) throw Error('Choose a straight or diagonal layout.');
        required = base * (1 + pct / 100);
        packs = ceil(required / v.carton_coverage);
        const perim = rooms.reduce((t, [l, w]) => t + 2 * (l + w), 0), trim = Math.max(0, perim - v.door_width);
        const rolls = v.underlay_cov > 0 ? ceil(base / v.underlay_cov) : 0;
        const A = a => met ? metricArea(a) : `${formatNumber(a)} ft²`, L = x => met ? `${formatNumber(x / FT_PER_M)} m` : `${formatNumber(x)} ft`;
        const lines = [
          `Covers ${A(packs * v.carton_coverage)} at ${A(v.carton_coverage)} per carton`,
          rolls ? `Underlayment: ${rolls} ${noun(rolls, 'roll')} at ${A(v.underlay_cov)} per roll` : null,
          `Baseboard or quarter round: ${L(trim)} (room perimeters minus ${L(v.door_width)} of doorways)`,
          costLine([['cartons', packs, v.carton_price], ['rolls of underlayment', rolls, v.underlay_price], ['ft of trim', trim, v.trim_price, formatNumber(trim)]]),
          `Includes ${formatNumber(pct)}% extra for ${diag ? 'a diagonal layout' : 'cuts'}; the bare floor is ${A(base)}`
        ];
        steps = [
          `Floor: ${rooms.map(([l, w]) => `${L(l)} × ${L(w)}`).join(' + ')} = ${A(base)}`,
          `With ${formatNumber(pct)}% extra: ${A(base)} × ${formatNumber(1 + pct / 100, 4)} = ${A(required)}`,
          `Cartons: ${A(required)} ÷ ${A(v.carton_coverage)} per carton = ${formatNumber(required / v.carton_coverage, 1)}, rounded up to ${packs}`,
          `Trim: ${rooms.map(([l, w]) => `2 × (${L(l)} + ${L(w)})`).join(' + ')} − ${L(v.door_width)} = ${L(trim)}`
        ];
        return {base, required, purchase: packs, unit: noun(packs, 'carton'), head: `${packs} ${noun(packs, 'carton')}`, lines, steps, trim, rolls};
      }
      case 'insulation': {
        const bays = ceil(v.length * 12 / v.stud_spacing);
        // W4: batts fill the stud cavity, not the full wall: subtract one bottom and two top plates (3 × 1.5 in)
        const cavity = v.height * 12 - 4.5;
        if (!(cavity > 0)) throw Error('Wall height must be more than 4.5 in (the plates).');
        const vertical = ceil(cavity / v.batt_length);
        base = bays * vertical;
        required = ceil(base * waste);
        packs = ceil(required / v.batts_per_pack);
        // E1: head = batts (the H1 asks for batts); packs on line 2
        lines = [`${packs} ${noun(packs, 'pack')} of ${v.batts_per_pack} ${noun(v.batts_per_pack, 'batt')}`, `Includes ${formatNumber(v.waste)}% extra; the wall takes ${base} ${noun(base, 'batt')}`];
        const met = system === 'metric', cm = x => `${formatNumber(x * 2.54)} cm`, inch = x => met ? cm(x) : `${formatNumber(x)} in`;
        unit = 'packs'; steps = [
          met ? `Stud bays: ${formatNumber(v.length / FT_PER_M)} m ÷ ${cm(v.stud_spacing)} spacing = ${upTo(v.length * 12 / v.stud_spacing, bays)}`
              : `Stud bays: ${formatNumber(v.length)} ft × 12 ÷ ${formatNumber(v.stud_spacing)} in spacing = ${upTo(v.length * 12 / v.stud_spacing, bays)}`,
          met ? `Cavity: ${formatNumber(v.height / FT_PER_M)} m − ${cm(4.5)} of plates = ${cm(cavity)}; ${cm(cavity)} ÷ ${cm(v.batt_length)} per batt = ${upTo(cavity / v.batt_length, vertical)} ${noun(vertical, 'piece')} per bay`
              : `Cavity: ${formatNumber(v.height)} ft × 12 − 4.5 in of plates = ${inch(cavity)}; ${inch(cavity)} ÷ ${inch(v.batt_length)} per batt = ${upTo(cavity / v.batt_length, vertical)} ${noun(vertical, 'piece')} per bay`,
          `Batts: ${bays} ${noun(bays, 'bay')} × ${vertical} = ${base}; with ${formatNumber(v.waste)}% extra, ${base} × ${formatNumber(waste, 4)} = ${upTo(base * waste, required)} ${noun(required, 'batt')}`,
          `Packs: ${required} ÷ ${v.batts_per_pack} ${noun(v.batts_per_pack, 'batt')} per pack = ${upTo(required / v.batts_per_pack, packs)}`]; break;
      }
      case 'roofing': {
        base = area * Math.sqrt(1 + (v.pitch / 12) ** 2);
        required = base * waste;
        packs = ceil(required / v.bundle_coverage);
        unit = 'bundles'; steps = system === 'metric'
          ? [`Roof surface: ${formatNumber(v.length / FT_PER_M)} m × ${formatNumber(v.width / FT_PER_M)} m footprint × √(1 + (${formatNumber(v.pitch * 2.54)} cm ÷ ${formatNumber(12 * 2.54)} cm)²) = ${metricArea(base)}`, `With ${formatNumber(v.waste)}% for cuts and starter: ${metricArea(base)} × ${formatNumber(waste, 4)} = ${metricArea(required)}`, `Bundles: ${metricArea(required)} ÷ ${formatNumber(v.bundle_coverage / SQFT_PER_M2)} m² per bundle = ${upTo(required / v.bundle_coverage, packs)}`]
          : [`Roof surface: ${formatNumber(v.length)} ft × ${formatNumber(v.width)} ft footprint × √(1 + (${formatNumber(v.pitch)} ÷ 12)²) = ${formatNumber(base, 1)} ft²`, `With ${formatNumber(v.waste)}% for cuts and starter: ${formatNumber(base, 1)} ft² × ${formatNumber(waste, 4)} = ${formatNumber(required, 1)} ft²`, `Bundles: ${formatNumber(required, 1)} ft² ÷ ${formatNumber(v.bundle_coverage)} ft² per bundle = ${upTo(required / v.bundle_coverage, packs)}`]; break;
      }
      case 'retaining-wall': {
        // E1: buried first course, cap units, base trench rock and drainage aggregate (Allan Block residential manual: 24 in wide trench,
        // 6 in of wall rock, 12 in of wall rock behind the block, about 1 in buried per ft of height; all are inputs here), drain pipe
        // length, tons from the supplier's density, optional prices. Head = blocks, pallets on line 2.
        const met = system === 'metric';
        const perCourse = ceil(v.length * 12 / v.block_length);
        const courses = ceil((v.height * 12 + v.bury) / v.block_height);
        base = perCourse * courses;
        required = ceil(base * waste);
        packs = ceil(required / v.blocks_per_pallet);
        const caps = v.cap_length > 0 ? ceil(v.length * 12 / v.cap_length * waste) : 0;
        const baseFt3 = v.length * (v.base_width / 12) * (v.base_depth / 12);
        const drainFt3 = v.length * (v.drain_width / 12) * ((v.height * 12 + v.bury) / 12);
        const rockFt3 = baseFt3 + drainFt3;
        const tons = rockFt3 / 27 * (met ? v.rock_density * 0.8427774677779523 : v.rock_density);
        const L = x => met ? `${formatNumber(x / FT_PER_M)} m` : `${formatNumber(x)} ft`, inch = n => met ? `${formatNumber(n * 2.54)} cm` : `${formatNumber(n)} in`;
        const V = f => met ? metricVolume(f) : `${formatNumber(f / 27)} yd³ (${formatNumber(f)} ft³)`;
        const T = t => met ? `${formatNumber(t / SWITCH_FACTORS.ton, 1)} metric tonnes` : `${formatNumber(t, 1)} US tons`;
        const lines = [
          `${packs} ${noun(packs, 'pallet')} at ${v.blocks_per_pallet} blocks per pallet`,
          caps ? `${caps} cap ${noun(caps, 'block')} for the top course` : null,
          `Gravel: ${V(rockFt3)}, about ${T(tons)}`,
          `Drain pipe: ${L(v.length)} along the back of the base (Allan Block calls for one on walls over ${met ? '1.2 m' : '4 ft'} or wet sites)`,
          costLine([['blocks', required, v.block_price], ['caps', caps, v.cap_price], [met ? 'metric tonnes of gravel' : 'US tons of gravel', met ? tons / SWITCH_FACTORS.ton : tons, v.rock_price, formatNumber(met ? tons / SWITCH_FACTORS.ton : tons, 1)]]),
          `Includes ${formatNumber(v.waste)}% extra for cuts and breakage; the wall itself is ${int(base)} ${noun(base, 'block')}`
        ];
        steps = [
          `Per course: ${L(v.length)} ÷ ${inch(v.block_length)} block = ${formatNumber(v.length * 12 / v.block_length, 1)}, rounded up to ${perCourse}`,
          `Courses: (${inch(v.height * 12)} exposed + ${inch(v.bury)} buried) ÷ ${inch(v.block_height)} = ${formatNumber((v.height * 12 + v.bury) / v.block_height, 1)}, rounded up to ${courses}`,
          `Blocks: ${perCourse} × ${courses} = ${base}; with ${formatNumber(v.waste)}% extra, ${base} × ${formatNumber(waste, 4)} = ${formatNumber(base * waste, 1)}, rounded up to ${int(required)}; ÷ ${v.blocks_per_pallet} per pallet = ${packs} ${noun(packs, 'pallet')}`,
          caps ? `Caps: ${L(v.length)} ÷ ${inch(v.cap_length)} × ${formatNumber(waste, 4)} = ${formatNumber(v.length * 12 / v.cap_length * waste, 1)}, rounded up to ${caps}` : 'Caps: enter a cap length to count cap units',
          `Base pad: ${L(v.length)} × ${inch(v.base_width)} wide × ${inch(v.base_depth)} deep = ${V(baseFt3)}`,
          `Drainage zone: ${L(v.length)} × ${inch(v.drain_width)} behind the block × ${inch(v.height * 12 + v.bury)} tall = ${V(drainFt3)}`,
          `Weight: ${formatNumber(rockFt3 / 27)} yd³ × ${formatNumber(v.rock_density)} ${met ? 't/m³' : 'US tons/yd³'} = ${T(tons)}`
        ];
        return {base, required, purchase: packs, unit: noun(packs, 'pallet'), head: `${int(required)} ${noun(required, 'block')}`, lines, steps, caps, tons};
      }
/* Insert these cases immediately before default: in calculate()'s switch. */
      case 'tile-count': {
        // E1: head = tiles (boxes on line 2); grout and thinset bags from the coverage on the visitor's bag label; box price.
        n2Validate(Object.fromEntries(Object.entries(input).filter(([, x]) => !x.opt)), ['layout', 'per_box']);
        if (![0, 1].includes(v.layout)) throw Error('Choose a straight or diagonal layout.');
        const fieldArea = v.direct_area > 0 ? v.direct_area : v.length * v.width;
        if (!(fieldArea > 0)) throw Error('Enter a positive area or both positive room dimensions.');
        const cell = (v.tile_length + v.joint) * (v.tile_width + v.joint) / 144;
        const face = v.tile_length * v.tile_width / 144;
        const selectedWaste = v.layout === 1 ? v.diagonal_waste : v.waste;
        const pieces = ceil(fieldArea / cell * (1 + selectedWaste / 100));
        if (!(v.per_box > 0) && !(v.box_area >= face))
          throw Error('Enter pieces per box, or set it to 0 and enter box coverage at least one tile face.');
        const coverageRatio = v.box_area / face;
        const coverageCount = Math.floor(coverageRatio + 4 * Number.EPSILON * Math.abs(coverageRatio));
        const boxCount = v.per_box > 0 ? v.per_box : coverageCount;
        const boxes = ceil(pieces / boxCount);
        const areaText = a => system === 'metric' ? metricArea(a) : `${formatNumber(a)} ft²`;
        const grout = v.grout_cov > 0 ? ceil(fieldArea / v.grout_cov) : 0, thinset = v.thinset_cov > 0 ? ceil(fieldArea / v.thinset_cov) : 0;
        const r = n2Result(fieldArea / cell, pieces, boxes, 'box', [
          v.direct_area > 0 ? `Tile field: ${areaText(fieldArea)} (entered area overrides dimensions)`
            : `Tile field: ${system === 'metric' ? `${formatNumber(v.length / FT_PER_M)} m × ${formatNumber(v.width / FT_PER_M)} m` : `${formatNumber(v.length)} ft × ${formatNumber(v.width)} ft`} = ${areaText(fieldArea)}`,
          `Installed tile-plus-joint cell: ${system === 'metric' ? `(${formatNumber(v.tile_length * 2.54)} cm + ${formatNumber(v.joint * 2.54)} cm) × (${formatNumber(v.tile_width * 2.54)} cm + ${formatNumber(v.joint * 2.54)} cm) ÷ 10,000` : `(${frac16(v.tile_length)} in + ${frac16(v.joint)} in) × (${frac16(v.tile_width)} in + ${frac16(v.joint)} in) ÷ 144`} = ${areaText(cell)}; area method, not a row-by-row cutting layout`,
          `Tiles: ${areaText(fieldArea)} ÷ ${areaText(cell)} per tile ${eqText(areaText(fieldArea), areaText(cell), formatNumber(fieldArea / cell))} ${formatNumber(fieldArea / cell)}; with ${formatNumber(selectedWaste)}% for a ${v.layout === 1 ? 'diagonal' : 'straight'} layout, × ${formatNumber(1 + selectedWaste / 100, 4)} = ${upTo(fieldArea / cell * (1 + selectedWaste / 100), pieces)} ${noun(pieces, 'tile')}`,
          v.per_box > 0 ? `Boxes: ${pieces} ÷ ${v.per_box} ${noun(v.per_box, 'tile')} per box = ${upTo(pieces / v.per_box, boxes)}`
            : `Label coverage ${areaText(v.box_area)} ÷ one tile face ${areaText(face)} = ${formatNumber(coverageRatio)}; conservatively use ${coverageCount} whole tiles per box, then round boxes up`,
          'Check edge cuts and keep a few matching tiles for repairs.'
        ], {pieces, boxes, field_area: fieldArea, allowance: selectedWaste});
        r.head = `${int(pieces)} ${noun(pieces, 'tile')}`;
        r.lines = [
          `${boxes} ${noun(boxes, 'box', 'boxes')} of ${boxCount} ${noun(boxCount, 'tile')}`,
          grout ? `Grout: ${grout} ${noun(grout, 'bag')} at ${areaText(v.grout_cov)} per bag (label coverage for your tile and joint)` : null,
          thinset ? `Thinset: ${thinset} ${noun(thinset, 'bag')} at ${areaText(v.thinset_cov)} per bag (label coverage for your trowel)` : null,
          costLine([['boxes', boxes, v.box_price], ['bags of grout', grout, v.grout_price], ['bags of thinset', thinset, v.thinset_price]]),
          `Includes ${formatNumber(selectedWaste)}% extra for a ${v.layout === 1 ? 'diagonal' : 'straight'} layout; the bare area takes ${int(ceil(fieldArea / cell))} ${noun(ceil(fieldArea / cell), 'tile')}`
        ];
        return r;
      }
      case 'stair-stringer': {
        // E1: riser count (auto or fixed), angle, stringer count and board length, floor opening for headroom, run limit, board cost.
        // Limits: 7 3/4 in rise, 10 in tread, 6 ft 8 in headroom, 36 in width, landing every 12 ft of rise (2021 IRC R311.7 as summarized
        // by Stillwater OK and Saint Paul MN handouts in the page sources). Stringer spacing, floor depth and price are visitor inputs.
        n3Validate(Object.fromEntries(Object.entries(input).filter(([, x]) => !x.opt)));
        const fixed = v.riser_count || 0;
        if (fixed && (!Number.isSafeInteger(fixed) || fixed < 2)) throw Error('Enter a whole number of risers of 2 or more, or 0 to work it out from the maximum rise.');
        const risers = fixed || ceil(v.total_rise / v.max_rise);
        if (!Number.isSafeInteger(risers) || risers < 1) throw Error('Result exceeds the supported range.');
        const rise = v.total_rise / risers, treads = risers - 1, run = v.tread_run;
        if (risers === 1) {
          const d1 = n => system === 'metric' ? `${formatNumber(n * 2.54)} cm` : `${formatNumber(n)} in`;
          return {base: v.total_rise, required: 1, purchase: 1, unit: 'riser', head: '1 riser', steps: [
            `${d1(v.total_rise)} is within one ${d1(v.max_rise)} riser: a single step, so there are no treads and no stringers to cut`]};
        }
        const totalRun = treads * run, hyp = Math.hypot(rise, run);
        const pitchLine = treads * hyp, slope = Math.hypot(v.total_rise, totalRun), board = risers * hyp;
        const angle = Math.atan2(rise, run) * 180 / Math.PI;
        const spaces = ceil(v.stair_width / v.stringer_spacing), stringers = spaces + 1;
        const stock = Math.max(8, 2 * ceil(board / 24));
        const head = 80, edge = (v.total_rise - v.floor_depth - head - rise) * run / rise;
        const opening = Math.min(totalRun, Math.max(0, totalRun - edge));
        const met = system === 'metric';
        const dim = n => met ? `${formatNumber(n * 2.54)} cm` : `${formatNumber(n)} in`;
        const u = n => formatNumber(met ? n * 2.54 : n);
        const dimF = n => met ? `${formatNumber(n * 0.0254)} m` : `${formatNumber(n, 1)} in (${formatNumber(n / 12, 1)} ft)`;  // e5fix G5: lengths to 0.1
        const riseOk = rise <= 7.75 + 1e-9, runOk = run >= 10 - 1e-9;
        const fit = v.run_limit > 0 ? (totalRun <= v.run_limit + 1e-9
          ? `Fits the ${dim(v.run_limit)} of floor space you entered (${dim(v.run_limit - totalRun)} to spare)`
          : `Needs ${dim(totalRun - v.run_limit)} more floor space than the ${dim(v.run_limit)} you entered; the deepest tread that fits is ${dim(v.run_limit / treads)}`) : null;
        const lines = [
          `${treads} ${noun(treads, 'tread')} ${dim(run)} deep; each riser ${dim(rise)}${met ? '' : ` (about ${frac16(rise)} in on a tape)`}`,
          `Total run ${dimF(totalRun)}; stair angle ${formatNumber(angle, 1)}°`,
          `${stringers} cut stringers for a ${dim(v.stair_width)} wide stair at ${dim(v.stringer_spacing)} spacing; each needs a board at least ${dimF(board)} long${met ? '' : `, so buy ${stockLen(stock)} 2x12s`}`,
          costLine([['stringer boards', stringers, v.board_price]]),
          opening > 0 ? `Floor opening for ${met ? '203.2 cm' : '6 ft 8 in'} of headroom: at least ${dimF(opening)} long, measured back from the top riser (${dim(v.floor_depth)} floor depth)`
            : `Headroom: the floor above does not reach ${met ? '203.2 cm' : '6 ft 8 in'} over any tread, so no opening length is needed`,
          `Checks: riser ${dim(rise)} ${riseOk ? 'is within' : 'is OVER'} the ${dim(7.75)} maximum; tread ${dim(run)} ${runOk ? 'meets' : 'is UNDER'} the ${dim(10)} minimum; ${v.total_rise > 144 + 1e-9 ? `a rise over ${met ? '365.76 cm' : '12 ft'} needs a landing part way` : 'no mid-flight landing needed'}`,
          fit
        ];
        const steps = [
          fixed ? `Risers: set to ${risers}; rise = ${dim(v.total_rise)} ÷ ${risers} = ${dim(rise)}`
            : `Risers: ${dim(v.total_rise)} ÷ ${dim(v.max_rise)} = ${formatNumber(v.total_rise / v.max_rise)}, rounded up to ${risers}; rise = ${dim(v.total_rise)} ÷ ${risers} = ${dim(rise)}`,
          `Treads: ${risers} − 1 = ${treads}, because the upper floor is the top step; run = ${treads} × ${dim(run)} = ${dim(totalRun)}`,
          `Angle: arctan(${u(rise)} ÷ ${u(run)}) = ${formatNumber(angle, 1)}°`,
          `Pitch line over the ${treads} tread steps: ${treads} × √(${u(rise)}² + ${u(run)}²) = ${dim(pitchLine)}; straight line from floor to top nosing: √(${u(v.total_rise)}² + ${u(totalRun)}²) = ${dim(slope)}`,
          `Stringer board: ${risers} rise-and-run steps × ${dim(hyp)} = ${dim(board)}${met ? '' : `, rounded up to the next even lumber length, ${stock} ft`}`,
          `Stringers: ${dim(v.stair_width)} ÷ ${dim(v.stringer_spacing)} = ${formatNumber(v.stair_width / v.stringer_spacing)}, rounded up to ${spaces} ${noun(spaces, 'space')}, plus one = ${stringers}`,
          `Headroom: the opening edge can sit ${dim(Math.max(0, edge))} from the bottom riser: (${u(v.total_rise)} − ${u(v.floor_depth)} − ${u(head)} − ${u(rise)}) × ${u(run)} ÷ ${u(rise)}; opening = ${u(totalRun)} − that = ${dim(opening)}`,
          run < 11 - 1e-9 ? `Treads under ${dim(11)} need a nosing of ${dim(0.75)} to ${dim(1.25)} (2021 IRC R311.7.5.3)` : `At ${dim(11)} or deeper, the nosing is optional (2021 IRC R311.7.5.3 exception)`
        ];
        return {base: v.total_rise, required: risers, purchase: risers, unit: noun(risers, 'riser'), head: `${risers} ${noun(risers, 'riser')}`,
          lines, steps, risers, treads, rise, total_run: totalRun, stringers, board, opening};
      }
      case 'concrete-block-wall': {
        // E1: head = blocks; block width selects the Titan America Block Estimating Guide fill volumes (2-core units: 6/8/10/12 in =
        // 0.17/0.25/0.33/0.39 ft³ per block; bond beam lintel 6/8/12 in = 0.173/0.22/0.37 ft³ per ft, no 10 in figure); core fill %,
        // bond-beam courses, QUIKRETE 1101 bag yields (0.30/0.375/0.45/0.60 ft³), optional prices.
        n3Validate(Object.fromEntries(Object.entries(input).filter(([, x]) => !x.opt)));
        const gross = v.length * v.height;
        let net = gross - v.openings;
        const tolerance = 4 * Number.EPSILON * Math.max(gross, v.openings);
        if (net < -tolerance) throw Error('Openings cannot exceed the gross wall area.');
        if (Math.abs(net) <= tolerance) net = 0;
        if (net === 0) throw Error('Openings equal the whole wall area, so there is no block wall to estimate. Reduce the openings.');
        const CORE = {6: 0.17, 8: 0.25, 10: 0.33, 12: 0.39}, BBL = {6: 0.173, 8: 0.22, 12: 0.37}, YIELD = {40: 0.30, 50: 0.375, 60: 0.45, 80: 0.60};
        const size = v.block_size || 8, bagLb = v.fill_bag || 80;
        if (!CORE[size]) throw Error('Choose a 6, 8, 10 or 12 in block.');
        if (!YIELD[bagLb]) throw Error('Choose a 40, 50, 60 or 80 lb concrete bag.');
        if (v.fill_pct > 100) throw Error('Core fill cannot be more than 100% of the blocks.');
        if (!Number.isSafeInteger(v.bond_courses)) throw Error('Enter a whole number of bond-beam courses.');
        const equivalent = net * 144 / (8 * 16);
        const blocks = ceil(equivalent * waste);
        const bags = ceil(blocks / v.blocks_per_bag * (1 + v.mortar_waste / 100));
        const coreFt3 = equivalent * (v.fill_pct / 100) * CORE[size];
        const beamFt3 = BBL[size] ? v.bond_courses * v.length * BBL[size] : 0;
        const fillFt3 = coreFt3 + beamFt3, fillBags = ceil(fillFt3 / YIELD[bagLb]);
        const met = system === 'metric';
        const A = a => met ? metricArea(a) : `${formatNumber(a)} ft²`, V = f => met ? metricVolume(f) : `${formatNumber(f)} ft³ (${formatNumber(f / 27)} yd³)`;
        const sizeText = met ? `${formatNumber(size * 2.54)} cm` : `${size} in`;
        const lines = [
          `${bags} ${noun(bags, 'bag')} of mortar at ${formatNumber(v.blocks_per_bag)} blocks per bag`,
          fillFt3 > 0 ? `Concrete fill: ${V(fillFt3)}, ${fillBags} ${noun(fillBags, 'bag')} of ${met ? ({40: '18.1', 50: '22.6', 60: '27.2', 80: '36.2'})[bagLb] + ' kg' : bagLb + ' lb'} concrete mix` : 'Concrete fill: none (no cores filled and no bond beam)',
          v.bond_courses > 0 && !BBL[size] ? `Bond beam: the Titan table lists no ${sizeText} bond-beam figure, so it is not counted` : null,
          costLine([['blocks', blocks, v.block_price], ['bags of mortar', bags, v.mortar_price], ['bags of concrete', fillBags, v.fill_price]]),
          `Includes ${formatNumber(v.waste)}% extra blocks; the wall itself takes ${int(ceil(equivalent))} ${noun(ceil(equivalent), 'block')}`
        ];
        const steps = [
          `Wall: ${A(gross)} − openings ${A(v.openings)} = ${A(net)}`,
          `Blocks: ${A(net)} ÷ one ${met ? '20.32 × 40.64 cm' : '8 × 16 in'} face with its joint = ${met ? `${formatNumber(net / SQFT_PER_M2)} ÷ (0.2032 × 0.4064)` : `${formatNumber(net)} × 144 ÷ (8 × 16)`} = ${formatNumber(equivalent, 1)}; with ${formatNumber(v.waste)}% extra, ${formatNumber(equivalent, 1)} × ${formatNumber(waste, 4)} = ${formatNumber(equivalent * waste, 1)}, rounded up to ${blocks}`,
          `Mortar: ${blocks} blocks ÷ ${formatNumber(v.blocks_per_bag)} per bag${v.mortar_waste ? ` + ${formatNumber(v.mortar_waste)}%` : ''} = ${formatNumber(blocks / v.blocks_per_bag * (1 + v.mortar_waste / 100), 1)}, rounded up to ${bags} (QUIKRETE Mortar Mix No. 1102 label yield; change it for another mix)`,
          // E6: no "× 0%" step when no cores are filled
          !(v.fill_pct > 0) ? null : `Core fill: ${formatNumber(equivalent, 1)} wall blocks × ${formatNumber(v.fill_pct)}% × ${met ? formatNumber(CORE[size] / CUFT_PER_M3 * 1000, 1) + ' L' : CORE[size] + ' ft³'} per ${sizeText} block = ${V(coreFt3)}`,
          BBL[size] ? `Bond beam: ${v.bond_courses} ${noun(v.bond_courses, 'course')} × ${met ? `${formatNumber(v.length / FT_PER_M)} m` : `${formatNumber(v.length)} ft`} × ${met ? formatNumber(BBL[size] / CUFT_PER_M3 * 1000 * FT_PER_M, 1) + ' L/m' : BBL[size] + ' ft³/ft'} = ${V(beamFt3)}` : `Bond beam: no ${sizeText} figure in the Titan table`,
          `Concrete bags: ${V(fillFt3)} ÷ ${met ? formatNumber(YIELD[bagLb] / CUFT_PER_M3 * 1000, 1) + ' L' : YIELD[bagLb] + ' ft³'} per bag = ${formatNumber(fillFt3 / YIELD[bagLb], 1)}, rounded up to ${fillBags} (QUIKRETE 1101 yield)`,
          'Not counted: footing, rebar, lintels over openings and corner or half blocks.'
        ];
        return {base: equivalent, required: blocks, purchase: blocks, unit: noun(blocks, 'block'), head: `${int(blocks)} ${noun(blocks, 'block')}`,
          lines, steps, blocks, bags, net_area: net, fill_ft3: fillFt3, fill_bags: fillBags};
      }

      // REVENUE_EXECUTION.md: N3 local arithmetic; no requests or purchases.
      case 'brick-wall': {
        // E1: brick type list = BIA Technical Note 10 Tables 1-2 specified sizes for 3/8 in joints; wythes (one or two layers);
        // whole-number display; optional brick and mortar prices. Mortar stays the visitor's label yield (QUIKRETE 1102 default 37).
        n3Validate(Object.fromEntries(Object.entries(input).filter(([, x]) => !x.opt)));
        if (v.openings > v.length * v.height) throw Error('Openings must not exceed gross wall area.');
        n3Integer(v.bricks_per_bag, 'bricks per mortar bag');
        const wythes = v.wythes || 1;
        if (![1, 2].includes(wythes)) throw Error('Choose a one- or two-wythe wall.');
        const net = v.length * v.height - v.openings;
        const cellIn = (v.brick_length + v.joint) * (v.brick_height + v.joint), cell = cellIn / 144;
        base = net / cell * wythes;
        required = ceil(base * waste);
        packs = required;
        const bags = ceil(required / v.bricks_per_bag);
        n3Safe(bags);
        const met = system === 'metric';
        const A = a => met ? metricArea(a) : `${formatNumber(a)} ft²`, inch = n => met ? `${formatNumber(n * 2.54)} cm` : `${frac16(n)} in`;
        const lines = [
          `${bags} ${noun(bags, 'bag')} of mortar at ${formatNumber(v.bricks_per_bag)} bricks per bag`,
          costLine([['bricks', required, v.brick_price], ['bags of mortar', bags, v.mortar_price]]),
          `Includes ${formatNumber(v.waste)}% extra; the wall itself takes ${int(ceil(base))} ${noun(ceil(base), 'brick')}`
        ];
        steps = [
          `Wall: ${met ? `${formatNumber(v.length / FT_PER_M)} m × ${formatNumber(v.height / FT_PER_M)} m` : `${formatNumber(v.length)} ft × ${formatNumber(v.height)} ft`} − ${A(v.openings)} of openings = ${A(net)}`,
          `One brick with its joint: (${inch(v.brick_length)} + ${inch(v.joint)}) × (${inch(v.brick_height)} + ${inch(v.joint)}) = ${met ? formatNumber(cellIn * 6.4516) + ' cm²' : formatNumber(cellIn) + ' in²'}`,
          `Bricks: ${A(net)} ÷ ${met ? formatNumber(cellIn * 6.4516) + ' cm²' : formatNumber(cellIn) + ' in²'} = ${formatNumber(net / cell)} per wythe × ${wythes} ${noun(wythes, 'wythe')}; with ${formatNumber(v.waste)}% extra, ${formatNumber(base)} × ${formatNumber(waste, 4)} = ${formatNumber(base * waste)}, rounded up to ${int(required)}`,
          `Mortar: ${int(required)} ÷ ${formatNumber(v.bricks_per_bag)} per bag = ${formatNumber(required / v.bricks_per_bag, 1)}, rounded up to ${bags}. The 37 default is a QUIKRETE Mortar Mix No. 1102 figure for standard brick; enter your bag's yield.`
        ];
        return {base, required, purchase: required, unit: noun(required, 'brick'), head: `${int(required)} ${noun(required, 'brick')}`, lines, steps, bags};
      }
      case 'sod-roll': {
        // E1: up to 10 zones (zones select), roll vs pallet prices -> the cheaper option.
        n3Validate(Object.fromEntries(Object.entries(input).filter(([, x]) => !x.opt)));
        const nz = v.zones || 3;
        if (!Number.isSafeInteger(nz) || nz < 1 || nz > 10) throw Error('Choose 1 to 10 zones.');
        const zones = [[v.length, v.width], [v.length_2, v.width_2], [v.length_3, v.width_3]];
        for (let i = 4; i <= 10; i++) zones.push([v['length_' + i] || 0, v['width_' + i] || 0]);
        zones.length = nz;
        if (zones.some(([l, w]) => (l === 0) !== (w === 0))) throw Error('Enter both dimensions for each zone, or set both to zero.');
        base = zones.reduce((sum, [l, w]) => sum + l * w, 0);
        if (base <= 0) throw Error('Enter at least one positive sod zone.');
        required = base * waste;
        packs = ceil(required / v.roll_area);
        const pallets = ceil(required / v.pallet_area);
        n3Safe(pallets);
        unit = packs === 1 ? 'roll' : 'rolls';
        const areaText = n => system === 'metric' ? metricArea(n) : `${formatNumber(n)} ft²`;
        const rollCost = priced(v.roll_price) ? packs * v.roll_price : null, palletCost = priced(v.pallet_price) ? pallets * v.pallet_price : null;
        lines = [
          `Or ${pallets} ${noun(pallets, 'pallet')} of ${areaText(v.pallet_area)}`,
          rollCost !== null ? `Rolls: ${packs} × ${usd(v.roll_price)} = ${usd(rollCost)}` : null,
          palletCost !== null ? `Pallets: ${pallets} × ${usd(v.pallet_price)} = ${usd(palletCost)}` : null,
          rollCost !== null && palletCost !== null ? `${rollCost <= palletCost ? 'Rolls' : 'Pallets'} cost ${usd(Math.abs(rollCost - palletCost))} less with these prices` : null,
          `Includes ${formatNumber(v.waste)}% extra for cuts`
        ];
        steps = [
          // E6: empty zones (0 ft²) are left out of the sum line instead of printing "+ 0 ft²"
          ((zs, k) => k === 1 ? `One zone: ${areaText(base)}` : `${['', '', 'Two', 'Three'][k] || k} non-overlapping zones: ${zs.join(' + ')} = ${areaText(base)}`)(zones.filter(([l, w]) => l * w > 0).map(([l, w]) => areaText(l * w)), Math.max(1, zones.filter(([l, w]) => l * w > 0).length)),
          `With ${formatNumber(v.waste)}% cutting allowance: ${areaText(base)} × ${formatNumber(waste, 4)} = ${areaText(required)}`,
          `Individual-roll option: ${areaText(required)} ÷ ${areaText(v.roll_area)} per roll = ${upTo(required / v.roll_area, packs)} ${noun(packs, 'roll')}; covers ${areaText(packs * v.roll_area)}`,
          `Full-pallet alternative: ${areaText(required)} ÷ ${areaText(v.pallet_area)} per pallet = ${Math.abs(required / v.pallet_area - pallets) <= 1e-9 ? pallets : `${formatNumber(required / v.pallet_area, 1)}, rounded up to ${pallets}`} ${noun(pallets, 'pallet')}; covers ${areaText(pallets * v.pallet_area)}. Choose one buying option; do not add rolls and pallets together.`
        ];
        break;
      }

      case 'topsoil-cubic-yard': {
        n3Validate(input);
        base = v.area * v.depth / 12;
        required = base * waste;
        packs = ceil(required / v.bag_volume);
        const bulkUnits = ceil(required / v.bulk_step);
        n3Safe(bulkUnits);
        const bulkVolume = bulkUnits * v.bulk_step;
        const bagCost = priced(v.bag_price) ? packs * v.bag_price : null;
        // Quotes remain per cubic yard in US mode, per cubic metre in metric mode.
        const quoteVolume = system === 'metric' ? bulkVolume / CUFT_PER_M3 : bulkVolume / 27;
        const bulkCost = priced(v.bulk_price) ? quoteVolume * v.bulk_price + (priced(v.delivery) ? v.delivery : 0) : null;
        if (![bulkVolume, bagCost ?? 0, bulkCost ?? 0].every(Number.isFinite)) throw Error('Result exceeds the supported range.');
        const money = usd;
        const volumeText = n => system === 'metric' ? metricVolume(n) : `${formatNumber(n / 27)} yd³ (${formatNumber(n)} ft³)`;
        const difference = bagCost !== null && bulkCost !== null ? Math.abs(bagCost - bulkCost) : null;
        unit = packs === 1 ? 'bag' : 'bags';
        // E1: head = cubic yards (the H1 asks for yd³); bags and the bulk load follow
        summary = null;
        lines = [`${packs} ${noun(packs, 'bag')} of ${system === 'metric' ? metricVolume(v.bag_volume) : `${formatNumber(v.bag_volume)} ft³`}, or ${volumeText(bulkVolume)} as a bulk load`];
        tsHead = system === 'metric' ? metricVolume(required) : `${headNumber(required / 27)} yd³`;
        steps = [
          `Soil or sand layer before allowance: ${system === 'metric' ? `${metricArea(v.area)} × ${formatNumber(v.depth * 2.54)} cm` : `${formatNumber(v.area)} ft² × ${formatNumber(v.depth)} in ÷ 12`} = ${volumeText(base)}`,
          `With ${formatNumber(v.waste)}% handling / settling allowance: ${system === 'metric' ? metricVolume(base) : `${formatNumber(base / 27)} yd³`} × ${formatNumber(waste, 4)} = ${volumeText(required)}`,
          `Bag option: ${system === 'metric' ? metricVolume(required) : `${formatNumber(required)} ft³`} ÷ ${system === 'metric' ? metricVolume(v.bag_volume) : `${formatNumber(v.bag_volume)} ft³`} per bag = ${upTo(required / v.bag_volume, packs)} ${noun(packs, 'bag')}${bagCost !== null ? `; material total ${money(bagCost)}` : ''}`,
          `Bulk option: ${volumeText(bulkVolume)}, rounded up in ${volumeText(v.bulk_step)} increments: ${system === 'metric' ? metricVolume(required) : `${formatNumber(required)} ft³`} ÷ ${system === 'metric' ? metricVolume(v.bulk_step) : `${formatNumber(v.bulk_step)} ft³`} = ${upTo(required / v.bulk_step, bulkUnits)}${bulkCost !== null ? `; material plus entered delivery ${money(bulkCost)}` : ''}`,
          difference === null ? null : difference <= 1e-9 ? 'Both entered options have the same estimated cost.' : `${bagCost < bulkCost ? 'Bagged material' : 'Bulk material'} is ${money(difference)} lower with these quotes. Excludes tax, bag transport, labor and equipment. Use matching materials for a fair comparison.`
        ];
        break;
      }

/* N4 switch cases: insert immediately before calculate()'s default case. */
      case 'board-foot': {
        // E1: head = board feet (the H1 asks for board feet); up to 6 sizes on one list; linear feet; price per BF.
        n4Validate(input, v, ['thickness', 'width', 'length', 'quantity', 'price'], ['quantity']);
        const n = v.rows || 1;
        if (!Number.isSafeInteger(n) || n < 1 || n > 6) throw Error('Choose 1 to 6 board sizes.');
        const rows = [[v.thickness, v.width, v.length, v.quantity]];
        for (let i = 2; i <= n; i++) {
          const r = [v['thickness_' + i], v['width_' + i], v['length_' + i], v['quantity_' + i]];
          if (r.every(x => !x)) continue;  // a size row not filled in yet is skipped
          if (!r.every(x => x > 0)) throw Error(`Enter all four values for size ${i}.`);
          if (!Number.isSafeInteger(r[3])) throw Error(`Enter a whole number of boards for size ${i}.`);
          rows.push(r);
        }
        const met = system === 'metric';
        const per = rows.map(([t, w, l]) => t * w * l * 12 / 144);
        const total = rows.reduce((s2, r, i) => s2 + per[i] * r[3], 0), boards = rows.reduce((s2, r) => s2 + r[3], 0);
        const lf = rows.reduce((s2, r) => s2 + r[2] * r[3], 0), cost = total * v.price;
        const inch = x => met ? `${formatNumber(x * 2.54)} cm` : `${formatNumber(x)} in`, L = x => met ? `${formatNumber(x / FT_PER_M)} m` : `${formatNumber(x)} ft`;
        const r = n4Result(per[0], total, v.quantity, 'board', [
          ...rows.map(([t, w, l, q], i) => `${rows.length > 1 ? `Size ${i + 1}: ` : ''}${inch(t)} × ${inch(w)} × ${L(l)} = ${formatNumber(t)} × ${formatNumber(w)} × ${formatNumber(l * 12)} ÷ 144 = ${formatNumber(per[i])} BF each; × ${q} = ${formatNumber(per[i] * q)} BF`),
          `Total: ${headNumber(total)} board feet${met ? ` (about ${formatNumber(total * 0.002359737216, 2)} m³)` : ''}`,
          `At USD ${formatNumber(v.price)} per BF: ${usd(cost)} total`,
          'Dimensions are used exactly as entered. Match nominal or actual dimensions to your supplier billing basis.'
        ], {total_cost: cost});
        r.head = `${headNumber(total)} board feet`;
        r.lines = [`${boards} ${noun(boards, 'board')}, ${L(lf)} of lumber in all`, `Cost at ${usd(v.price)} per board foot: ${usd(cost)}`];
        return r;
      }
      case 'wall-stud-framing': {
        n4Validate(input, v, ['length', 'spacing', 'corners', 'openings', 'top_plates'], ['corners', 'openings', 'top_plates']);
        if (![16, 24].some(s2 => Math.abs(v.spacing - s2) <= 1e-10)) throw Error('Choose 16 or 24 inch on-center spacing (40.64 or 60.96 cm).');
        if (![1, 2].includes(v.top_plates)) throw Error('Choose one or two top plate runs.');
        const layout = ceil(v.length * 12 / v.spacing) + 1;
        const total = layout + 2 * v.corners + 4 * v.openings;
        const top = v.length * v.top_plates, bottom = v.length, plates = top + bottom;
        const met = system === 'metric';
        const lengthText = n => met ? `${formatNumber(n / FT_PER_M)} m` : `${formatNumber(n)} ft`;
        // E1: plate boards from the stock length, header pieces from the opening width, sheathing sheets, optional prices.
        const stock = v.plate_stock || 12, perRun = ceil(v.length / stock), plateBoards = perRun * (v.top_plates + 1);
        const header = v.opening_width + 3, sheets = v.wall_height > 0 ? ceil(v.length * v.wall_height / 32) : 0;
        const inch = x => met ? `${formatNumber(x * 2.54)} cm` : `${formatNumber(x)} in`;
        const r = n4Result(layout, total, total, 'stud', [
          `Layout: ${met ? `${lengthText(v.length)} ÷ ${inch(v.spacing)}` : `${lengthText(v.length)} × 12 ÷ ${inch(v.spacing)}`} = ${upTo(v.length * 12 / v.spacing, layout - 1)} ${noun(layout - 1, 'space')} + 1 = ${layout} ${noun(layout, 'stud')} including both ends`,
          `Three-stud corner additions: ${v.corners} ${noun(v.corners, 'corner')} × 2 = ${2 * v.corners}; opening additions (two king + two jack): ${v.openings} ${noun(v.openings, 'opening')} × 4 = ${4 * v.openings}`,
          'Conservative order: no layout studs removed for openings. Sills, cripples and blocking are separate.',
          `Top plates: ${lengthText(v.length)} × ${v.top_plates} = ${lengthText(top)}; bottom plate: ${lengthText(bottom)}; total plates: ${lengthText(top)} + ${lengthText(bottom)} = ${lengthText(plates)} before joints and cuts`,
          `Plate boards: ${lengthText(v.length)} ÷ ${lengthText(stock)} stock = ${formatNumber(v.length / stock)}, rounded up to ${perRun} per run × ${v.top_plates + 1} runs = ${plateBoards}`,
          v.openings ? `Header: ${inch(v.opening_width)} rough opening + ${inch(3)} for the two jack studs = ${inch(header)} per piece; 2 pieces per opening` : 'Header: no openings entered',
          sheets ? `Sheathing: ${lengthText(v.length)} × ${lengthText(v.wall_height)} = ${met ? metricArea(v.length * v.wall_height) : formatNumber(v.length * v.wall_height) + ' ft²'} ÷ ${met ? '2.97 m²' : '32 ft²'} per 4 × 8 sheet, rounded up to ${sheets}` : 'Sheathing: enter the wall height to count sheets'
        ], {top_plate_length: top, bottom_plate_length: bottom, total_plate_length: plates});
        r.lines = [
          `${plateBoards} plate ${noun(plateBoards, 'board')} of ${lengthText(stock)}`,
          v.openings ? `Headers: ${2 * v.openings} ${noun(2 * v.openings, 'piece')} of ${inch(header)}` : null,
          sheets ? `Sheathing: ${sheets} ${noun(sheets, 'sheet')} of 4 × 8 ft` : null,
          costLine([['studs', total, v.stud_price], ['plate boards', plateBoards, v.plate_price], ['sheets', sheets, v.sheet_price]])
        ];
        return r;
      }
      case 'rebar-grid': {
        n4Validate(input, v, ['length', 'width', 'spacing', 'cover', 'bar_diameter', 'lap']);
        const inset = v.cover + v.bar_diameter / 2;
        const acrossLength = v.length * 12 - 2 * inset, acrossWidth = v.width * 12 - 2 * inset;
        const cutLength = v.length * 12 - 2 * v.cover, cutWidth = v.width * 12 - 2 * v.cover;
        if (acrossLength <= 0 || acrossWidth <= 0) throw Error('Cover and bar radius must leave positive centerline grid spans.');
        if (v.lap >= 240) throw Error('Lap must be shorter than the 20-foot (609.6 cm) stock bar.');
        // End bar centers lie cover + radius from slab sides. Cut ends are cover from slab edges.
        const lengthRuns = ceil(acrossWidth / v.spacing) + 1, widthRuns = ceil(acrossLength / v.spacing) + 1;
        const pieces = run => run <= 240 ? 1 : 1 + ceil((run - 240) / (240 - v.lap));
        const lengthPieces = pieces(cutLength), widthPieces = pieces(cutWidth);
        const runs = lengthRuns + widthRuns;
        const net = (lengthRuns * cutLength + widthRuns * cutWidth) / 12;
        const laps = lengthRuns * (lengthPieces - 1) + widthRuns * (widthPieces - 1);
        const total = net + laps * v.lap / 12;
        const stock = lengthRuns * lengthPieces + widthRuns * widthPieces;
        const measure = n => system === 'metric' ? `${formatNumber(n / FT_PER_M)} m` : `${formatNumber(n)} ft`;
        // e3final D8: the run and stock-bar counts written out with the visitor's numbers
        const I = n => system === 'metric' ? `${formatNumber(n * 2.54)} cm` : `${formatNumber(n)} in`;
        const runStep = (label, side, across, spaces, count, slab, cut) => `${label}: ${I(side * 12)} − 2 × (${I(v.cover)} cover + ${I(v.bar_diameter / 2)} half bar) = ${I(across)}; ÷ ${I(v.spacing)} = ${upTo(across / v.spacing, spaces)} ${noun(spaces, 'space')} + 1 = ${count} runs, each ${I(slab * 12)} − 2 × ${I(v.cover)} = ${I(cut)}`;
        const stockStep = (label, cut, per, count) => `${label}: ${cut <= 240 ? `${I(cut)} fits one ${I(240)} stock bar` : `1 + (${I(cut)} − ${I(240)}) ÷ (${I(240)} − ${I(v.lap)} lap) = ${upTo(1 + (cut - 240) / (240 - v.lap), per)} bars`}; × ${count} runs = ${per * count}`;
        return n4Result(net, total, stock, system === 'metric' ? '× 6.096 m stock bar' : '× 20 ft stock bar', [
          runStep('Bars along the length', v.width, acrossWidth, lengthRuns - 1, lengthRuns, v.length, cutLength),
          runStep('Bars across the width', v.length, acrossLength, widthRuns - 1, widthRuns, v.width, cutWidth),
          stockStep('Stock per length run', cutLength, lengthPieces, lengthRuns),
          stockStep('Stock per width run', cutWidth, widthPieces, widthRuns),
          `${lengthRuns} runs at ${measure(cutLength / 12)} + ${widthRuns} runs at ${measure(cutWidth / 12)}; ${runs} total runs`,
          `Net steel: (${lengthRuns} × ${I(cutLength)} + ${widthRuns} × ${I(cutWidth)}) ÷ ${system === 'metric' ? 100 : 12} = ${measure(net)}; ${laps} ${noun(laps, 'lap')} × ${I(v.lap)} add ${measure(laps * v.lap / 12)}; total cut steel: ${measure(total)}`,
          `${stock} stock ${noun(stock, 'bar')}; ${measure(stock * 20)} purchased. Each run gets separate stock; offcuts are not reused.`,
          'Single layer. Clear cover is to the outer bar surface; spacing is maximum center-to-center. Lap and cover must come from the project design.'
        ], {length_runs: lengthRuns, width_runs: widthRuns, runs, laps, stock_length: stock * 20});
      }
      case 'post-hole-concrete': {
        n4Validate(input, v, ['diameter', 'depth', 'post_width', 'post_depth', 'embedment', 'holes', 'bag_weight', 'waste'], ['holes', 'bag_weight']);
        const yields = {40: 0.30, 50: 0.375, 60: 0.45, 80: 0.60};
        if (!Object.hasOwn(yields, v.bag_weight)) throw Error('Choose a 40, 50, 60, or 80 lb QUIKRETE 1101 bag (fixed US package weight).');
        if (v.embedment > v.depth + 4 * Number.EPSILON * v.depth) throw Error('Post embedment cannot exceed concrete-filled hole depth.');
        if (Math.hypot(v.post_width, v.post_depth) >= v.diameter) throw Error('The rectangular post diagonal must be smaller than the round hole diameter.');
        const each = (Math.PI * (v.diameter / 2) ** 2 * v.depth - v.post_width * v.post_depth * v.embedment) / 1728;
        const volume = each * v.holes, adjusted = volume * waste;
        const bagCounts = Object.fromEntries(Object.entries(yields).map(([weight, yield_]) => [weight, ceil(adjusted / yield_)]));
        const bags = bagCounts[v.bag_weight];
        return n4Result(volume, adjusted, bags, 'bag', [
          system === 'metric'
            ? `Net per hole (cylinder minus embedded post): π × (${formatNumber(v.diameter * 2.54)} cm ÷ 2)² × ${formatNumber(v.depth * 2.54)} cm − ${formatNumber(v.post_width * 2.54)} cm × ${formatNumber(v.post_depth * 2.54)} cm × ${formatNumber(v.embedment * 2.54)} cm = ${metricVolume(each)}`
            : `Net per hole (cylinder minus embedded post): (π × (${formatNumber(v.diameter)} in ÷ 2)² × ${formatNumber(v.depth)} in − ${formatNumber(v.post_width)} in × ${formatNumber(v.post_depth)} in × ${formatNumber(v.embedment)} in) ÷ 1728 = ${vol2(each)} ft³`,
          `${v.holes} ${noun(v.holes, 'hole')}, with ${formatNumber(v.waste)}% allowance: ${v.holes} × ${system === 'metric' ? metricVolume(each) : `${vol2(each)} ft³`} × ${formatNumber(waste, 4)} = ${system === 'metric' ? metricVolume(adjusted) : `${formatNumber(adjusted)} ft³`}`,
          ...Object.entries(yields).map(([weight, yield_]) => system === 'metric'
            ? `${({40: '18.1', 50: '22.6', 60: '27.2', 80: '36.2'})[weight]} kg package (approx. ${formatNumber(yield_ / CUFT_PER_M3, 5)} m³): ${bagCounts[weight]} ${noun(bagCounts[weight], 'bag')} (${metricVolume(adjusted)} ÷ ${formatNumber(yield_ / CUFT_PER_M3, 5)} m³ = ${divUp(adjusted / yield_, bagCounts[weight])})`
            : `${weight} lb package (${yield_ === 0.375 ? '3/8' : formatNumber(yield_)} ft³ yield): ${bagCounts[weight]} ${noun(bagCounts[weight], 'bag')} (${formatNumber(adjusted)} ft³ ÷ ${yield_ === 0.375 ? '3/8' : formatNumber(yield_)} ft³ ${eqShown(adjusted, yield_)} ${divUp(adjusted / yield_, bagCounts[weight])})`),
          'QUIKRETE Concrete Mix No. 1101 approximate published yields. Verify the exact product label; other mixes may differ.'
        ], {per_hole: each, bags_40: bagCounts[40], bags_50: bagCounts[50], bags_60: bagCounts[60], bags_80: bagCounts[80]});
      }

      default: throw Error('Unknown calculator.');
    }
    if (!Number.isSafeInteger(packs) && id !== 'gravel') throw Error('Result exceeds the supported range.');
    if (packs === 1) unit = ({bags: 'bag', packs: 'pack', cans: 'can', cartons: 'carton', bundles: 'bundle', pallets: 'pallet', 'metric tonnes': 'metric tonne', 'US short tons': 'US short ton'})[unit] || unit;
    const head = id === 'insulation' ? `${required} ${noun(required, 'batt')}` : id === 'topsoil-cubic-yard' ? tsHead : undefined;
    return summary ? { base, required, purchase: packs, unit, steps, summary, lines, head } : { base, required, purchase: packs, unit, steps, lines, head };
  }
  if (typeof module !== 'undefined') module.exports = { calculate };
  if (typeof document !== 'undefined') {
    const dataNode = document.getElementById('tool-data');
    if (!dataNode) return;
    const data = JSON.parse(dataNode.textContent);
    const form = document.getElementById('calculator');
    const output = document.getElementById('result');
    const system = document.getElementById('system');
/* Insert after const system = document.getElementById('system'); before previousSystem. */
    if (data.id === 'tile-count') {
      const oldLayout = form.elements.namedItem('layout');
      const layout = document.createElement('select');
      layout.id = 'layout'; layout.name = 'layout'; layout.required = true;
      for (const [value, label] of [['0', 'Straight layout'], ['1', 'Diagonal layout']]) {
        const option = document.createElement('option'); option.value = value; option.textContent = label;
        layout.appendChild(option);
      }
      layout.value = oldLayout.value;
      oldLayout.replaceWith(layout);
    }

    // REVENUE_EXECUTION.md: N3 optional product selectors; no external calls.
    // Insert after the system element is resolved, before previousSystem/render.
    if (['brick-wall', 'sod-roll', 'topsoil-cubic-yard'].includes(data.id)) {
      const select = document.createElement('select');
      select.id = 'n3-product';
      const label = document.createElement('label');
      label.htmlFor = select.id;
      const presets = data.id === 'brick-wall' ? [
        // BIA Technical Note 10, Tables 1 and 2: specified length x height for 3/8 in joints
        ['Modular: 7 5/8 × 2 1/4 in', {brick_length: 7.625, brick_height: 2.25}],
        ['Engineer modular: 7 5/8 × 2 13/16 in', {brick_length: 7.625, brick_height: 2.8125}],
        ['Closure modular: 7 5/8 × 3 5/8 in', {brick_length: 7.625, brick_height: 3.625}],
        ['Roman: 11 5/8 × 1 5/8 in', {brick_length: 11.625, brick_height: 1.625}],
        ['Norman: 11 5/8 × 2 1/4 in', {brick_length: 11.625, brick_height: 2.25}],
        ['Utility: 11 5/8 × 3 5/8 in', {brick_length: 11.625, brick_height: 3.625}],
        ['Queen: 7 5/8 × 2 3/4 in', {brick_length: 7.625, brick_height: 2.75}],
        ['King: 9 5/8 × 2 5/8 in', {brick_length: 9.625, brick_height: 2.625}],
        ['Standard: 8 × 2 1/4 in', {brick_length: 8, brick_height: 2.25}],
        ['Custom / keep entered dimensions', null]
      ] : data.id === 'sod-roll' ? [
        ['Super-Sod, 500 ft² pallet', {roll_area: 10, pallet_area: 500}],
        ['Long Island Sod, 600 ft² pallet', {roll_area: 10, pallet_area: 600}],
        ['Custom / keep supplier coverage', null]
      ] : [
        ['Screened topsoil / garden soil', null], ['Sand layer', null], ['Compost amendment layer', null]
      ];
      label.textContent = data.id === 'brick-wall' ? 'Brick type (BIA sizes for 3/8 in joints)' : data.id === 'sod-roll' ? 'Supplier example, 10 ft² rolls (check local stock)' : 'Material being estimated';
      presets.forEach(([text], index) => {
        const option = document.createElement('option');
        option.value = String(index); option.textContent = text; select.appendChild(option);
      });
      const anchor = form.querySelector('button');
      form.insertBefore(label, anchor); form.insertBefore(select, anchor);
      if (data.id === 'topsoil-cubic-yard') {
        const priceLabel = document.createElement('p');
        priceLabel.id = 'n3-bulk-price-unit'; priceLabel.className = 'note';
        const updateQuoteLabel = () => { priceLabel.textContent = system.value === 'metric' ? 'Bulk quote: US dollars per m³. Unit changes convert the quote to keep the same price per physical volume.' : 'Bulk quote: US dollars per yd³. Enter a current quote.'; };
        form.insertBefore(priceLabel, anchor);
        // Run before the shared conversion/render listener.
        system.addEventListener('change', () => {
          const field = form.elements.namedItem('bulk_price');
          if (field.value !== '') field.value = Number((Number(field.value) * (system.value === 'metric' ? CUFT_PER_M3 / 27 : 27 / CUFT_PER_M3)).toPrecision(15));
          updateQuoteLabel();
        });
        updateQuoteLabel();
      }
      select.addEventListener('change', () => {
        const preset = presets[Number(select.value)][1];
        if (!preset) return;
        for (const [key, value] of Object.entries(preset)) {
          const spec = data.fields.find(f => f.key === key);
          const factor = system.value === 'metric' ? (SWITCH_FACTORS[spec.kind] || 1) : 1;
          form.elements.namedItem(key).value = Number((value / factor).toPrecision(15));
        }
      });
      // Keep a hand-edited size from being mislabeled as a named preset.
      form.addEventListener('input', event => {
        const keys = data.id === 'brick-wall' ? ['brick_length', 'brick_height'] : ['roll_area', 'pallet_area'];
        if (keys.includes(event.target.name)) select.value = String(presets.length - 1);
      });
    }

    // E1: fields that only apply to one shape / mode / row count are hidden, not removed (share links restore by position).
    const ROOMS = Array.from({length: 9}, (_, i) => ['length_' + (i + 2), 'width_' + (i + 2)]);
    const SOD = Array.from({length: 7}, (_, i) => ['length_' + (i + 4), 'width_' + (i + 4)]);
    const BF = Array.from({length: 5}, (_, i) => ['thickness_', 'width_', 'length_', 'quantity_'].map(k => k + (i + 2)));
    const MODES = {
      'paint': {field: 'mode', show: m => m === 1 ? ['room_length', 'room_width', 'ceiling'] : ['length'], all: ['length', 'room_length', 'room_width', 'ceiling']},
      'sod-roll': {field: 'zones', show: m => [...(m >= 2 ? ['length_2', 'width_2'] : []), ...(m >= 3 ? ['length_3', 'width_3'] : []), ...SOD.slice(0, Math.max(0, m - 3)).flat()],
        all: ['length_2', 'width_2', 'length_3', 'width_3', ...SOD.flat()]},
      'board-foot': {field: 'rows', show: m => BF.slice(0, Math.max(0, m - 1)).flat(), all: BF.flat()},
      'concrete': {field: 'shape', show: m => m === 1 ? ['diameter'] : ['length', 'width'], all: ['length', 'width', 'diameter']},
      'drywall': {field: 'mode', show: m => m === 1 ? ['room_length', 'room_width', 'ceiling'] : ['length'], all: ['length', 'room_length', 'room_width', 'ceiling']},
      'flooring': {field: 'rooms', show: m => ROOMS.slice(0, Math.max(0, m - 1)).flat(), all: ROOMS.flat()},
      'paver': {field: 'shape', show: m => ({0: ['length', 'width'], 1: ['diameter'], 2: ['length', 'width', 'length_2', 'width_2']})[m] || [],
        all: ['length', 'width', 'diameter', 'length_2', 'width_2']}
    }[data.id];
    function applyMode() {
      if (!MODES) return;
      const on = new Set(MODES.show(Number(form.elements.namedItem(MODES.field).value)));
      for (const key of MODES.all) {
        const el = form.elements.namedItem(key); if (!el) continue;
        const hide = !on.has(key), lab = form.querySelector('label[for="' + key + '"]'), ui = el.nextElementSibling;
        // inline display beats stylesheet display rules that would override the hidden attribute
        for (const node of [el, lab, ui && ui.classList.contains('tc-u') ? ui : null]) if (node) { node.hidden = hide; node.style.display = hide ? 'none' : ''; }
      }
    }
    if (MODES) { form.elements.namedItem(MODES.field).addEventListener('change', applyMode); new MutationObserver(applyMode).observe(form, {childList: true}); applyMode(); }
    // E1: a select field that fills other fields (value = index into the list); 'keep' leaves them as typed.
    const FILL = {
      'drywall': {field: 'sheet_size', sets: [null, {sheet_width: 4, sheet_height: 8}, {sheet_width: 4, sheet_height: 9}, {sheet_width: 4, sheet_height: 10},
        {sheet_width: 4, sheet_height: 12}, {sheet_width: 4.5, sheet_height: 12}]}
    }[data.id];
    if (FILL) {
      const sel = form.elements.namedItem(FILL.field);
      sel.addEventListener('change', () => {
        const preset = FILL.sets[Number(sel.value)]; if (!preset) return;
        for (const [key, value] of Object.entries(preset)) {
          const spec = data.fields.find(f => f.key === key);
          const factor = system.value === 'metric' ? (SWITCH_FACTORS[spec.kind] || 1) : 1;
          form.elements.namedItem(key).value = Number((value / factor).toPrecision(15));
        }
      });
      // a hand edit that leaves the sizes off the chosen preset switches the list to Custom (restore() fires input too)
      form.addEventListener('input', event => {
        const preset = FILL.sets[Number(sel.value)];
        if (!preset || !Object.keys(preset).includes(event.target.name)) return;
        const f = system.value === 'metric' ? k => SWITCH_FACTORS[data.fields.find(x => x.key === k).kind] || 1 : () => 1;
        if (Object.entries(preset).some(([k, x]) => Math.abs(Number(form.elements.namedItem(k).value) * f(k) - x) > 1e-9)) sel.value = '0';
      });
    }
    let previousSystem = system.value;
    function render() {
      const input = Object.fromEntries(data.fields.map(f => [f.key, { value: form.elements.namedItem(f.key).value, kind: f.kind, zero: !!f.zero, opt: !!f.opt }]));
      try {
        const r = calculate(data.id, input, system.value);
        // E1: head = the quantity the visitor asked for; tc-summary lines = purchase units, cost, allowance; then the steps
        const head = r.head || (headNumber(r.purchase) + ' ' + r.unit);
        const lines = (r.summary ? [r.summary] : []).concat((r.lines || []).filter(Boolean));
        output.innerHTML = '<h2>Purchase estimate</h2><p><strong>' + head + '</strong></p>' + lines.map(l => '<p class="tc-summary">' + prose(l) + '</p>').join('') + '<ol>' + r.steps.filter(Boolean).map(s => '<li>' + s + '</li>').join('') + '</ol>';
        output.hidden = false;
      } catch (error) { output.textContent = error.message; output.hidden = false; }
    }
    form.addEventListener('input', render);
    form.addEventListener('change', render);
    system.addEventListener('change', () => {
      for (const f of data.fields) {
        const field = form.elements.namedItem(f.key);
        const factor = SWITCH_FACTORS[f.kind];
        if (field && factor && field.value !== '') {
          const converted = previousSystem === 'us'
            ? Number(field.value) / factor
            : Number(field.value) * factor;
          field.value = Number(converted.toPrecision(15));
        }
        const label = document.getElementById('unit-' + f.key);
        if (label) label.textContent = ({ft: system.value === 'us' ? 'ft' : 'm', in: system.value === 'us' ? 'in' : 'cm', sqft: system.value === 'us' ? 'ft²' : 'm²', cuft: system.value === 'us' ? 'ft³' : 'm³', density: system.value === 'us' ? 'US ton/yd³' : 't/m³', ton: system.value === 'us' ? 'US ton' : 't'})[f.kind] || '';
      }
      previousSystem = system.value;
      render();
    });
    render();
  }
})(typeof window !== 'undefined' ? window : globalThis);
