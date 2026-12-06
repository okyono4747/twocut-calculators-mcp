/* REVENUE_EXECUTION.md: arithmetic runs locally; product data is entered by the visitor.
 * Engine C (E2, 2026-11-25): one source widgets/_shared/engine_c.js, copied to widgets/<slug>/calc.js by sync_engine_c.py for
 * carpet-roll-yardage, caulk-cartridges, grout, metal-roof-panel-count, self-leveling-underlayment-bags, thinset-mortar-bags.
 * Result card: head = what the visitor asked for, then purchase lines, cost, allowance, then the steps. */
(function (root) {
  'use strict';
  const F = 0.3048, IN = 0.0254, OZ = 29.5735295625, GAL = 3.785411784, IN3 = 16.387064, YD2 = 0.83612736;
  const nearlyCeil = x => Math.ceil(x - 1e-12 * Math.max(1, Math.abs(x)));
  // display: at most 2 decimals (counts stay whole); tiny non-zero values read "under 0.01"
  // half-up on the decimal reading (6.875 -> 6.88 even when the float is 6.8749999...)
  // E6 rule: worked steps keep 2 decimals (they must recompute from the numbers shown); the summary lines under the head
  // read at most 1 decimal from 10 up. Lines with arithmetic (=), money, inch/mm/cm sizes and order lengths are left as they are.
  const prose = s => /[=≈]/.test(s) ? s : String(s).replace(/(^|[^\d.,$])(\d{1,3}(?:,\d{3})+|\d{2,})\.(\d{2,})(?![\d.])(?!\s?(?:in(?![²³])\b|″|"|mm\b|cm\b|(?:yd|m) of\b))/g,
    (m, pre, i, f) => { if (f.length === 2 && f[1] === '5') return m;  // x.x5 shown: the true value may sit either side, keep it
      const r = Math.round(Number(i.replace(/,/g, '') + '.' + f) * 10 * (1 + 1e-12)) / 10;
      return pre + (i.includes(',') ? r.toLocaleString('en-US', {maximumFractionDigits: 1}) : String(r)); });
  const fmt = (n, d = 2) => (n !== 0 && Math.abs(n) < 0.5 * 10 ** -d) ? 'under ' + (10 ** -d)
    : (Math.sign(n) * Math.round(Math.abs(n) * 10 ** d * (1 + 1e-12)) / 10 ** d).toLocaleString('en-US', {maximumFractionDigits: d});
  const usd = n => '$' + n.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  // inches the way a tape reads them (1/16 steps) when the value sits on one, else 2 decimals
  function inch(x) {
    const s = Math.round(x * 16);
    if (Math.abs(x * 16 - s) > 1e-9) return fmt(x);
    let w = Math.floor(s / 16), r = s % 16, d = 16;
    if (!r) return String(w);
    while (r % 2 === 0) { r /= 2; d /= 2; }
    return (w ? w + ' ' : '') + r + '/' + d;
  }
  const noun = (n, one, many) => n === 1 ? one : many;
  // presets with the source each number was read from (opened 2026-11-25)
  const TROWELS = {
    vb_14: {name: '1/4 × 1/4 × 1/4 in square notch', lo: 90, hi: 100, src: 'CUSTOM VersaBond chart', bag: 'per 50 lb bag'},
    vb_38: {name: '1/4 × 3/8 × 1/4 in square notch', lo: 60, hi: 67, src: 'CUSTOM VersaBond chart', bag: 'per 50 lb bag'},
    vb_12: {name: '1/2 × 1/2 × 1/2 in square notch', lo: 42, hi: 47, src: 'CUSTOM VersaBond chart', bag: 'per 50 lb bag'},
    m_316: {name: '3/16 × 1/4 in notch', lo: 150, hi: 175, src: 'MAPEI chart sold at Lowe’s', bag: 'per 44 or 50 lb bag'},
    m_14: {name: '1/4 × 1/4 × 1/4 in square notch', lo: 75, hi: 90, src: 'MAPEI chart sold at Lowe’s', bag: 'per 44 or 50 lb bag'},
    m_38: {name: '1/4 × 3/8 × 1/4 in square notch', lo: 55, hi: 65, src: 'MAPEI chart sold at Lowe’s', bag: 'per 44 or 50 lb bag'},
    m_12: {name: '1/2 × 1/2 × 1/2 in square notch', lo: 38, hi: 45, src: 'MAPEI chart sold at Lowe’s', bag: 'per 44 or 50 lb bag'},
    m_34: {name: '1/2 × 3/4 × 1/2 in square notch', lo: 25, hi: 30, src: 'MAPEI chart sold at Lowe’s', bag: 'per 44 or 50 lb bag'}
  };
  // DAP Alex Plus technical bulletin: 10.1 fl oz (300 mL) cartridge, 5.5 fl oz (162 mL) squeeze tube
  const TUBES = {c101: {floz: 10.1, name: '10.1 fl oz cartridge'}, t55: {floz: 5.5, name: '5.5 fl oz squeeze tube'}};
  const FILLS = {
    'thinset-mortar-bags': {field: 'trowel', target: 'bag_coverage', kind: 'area', value: k => TROWELS[k] && TROWELS[k].lo},
    'caulk-cartridges': {field: 'tube', target: 'usable_cartridge', kind: 'floz', value: k => TUBES[k] && TUBES[k].floz}
  };
  // fields shown only in one mode (hidden, not removed: share links restore by position)
  const MODES = {
    'metal-roof-panel-count': {field: 'mode', show: m => m === 'gable' ? ['building_length', 'building_width', 'overhang', 'pitch'] : ['eave_width_1', 'slope_length_1', 'eave_width_2', 'slope_length_2', 'eave_width_3', 'slope_length_3'],
      all: ['building_length', 'building_width', 'overhang', 'pitch', 'eave_width_1', 'slope_length_1', 'eave_width_2', 'slope_length_2', 'eave_width_3', 'slope_length_3']},
    'grout': {field: 'method', show: m => m === 'label' ? ['label_coverage'] : ['tile_length', 'tile_width', 'tile_thickness', 'joint_width', 'package_volume'],
      all: ['tile_length', 'tile_width', 'tile_thickness', 'joint_width', 'package_volume', 'label_coverage']}
  };
  const FACTOR = {area: F * F, feet: F, inches: IN * 1000, floz: OZ, gal: GAL};

  function number(v, label, zero) {
    if (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) || (zero ? Number(v) < 0 : Number(v) <= 0) || Math.abs(Number(v)) > 1e7)
      throw Error('Enter a valid ' + label + (zero ? ' (zero or more).' : ' (greater than zero).'));
    return Number(v);
  }
  function calculate(id, raw, system) {
    const metric = system === 'metric';
    const get = (key, label, zero = false) => number(raw[key], label || key.replaceAll('_', ' '), zero);
    // optional field (price, piece length): blank = null, the line is left out
    const opt = (key, label) => (raw[key] === undefined || String(raw[key]).trim() === '') ? null : get(key, label, true);
    const waste = get('waste', 'waste percentage', true) / 100;
    if (waste > 1) throw Error('Enter a valid waste percentage (0–100).');
    const A = metric ? 'm²' : 'ft²', L = metric ? 'm' : 'ft', ar = v => v / (metric ? 1 : F * F), ln = v => v / (metric ? 1 : F);
    const area = v => v * (metric ? 1 : F * F), len = v => v * (metric ? 1 : F), thin = v => v * (metric ? .001 : IN);
    const small = v => metric ? fmt(v * 1000) + ' mm' : inch(v / IN) + ' in';
    const pct = w => fmt(w * 100) + '%';
    let head, lines = [], steps = [];
    const cost = parts => {
      const used = parts.filter(([, q, p]) => p !== null && q > 0);
      if (!used.length) return null;
      return `Estimated cost: ${usd(used.reduce((s, [, q, p]) => s + q * p, 0))} (${used.map(([n, q, p]) => `${n(q)} × ${usd(p)}`).join(' + ')})`;
    };

    if (id === 'thinset-mortar-bags') {
      const tile = area(get('tile_area', 'tile area')), ded = area(get('deduction_area', 'deduction area', true));
      if (ded >= tile) throw Error('Enter a valid deduction area smaller than the tile area.');
      const cover = area(get('bag_coverage', 'label coverage per bag'));
      const side = thin(get('tile_side', 'longest tile side'));
      const back = opt('back_trowel', 'back-troweling extra');
      const price = opt('bag_price', 'price per bag');
      const net = tile - ded, need = net * (1 + waste) * (1 + (back || 0) / 100), rawBags = need / cover, qty = nearlyCeil(rawBags);
      head = `${qty} ${noun(qty, 'bag', 'bags')}`;
      lines.push(`Mortar to cover: ${fmt(ar(need))} ${A} (${fmt(ar(net))} ${A} of tile + ${pct(waste)} extra${back ? ` + ${fmt(back)}% for back-troweling` : ''}) at ${fmt(ar(cover))} ${A} per bag`);
      const t = TROWELS[raw.trowel];
      if (t && Math.abs(ar(cover) - (metric ? t.lo * F * F : t.lo)) < 1e-6)
        lines.push(`Trowel: ${t.name}; the ${t.src} lists ${t.lo} to ${t.hi} ft² ${t.bag}, and the calculator uses the low end`);
      else lines.push(`Coverage: ${fmt(ar(cover))} ${A} per bag, typed from the bag label for your trowel`);
      const sideIn = side / IN;
      lines.push(sideIn <= 4 + 1e-9 ? 'Tile up to 4 in (10 cm): the MAPEI chart at Lowe’s pairs it with a 3/16 × 1/4 in notch trowel'
        : sideIn <= 15 + 1e-9 ? 'Tile up to 15 in (38 cm) on every side: the MAPEI chart at Lowe’s pairs it with a 1/4 × 1/4 or 1/4 × 3/8 in square-notch trowel'
        : 'Tile over 15 in (38 cm) on a side: the MAPEI chart at Lowe’s pairs it with a 1/2 × 1/2 or 1/2 × 3/4 in square-notch trowel');
      const c = cost([[q => `${q} ${noun(q, 'bag', 'bags')}`, qty, price]]); if (c) lines.push(c);
      if (waste > 0 || back) lines.push(`Extra included: ${fmt(ar(need - net))} ${A} of coverage`);
      steps = [`Net tile area: ${fmt(ar(tile))} − ${fmt(ar(ded))} = ${fmt(ar(net))} ${A}`,
        `With extra: ${fmt(ar(net))} × ${fmt(1 + waste)}${back ? ` × ${fmt(1 + back / 100)}` : ''} = ${fmt(ar(need))} ${A}`,
        `Bags: ${fmt(ar(need))} ÷ ${fmt(ar(cover))} = ${fmt(rawBags)}, rounded up to ${qty}`];
    } else if (id === 'self-leveling-underlayment-bags') {
      let volume = 0, zones = 0;
      for (let i = 1; i <= 3; i++) {
        const a = raw['zone_area_' + i], d = raw['zone_depth_' + i];
        if (i > 1 && a === '' && d === '') continue;
        const za = area(get('zone_area_' + i, 'zone ' + i + ' area')), zd = thin(get('zone_depth_' + i, 'zone ' + i + ' depth'));
        volume += za * zd; zones++;
        steps.push(`Zone ${i}: ${fmt(ar(za))} ${A} × ${small(zd)} deep = ${vol(za * zd)}`);
      }
      function vol(v) { return metric ? `${fmt(v * 1000)} L` : `${fmt(v / (F * F * F))} ft³`; }
      const cover = area(get('bag_coverage', 'label coverage per bag')), ref = thin(get('reference_depth', 'label reference depth'));
      const price = opt('bag_price', 'price per bag');
      const yieldOne = cover * ref, need = volume * (1 + waste), rawBags = need / yieldOne, qty = nearlyCeil(rawBags);
      head = `${qty} ${noun(qty, 'bag', 'bags')}`;
      lines.push(`Pour volume: ${vol(need)} with ${pct(waste)} extra (${vol(volume)} measured over ${zones} ${noun(zones, 'zone', 'zones')})`);
      lines.push(`One bag: ${fmt(ar(cover))} ${A} at ${small(ref)} deep = ${vol(yieldOne)}, from the bag label`);
      const c = cost([[q => `${q} ${noun(q, 'bag', 'bags')}`, qty, price]]); if (c) lines.push(c);
      if (waste > 0) lines.push(`Extra included: ${vol(need - volume)}`);
      steps.push(`With extra: ${vol(volume)} × ${fmt(1 + waste)} = ${vol(need)}`, `Bags: ${vol(need)} ÷ ${vol(yieldOne)} = ${fmt(rawBags)}, rounded up to ${qty}`);
    } else if (id === 'metal-roof-panel-count') {
      const cover = thin(get('effective_width', 'effective panel width'));
      const allowance = len(get('length_allowance', 'length allowance', true));
      const trimLen = opt('trim_length', 'trim piece length'), price = opt('panel_price', 'price per panel');
      const planes = [];
      let eave = 0, rake = 0, ridge = 0;
      if (raw.mode === 'gable') {
        const bl = len(get('building_length', 'building length')), bw = len(get('building_width', 'building width'));
        const oh = len(get('overhang', 'overhang', true)), pitch = get('pitch', 'roof pitch', true);
        const factor = Math.sqrt(1 + (pitch / 12) ** 2), slope = (bw / 2 + oh) * factor, width = bl + 2 * oh;
        planes.push([width, slope], [width, slope]);
        eave = 2 * width; rake = 4 * slope; ridge = width;
        lines.push(`Gable roof: 2 planes, each ${fmt(ln(width))} ${L} wide at the eave and ${fmt(ln(slope))} ${L} from eave to ridge at ${fmt(pitch)} in 12`);
        steps.push(`Slope length: (${fmt(ln(bw))} ÷ 2 + ${fmt(ln(oh))}) × √(1 + (${fmt(pitch)} ÷ 12)²) = ${fmt(ln(slope))} ${L}; eave width ${fmt(ln(bl))} + 2 × ${fmt(ln(oh))} = ${fmt(ln(width))} ${L}`);
      } else {
        for (let i = 1; i <= 3; i++) {
          const w = raw['eave_width_' + i], l = raw['slope_length_' + i];
          if (i > 1 && w === '' && l === '') continue;
          planes.push([len(get('eave_width_' + i, 'plane ' + i + ' eave width')), len(get('slope_length_' + i, 'plane ' + i + ' slope length'))]);
        }
        eave = planes.reduce((s, p) => s + p[0], 0); rake = planes.reduce((s, p) => s + 2 * p[1], 0);
      }
      let total = 0, linear = 0, longest = 0, roofArea = 0;
      planes.forEach(([w, s], i) => {
        const cols = nearlyCeil(w / cover), cut = s + allowance;
        total += cols; linear += cols * cut; longest = Math.max(longest, cut); roofArea += w * s;
        steps.push(`Plane ${i + 1}: ${fmt(ln(w))} ${L} ÷ ${small(cover)} cover = ${cols} panels, each ${fmt(ln(cut))} ${L} long`);
      });
      const qty = nearlyCeil(total * (1 + waste)), extra = qty - total, ordered = linear + extra * longest;
      head = `${qty} ${noun(qty, 'panel', 'panels')}`;
      lines.push(`Panel length to order: ${fmt(ln(ordered))} ${L} in total${extra ? ` (${total} panels plus ${extra} spare at the longest ${fmt(ln(longest))} ${L} cut)` : ''}`);
      lines.push(`Roof surface: ${fmt(ar(roofArea))} ${A} (${fmt(roofArea / (F * F) / 100)} roofing squares of 100 ft²)`);
      if (raw.mode === 'gable') {
        lines.push(`Trim: ridge cap ${fmt(ln(ridge))} ${L}, eave ${fmt(ln(eave))} ${L}, rake ${fmt(ln(rake))} ${L}`);
        if (trimLen) { const t = len(trimLen), n = v => nearlyCeil(v / t); lines.push(`Trim in ${fmt(trimLen)} ${L} pieces: ${n(ridge)} ridge cap, ${n(eave)} eave, ${n(rake)} rake`); }
      } else {
        lines.push(`Edges of the planes you entered: ${fmt(ln(eave))} ${L} of eave and ${fmt(ln(rake))} ${L} of sloped sides; order rake, ridge or wall trim for what each edge meets`);
        if (trimLen) { const t = len(trimLen), n = v => nearlyCeil(v / t); lines.push(`Trim in ${fmt(trimLen)} ${L} pieces: ${n(eave)} eave, ${n(rake)} for the sloped sides`); }
      }
      const c = cost([[q => `${q} ${noun(q, 'panel', 'panels')}`, qty, price]]); if (c) lines.push(c);
      if (extra) lines.push(`Extra included: ${extra} ${noun(extra, 'panel', 'panels')} (${pct(waste)})`);
      steps.push('Effective width is the supplier cover width after side laps; one full-length panel per column, no end laps.');
    } else if (id === 'caulk-cartridges') {
      let ml = 0, joints = 0;
      const cartridge = get('usable_cartridge', 'usable cartridge volume') * (metric ? 1 : OZ);
      const grp = [];
      for (let i = 1; i <= 3; i++) {
        const run = raw['joint_run_' + i], width = raw['joint_width_' + i], depth = raw['joint_depth_' + i];
        if (i > 1 && run === '' && width === '' && depth === '') continue;
        const r = len(get('joint_run_' + i, 'joint ' + i + ' run'));
        const w = thin(get('joint_width_' + i, 'joint ' + i + ' width'));
        const shape = raw['joint_shape_' + i];
        const d = shape === 'round' ? w : thin(get('joint_depth_' + i, 'joint ' + i + ' depth'));
        const section = shape === 'round' ? Math.PI / 4 * w * w : w * d * (shape === 'triangle' ? .5 : 1);
        const m = r * section * 1e6; ml += m; joints++;
        const per = cartridge / 1e6 / section;
        steps.push(`Group ${i}: ${fmt(ln(r))} ${L} of ${shape === 'round' ? `${small(w)} round bead` : `${small(w)} × ${small(d)} ${shape === 'triangle' ? 'triangle' : 'joint'}`} = ${metric ? `${fmt(r)} m` : `${fmt(ln(r) * 12)} in`} × ${shape === 'round' ? `π ÷ 4 × (${small(w)})²` : `${shape === 'triangle' ? '0.5 × ' : ''}${small(w)} × ${small(d)}`}${metric ? '' : ` = ${fmt(m / 16.387064)} in³`} = ${mlf(m)}; one cartridge runs about ${fmt(ln(per), 0)} ${L} of it`);
      }
      function mlf(v) { return `${fmt(v, v >= 100 ? 0 : 1)} mL`; }
      const price = opt('cartridge_price', 'price per cartridge');
      const need = ml * (1 + waste), rawQty = need / cartridge, qty = nearlyCeil(rawQty);
      head = `${qty} ${noun(qty, 'cartridge', 'cartridges')}`;
      lines.push(`Caulk to fill: ${mlf(need)} (${fmt(need / OZ, 1)} US fl oz) with ${pct(waste)} extra`);
      const t = TUBES[raw.tube];
      const size = t && Math.abs(cartridge - t.floz * OZ) < 1e-6 ? `One ${t.name} holds ${mlf(cartridge)}` : `One cartridge holds ${mlf(cartridge)} as entered`;
      lines.push(`${size}; ${fmt(need, 0)} ÷ ${fmt(cartridge, 0)} ${fmt(Number(fmt(need, 0).replace(/,/g, '')) / Number(fmt(cartridge, 0).replace(/,/g, ''))) === fmt(rawQty) ? '=' : '≈'} ${fmt(rawQty)}, rounded up`);  // e6: ≈ when the rounded mL do not give the quotient
      const c = cost([[q => `${q} ${noun(q, 'cartridge', 'cartridges')}`, qty, price]]); if (c) lines.push(c);
      if (waste > 0) lines.push(`Extra included: ${mlf(need - ml)} for purging the nozzle and tooling`);
      steps.push(`Fill across ${joints} ${noun(joints, 'group', 'groups')}: ${mlf(ml)}; with extra ${mlf(ml)} × ${fmt(1 + waste)} = ${mlf(need)}`);
    } else if (id === 'carpet-roll-yardage') {
      const roll = len(get('usable_roll_width', 'usable roll width'));
      const end = len(get('end_allowance', 'end allowance per strip', true));
      const side = len(get('side_allowance', 'side allowance per room', true));
      let linear = 0, strips = 0, roomArea = 0, perim = 0;
      for (let i = 1; i <= 3; i++) {
        const l = raw['room_length_' + i], w = raw['room_width_' + i];
        if (i > 1 && l === '' && w === '') continue;
        const length = len(get('room_length_' + i, 'room ' + i + ' length'));
        const width = len(get('room_width_' + i, 'room ' + i + ' width'));
        const n = nearlyCeil((width + side) / roll), cut = length + end;
        strips += n; linear += n * cut; roomArea += length * width; perim += 2 * (length + width);
        steps.push(`Room ${i}: ${n} ${noun(n, 'strip', 'strips')} × ${fmt(ln(cut))} ${L} cut length`);
      }
      const stairs = get('stairs', 'number of stairs', true);
      if (!Number.isSafeInteger(stairs)) throw Error('Enter a whole number of stairs.');
      let stairLinear = 0, stairArea = 0;
      if (stairs > 0) {
        const sw = len(get('stair_width', 'stair width')), tread = thin(get('tread_depth', 'tread depth')), riser = thin(get('riser_height', 'riser height'));
        if (sw > roll + 1e-9) throw Error('Enter a stair width no wider than the roll.');
        const across = Math.floor(roll / sw + 1e-9), rows = nearlyCeil(stairs / across), piece = tread + riser;
        stairLinear = rows * piece; stairArea = stairs * sw * piece;
        steps.push(`Stairs: ${stairs} ${noun(stairs, 'step', 'steps')} of ${small(tread)} tread + ${small(riser)} riser; ${across} ${noun(across, 'piece fits', 'pieces fit')} across the roll, so ${rows} ${noun(rows, 'row', 'rows')} × ${fmt(ln(piece))} ${L} = ${fmt(ln(stairLinear))} ${L}`);
      }
      const doors = len(get('doorways', 'doorway width', true));
      const total = (linear + stairLinear) * (1 + waste);
      const qty = metric ? nearlyCeil(total * 100) / 100 : nearlyCeil(total / F / 3 * 100) / 100;
      // order length is already rounded up to 0.01 yd (m): shown at that step, not cut to 0.1
      const rawQty = metric ? total : total / F / 3, q2 = fmt(qty, 2);
      head = `${q2} ${metric ? 'linear m' : 'linear yd'}`;
      const sq = v => metric ? v : v / YD2, SQ = metric ? 'm²' : 'yd²';
      const orderArea = (metric ? qty : qty * 3 * F) * roll;
      lines.push(`Order area: ${fmt(sq(orderArea))} ${SQ} (${q2} ${metric ? 'm' : 'yd'} of ${fmt(ln(roll))} ${L} wide roll)`);
      lines.push(`Pad: ${fmt(sq(roomArea + stairArea))} ${SQ} (${fmt(ar(roomArea))} ${A} of floor${stairs > 0 ? ` + ${fmt(ar(stairArea))} ${A} on the stairs` : ''})`);
      lines.push(`Tack strip: ${fmt(ln(Math.max(0, perim - doors)))} ${L} around the rooms (${fmt(ln(perim))} ${L} of walls less ${fmt(ln(doors))} ${L} of doorways)`);
      if (waste > 0) lines.push(`Extra included: ${pct(waste)} on the linear order`);
      steps.push(`${strips} ${noun(strips, 'strip', 'strips')}; cut length before extra: ${fmt(ln(linear + stairLinear))} ${L}`,
        `Linear order${waste > 0 ? ' after extra' : ''}: ${fmt(ln(linear + stairLinear))} ${L}${waste > 0 ? ` × ${fmt(1 + waste)}` : ''}${metric ? '' : ' ÷ 3 ft per yd'} = ${q2} ${metric ? 'm' : 'yd'}${Math.abs(rawQty - qty) > 1e-9 ? ', rounded up' : ''}`,
        `Measured room area: ${fmt(ar(roomArea))} ${A}; area alone does not decide the roll cuts`);
    } else if (id === 'grout') {
      const sqft = area(get('area', 'tile area'));
      const price = opt('package_price', 'price per package');
      if (raw.method === 'label') {
        const cover = area(get('label_coverage', 'label coverage per package'));
        const need = sqft * (1 + waste), rawQty = need / cover, qty = nearlyCeil(rawQty);
        head = `${qty} ${noun(qty, 'package', 'packages')} of grout`;
        lines.push(`Area with extra: ${fmt(ar(need))} ${A} at ${fmt(ar(cover))} ${A} per package from the label table for your tile and joint`);
        const c = cost([[q => `${q} ${noun(q, 'package', 'packages')}`, qty, price]]); if (c) lines.push(c);
        if (waste > 0) lines.push(`Extra included: ${fmt(ar(need - sqft))} ${A} (${pct(waste)})`);
        steps.push(`Area with extra: ${fmt(ar(sqft))} × ${fmt(1 + waste)} = ${fmt(ar(need))} ${A}`, `Packages: ${fmt(ar(need))} ÷ ${fmt(ar(cover))} = ${fmt(rawQty)}, rounded up to ${qty}`);
      } else {
        const tl = thin(get('tile_length', 'tile length')), tw = thin(get('tile_width', 'tile width'));
        const td = thin(get('tile_thickness', 'tile thickness')), j = thin(get('joint_width', 'joint width'));
        const pkg = get('package_volume', 'package volume') * (metric ? 1 : GAL) / 1000;   // m³
        const perArea = j * td * (tl + tw + j) / ((tl + j) * (tw + j));                       // m³ of joint per m² of tile
        const volume = sqft * perArea, need = volume * (1 + waste), rawQty = need / pkg, qty = nearlyCeil(rawQty);
        const v = x => metric ? `${fmt(x * 1000)} L` : `${fmt(x * 1e6 / IN3)} in³ (${fmt(x * 1000 / GAL)} US gal)`;
        const pkgName = metric ? `${fmt(pkg * 1000)} L` : `${fmt(pkg * 1000 / GAL)} US gal`;
        head = `${qty} ${noun(qty, 'pail', 'pails')} of grout`;
        lines.push(`Grout to fill: ${v(need)} with ${pct(waste)} extra, in ${pkgName} pails`);
        lines.push(`Joints: ${metric ? fmt(perArea * 1e6) + ' cm³ per m²' : fmt(perArea * F * F * 1e6 / IN3) + ' in³ per ft²'} for ${small(tl)} × ${small(tw)} tile, ${small(j)} joint, ${small(td)} deep`);
        lines.push(`One ${pkgName} pail fills about ${fmt(ar(pkg / perArea), 0)} ${A} of this tile and joint; compare it with the coverage table on the label`);
        const c = cost([[q => `${q} ${noun(q, 'pail', 'pails')}`, qty, price]]); if (c) lines.push(c);
        if (waste > 0) lines.push(`Extra included: ${v(need - volume)}`);
        steps.push(`Joint volume per ${A} of tile: joint ${small(j)} × depth ${small(td)} × (${small(tl)} + ${small(tw)} + ${small(j)}) ÷ (${small(tl + j)} × ${small(tw + j)}) = ${metric ? fmt(perArea * 1e6) + ' cm³' : fmt(perArea * F * F * 1e6 / IN3) + ' in³'}`,
          `${fmt(ar(sqft))} ${A} × ${pct(1 + waste)}: ${v(need)} ÷ ${pkgName} = ${fmt(rawQty)}, rounded up to ${qty}`);
      }
    } else throw Error('Unknown calculator.');
    if (!/\d/.test(head)) throw Error('Enter valid measurements and supplier values.');
    return {head, lines, steps};
  }
  function bind() {
    const form = document.getElementById('calculator');
    if (!form) return;
    const data = JSON.parse(document.getElementById('tool-data').textContent);
    const system = document.getElementById('system');
    const result = document.getElementById('result');
    const fields = data.fields;
    let current = system.value;
    const read = () => Object.fromEntries(fields.map(f => [f.key, form.elements.namedItem(f.key).value]));
    const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
    function render() {
      try {
        const r = calculate(data.id, read(), system.value);
        result.innerHTML = '<p><strong>' + esc(r.head) + '</strong></p>' + r.lines.map(l => '<p class="tc-summary">' + esc(prose(l)) + '</p>').join('') + '<ol>' + r.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>';
      } catch (e) { result.replaceChildren(); const p = document.createElement('p'); p.textContent = e.message; result.append(p); }
    }
    const MODE = MODES[data.id];
    function applyMode() {
      if (!MODE) return;
      const on = new Set(MODE.show(form.elements.namedItem(MODE.field).value));
      for (const key of MODE.all) {
        const el = form.elements.namedItem(key); if (!el) continue;
        const hide = !on.has(key), lab = form.querySelector('label[for="' + key + '"]'), ui = el.nextElementSibling;
        for (const node of [el, lab, ui && ui.classList.contains('tc-u') ? ui : null]) if (node) { node.hidden = hide; node.style.display = hide ? 'none' : ''; }
      }
    }
    if (MODE) { form.elements.namedItem(MODE.field).addEventListener('change', applyMode); new MutationObserver(applyMode).observe(form, {childList: true}); applyMode(); }
    const FILL = FILLS[data.id];
    if (FILL) {
      const sel = form.elements.namedItem(FILL.field), target = form.elements.namedItem(FILL.target);
      const conv = x => system.value === 'metric' ? x * FACTOR[FILL.kind] : x;
      sel.addEventListener('change', () => { const x = FILL.value(sel.value); if (x) target.value = String(Number(conv(x).toPrecision(12))); });
      // a hand edit off the preset switches the list to "my label"
      form.addEventListener('input', event => {
        if (event.target !== target) return;
        const x = FILL.value(sel.value);
        if (x && Math.abs(Number(target.value) - conv(x)) > 1e-6) sel.value = 'custom';
      });
    }
    form.addEventListener('input', render);
    form.addEventListener('change', render);
    system.addEventListener('change', () => {
      const next = system.value;
      for (const field of fields) {
        const el = form.elements.namedItem(field.key);
        if (el.value === '') continue;
        const factor = FACTOR[field.kind] || 1;
        if (factor !== 1) el.value = String(Number((Number(el.value) * (current === 'us' ? factor : 1 / factor)).toPrecision(12)));
      }
      current = next;
      for (const el of document.querySelectorAll('[data-unit-us]')) el.textContent = el.dataset[next === 'us' ? 'unitUs' : 'unitMetric'];
      render();
    });
    render();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { calculate };
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', bind);
})(typeof window !== 'undefined' ? window : globalThis);
