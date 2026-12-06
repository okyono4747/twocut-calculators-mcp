/* TwoCut B calculators. Inputs stay in the visitor's browser. REVENUE_EXECUTION.md: arithmetic runs locally; product data is entered by the visitor.
 * Source: widgets/_shared/engine_b.js — copied to the five engine-B widgets by widgets/_shared/sync_engine_b.py (do not edit a copy). */
(function (root) {
  'use strict';
  const FT_PER_M = 3.280839895013123;
  const IN_PER_CM = 0.3937007874015748;
  const M3_PER_YD3 = 0.764554857984;
  const KG_PER_LB = 0.45359237;
  // metric entry -> US base unit used by the arithmetic
  const factors = { ft: FT_PER_M, in: IN_PER_CM, count: 1, ratio: 1, percent: 1, lbyd3: M3_PER_YD3 / KG_PER_LB, perft: 1 / FT_PER_M, money: 1 };
  const METRIC_LABEL = { ft: 'm', in: 'cm', lbyd3: 'kg/m³', perft: '$/m' };
  const round = (x, n = 2) => Number(x.toFixed(n));
  const up = x => Math.ceil(x - 1e-10);
  const display = x => Number.isInteger(x) ? String(x) : String(round(x, 4));
  // E2 (2026-11-25): result card and steps show at most 2 decimals; the head keeps the old precision rule above
  const d2 = x => String(round(x, 2));
  // E6 rule: worked steps keep 2 decimals (they must recompute from the numbers shown); the summary lines under the head
  // read at most 1 decimal from 10 up. Lines with arithmetic (=), money, inch/mm/cm sizes and order lengths are left as they are.
  const prose = s => /[=≈]/.test(s) ? s : String(s).replace(/(^|[^\d.,$])(\d{1,3}(?:,\d{3})+|\d{2,})\.(\d{2,})(?![\d.])(?!\s?(?:in(?![²³])\b|″|"|mm\b|cm\b|(?:yd|m) of\b))/g,
    (m, pre, i, f) => { if (f.length === 2 && f[1] === '5') return m;  // x.x5 shown: the true value may sit either side, keep it
      const r = Math.round(Number(i.replace(/,/g, '') + '.' + f) * 10 * (1 + 1e-12)) / 10;
      return pre + (i.includes(',') ? r.toLocaleString('en-US', {maximumFractionDigits: 1}) : String(r)); });
  // source densities read as whole numbers (2632.5 -> 2,633); the arithmetic keeps the entered value
  const dens = x => Math.abs(x) >= 100 ? int(x) : d2(x);
  const int = n => Math.round(n).toLocaleString('en-US');
  const usd = n => '$' + n.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const noun = (n, one, many = one + 's') => n === 1 ? one : many;
  // nearest 1/16 in, the way a tape measure reads ("15 7/16")
  function frac16(x) {
    let w = Math.floor(x), s = Math.round((x - w) * 16);
    if (s === 16) { w += 1; s = 0; }
    if (!s) return String(w);
    let d = 16; while (s % 2 === 0) { s /= 2; d /= 2; }
    return (w ? w + ' ' : '') + s + '/' + d;
  }
  const lengthFt = (n, system) => `${d2(system === 'metric' ? n / FT_PER_M : n)} ${system === 'metric' ? 'm' : 'ft'}`;
  const lengthIn = (n, system) => `${d2(system === 'metric' ? n / IN_PER_CM : n)} ${system === 'metric' ? 'cm' : 'in'}`;
  const areaFt2 = (n, system) => `${d2(system === 'metric' ? n / FT_PER_M ** 2 : n)} ${system === 'metric' ? 'm²' : 'ft²'}`;
  const volumeYd3 = (n, system) => `${d2(system === 'metric' ? n * M3_PER_YD3 : n)} ${system === 'metric' ? 'm³' : 'yd³'}`;
  // optional price fields: blank = no cost line; parts = [[label, quantity, price, quantity text?], ...]
  const priced = p => typeof p === 'number' && Number.isFinite(p) && p >= 0;
  function costLine(lead, parts) {
    const used = parts.filter(([, q, p]) => priced(p) && q > 0);
    if (!used.length) return null;
    const total = used.reduce((s, [, q, p]) => s + q * p, 0);
    return `${lead}: ${usd(total)} (${used.map(([name, q, p, qt]) => `${qt || int(q)} ${name} × ${usd(p)}`).join(' + ')})`;
  }
  function value(input, key, system) {
    const spec = input[key];
    if (spec && spec.opt && String(spec.value ?? '').trim() === '') return null;
    if (!spec || spec.value === '' || spec.value === null || spec.value === undefined) throw Error(`Enter ${key.replaceAll('_', ' ')}.`);
    const n = Number(spec.value);
    if (!Number.isFinite(n) || n < (spec.zero || spec.opt ? 0 : 1e-9) || n > 10000000) throw Error(`Enter a valid ${key.replaceAll('_', ' ')}.`);
    return n * (system === 'metric' ? factors[spec.kind] || 1 : 1);
  }
  function calc(id, input, system = 'us') {
    if (!['us', 'metric'].includes(system)) throw Error('Choose US or metric units.');
    const met = system === 'metric';
    const in2 = n => met ? `${String(round(n / IN_PER_CM ** 2, 1))} cm²` : `${String(round(n, 1))} in²`;  // e5fix G5: areas to 0.1 // e3final D8: cross-section area in the steps
    const v = Object.fromEntries(Object.keys(input).map(k => [k, value(input, k, system)]));
    const whole = (key, allowed) => {
      if (!Number.isSafeInteger(v[key]) || (allowed && !allowed.includes(v[key]))) throw Error(`${key.replaceAll('_', ' ')} must be a valid whole number.`);
    };
    const has = k => k in v && v[k] !== null;
    let purchase, unit, steps, lines = [], details = {};
    switch (id) {
      case 'french-drain-materials': {
        // E2: stone weight (visitor density, default LADPW stone or gravel 2,632.5 lb/yd³), pipe or no pipe, three fabric methods, pipe/fabric prices
        const pipeType = has('pipe_type') ? v.pipe_type : 0, wrap = has('wrap') ? v.wrap : 0;
        if (has('pipe_type')) whole('pipe_type', [0, 1]);
        if (has('wrap')) whole('wrap', [0, 1, 2]);
        const pipe = pipeType === 0;
        const pipeArea = pipe ? Math.PI * (v.pipe_diameter_in / 2) ** 2 : 0;
        const cross = v.trench_width_in * v.trench_depth_in - pipeArea;
        if (cross <= 0 || (pipe && v.pipe_diameter_in > Math.min(v.trench_width_in, v.trench_depth_in))) throw Error('Pipe must fit inside a trench with positive stone area.');
        const stoneFt3 = v.run_ft * cross / 144;
        const stoneYd3 = stoneFt3 * (1 + v.stone_extra_percent / 100) / 27;
        const wrapIn = 2 * v.trench_width_in + 2 * v.trench_depth_in + v.fabric_lap_in;
        const lined = wrap === 0 || wrap === 2, sock = pipe && (wrap === 1 || wrap === 2);
        const fabricFt2 = lined ? v.run_ft * wrapIn / 12 : 0;
        purchase = round(met ? stoneYd3 * M3_PER_YD3 : stoneYd3, 2);
        unit = met ? 'm³ of stone' : 'yd³ of stone';
        details = {stoneFt3, stoneYd3, pipeFt: pipe ? v.run_ft : 0, fabricFt2};
        if (has('stone_lb_yd3')) {
          const lb = stoneYd3 * v.stone_lb_yd3;
          lines.push(met ? `Stone weight: about ${(lb * KG_PER_LB / 1000).toFixed(1)} t at ${int(v.stone_lb_yd3 * KG_PER_LB / M3_PER_YD3)} kg per m³`
            : `Stone weight: about ${(lb / 2000).toFixed(1)} tons at ${dens(v.stone_lb_yd3)} lb per yd³`);
        }
        let pieces = null;
        if (pipe) {
          pieces = has('pipe_piece_ft') && v.pipe_piece_ft > 0 ? up(v.run_ft / v.pipe_piece_ft) : null;
          lines.push(`Drain pipe: ${lengthFt(v.run_ft, system)} of ${lengthIn(v.pipe_diameter_in, system)} perforated pipe` + (pieces ? `, ${pieces} ${noun(pieces, 'length')} of ${lengthFt(v.pipe_piece_ft, system)}` : ''));
        } else lines.push('Drain pipe: none; the trench is filled with stone only');
        let rolls = null;
        if (lined) {
          let rollTxt = '';
          if (has('fabric_roll_width_ft') && has('fabric_roll_length_ft') && v.fabric_roll_width_ft > 0 && v.fabric_roll_length_ft > 0) {
            if (v.fabric_roll_width_ft * 12 + 1e-9 >= wrapIn) { rolls = up(v.run_ft / v.fabric_roll_length_ft); rollTxt = `; ${rolls} ${noun(rolls, 'roll')} of ${lengthFt(v.fabric_roll_width_ft, system)} × ${lengthFt(v.fabric_roll_length_ft, system)}`; }
            else rollTxt = `; the ${lengthFt(v.fabric_roll_width_ft, system)} roll is narrower than the ${lengthFt(wrapIn / 12, system)} wrap, so choose a wider roll`;
          }
          lines.push(`Filter fabric lining the trench: ${areaFt2(fabricFt2, system)}, a strip ${lengthFt(wrapIn / 12, system)} wide along the run${rollTxt}`);
        }
        if (sock) lines.push(`Pipe sock: ${lengthFt(v.run_ft, system)} of filter sock over the pipe`);
        if (!lined && !sock) lines.push('Filter fabric: none with this choice');
        const per = met ? 'm' : 'ft', runShown = met ? v.run_ft / FT_PER_M : v.run_ft, pipePrice = has('pipe_price_ft') ? (met ? v.pipe_price_ft * FT_PER_M : v.pipe_price_ft) : null;
        lines.push(costLine('Pipe and fabric cost (stone is priced below)', [[`${per} of pipe`, pipe ? runShown : 0, pipePrice, d2(runShown)], [noun(rolls || 0, 'roll') + ' of fabric', rolls || 0, has('fabric_roll_price') ? v.fabric_roll_price : null]]));
        steps = [
          pipe ? `Stone cross-section: ${lengthIn(v.trench_width_in,system)} × ${lengthIn(v.trench_depth_in,system)} − π × (${lengthIn(v.pipe_diameter_in,system)} ÷ 2)² = ${in2(cross)}; the pipe area is subtracted.`
            : `Stone cross-section: ${lengthIn(v.trench_width_in,system)} × ${lengthIn(v.trench_depth_in,system)} = ${in2(cross)}; no pipe to subtract.`,
          met ? `Stone: ${lengthFt(v.run_ft,system)} × ${in2(cross)} ÷ 10,000 = ${d2(stoneFt3 / FT_PER_M ** 3)} m³; with ${d2(v.stone_extra_percent)}% allowance, × ${d2(1 + v.stone_extra_percent / 100)} = ${volumeYd3(stoneYd3,system)}.`
            : `Stone: ${lengthFt(v.run_ft,system)} × ${in2(cross)} ÷ 144 = ${String(round(stoneFt3, 1))} ft³; with ${d2(v.stone_extra_percent)}% allowance, × ${d2(1 + v.stone_extra_percent / 100)} ÷ 27 = ${volumeYd3(stoneYd3,system)}.`,
          lined ? `Pipe: ${pipe ? lengthFt(v.run_ft,system) : 'none'}. Fabric: ${lengthFt(v.run_ft,system)} × [2 × (${lengthIn(v.trench_width_in,system)} + ${lengthIn(v.trench_depth_in,system)}) + ${lengthIn(v.fabric_lap_in,system)} lap] ÷ ${met ? 100 : 12} = ${areaFt2(fabricFt2,system)}.`
            : `Pipe: ${pipe ? lengthFt(v.run_ft,system) : 'none'}. Fabric: ${sock ? 'a sock the length of the pipe, no trench lining' : 'none'}.`
        ];
        if (has('stone_lb_yd3')) steps.push(met ? `Stone weight: ${volumeYd3(stoneYd3,system)} × ${int(v.stone_lb_yd3 * KG_PER_LB / M3_PER_YD3)} kg per m³ ÷ 1,000 = ${(stoneYd3 * v.stone_lb_yd3 * KG_PER_LB / 1000).toFixed(1)} t.` : `Stone weight: ${volumeYd3(stoneYd3,system)} × ${dens(v.stone_lb_yd3)} lb per yd³ ÷ 2,000 = ${(stoneYd3 * v.stone_lb_yd3 / 2000).toFixed(1)} US tons.`);
        break;
      }
      case 'chain-link-fence-bill': {
        ['end_posts','corner_posts','gate_posts'].forEach(k => whole(k));
        if (v.end_posts + v.corner_posts + v.gate_posts < 2) throw Error('Enter at least two terminal posts.');
        if (v.roll_ft < 1) throw Error('Check roll length.');
        const rolls = up(v.net_run_ft / v.roll_ft);
        const linePosts = Math.max(0, up(v.net_run_ft / v.post_spacing_ft) - 1);
        const railPieces = up(v.net_run_ft / v.rail_piece_ft);
        const terminal = v.end_posts + v.corner_posts + v.gate_posts;
        const tensionBars = v.end_posts + 2 * v.corner_posts + v.gate_posts;
        const tensionBands = tensionBars * up(v.fence_height_ft);
        const railTies = up(v.net_run_ft * 12 / v.tie_spacing_in);
        const postTies = linePosts * up(v.fence_height_ft * 12 / v.tie_spacing_in);
        purchase = rolls; unit = rolls === 1 ? 'roll of mesh' : 'rolls of mesh';
        details = {netRunFt:v.net_run_ft, rolls, linePosts, railPieces, terminalPosts:terminal, tensionBars, tensionBands, railTies, postTies};
        lines.push(`Posts: ${linePosts} line ${noun(linePosts, 'post')} and ${terminal} terminal ${noun(terminal, 'post')} (${v.end_posts} end, ${v.corner_posts} corner, ${v.gate_posts} gate)`);
        lines.push(`Top rail: ${railPieces} ${noun(railPieces, 'piece')} of ${lengthFt(v.rail_piece_ft, system)}`);
        let bags = null;
        if (has('line_post_bags') && has('terminal_post_bags')) {
          bags = up(linePosts * v.line_post_bags + terminal * v.terminal_post_bags);
          lines.push(`Post concrete: ${bags} ${noun(bags, 'bag')} (${d2(v.line_post_bags)} per line post × ${linePosts} + ${d2(v.terminal_post_bags)} per terminal post × ${terminal})`);
        }
        lines.push(`Fittings: ${tensionBars} tension ${noun(tensionBars, 'bar')}, ${tensionBands} tension ${noun(tensionBands, 'band')}, ${railTies} rail ties, ${postTies} post ties`);
        lines.push(costLine('Estimated cost', [[noun(rolls, 'roll') + ' of mesh', rolls, v.roll_price], [noun(linePosts, 'line post'), linePosts, v.line_post_price], [noun(terminal, 'terminal post'), terminal, v.terminal_post_price], [noun(railPieces, 'rail piece'), railPieces, v.rail_price], [noun(bags || 0, 'bag') + ' of concrete', bags || 0, v.bag_price]]));
        steps = [
          `Mesh: ceil(${lengthFt(v.net_run_ft,system)} ÷ ${lengthFt(v.roll_ft,system)} per roll) = ${rolls} ${unit}.`,
          `Single straight span: ceil(${lengthFt(v.net_run_ft,system)} ÷ ${lengthFt(v.post_spacing_ft,system)} spacing) − 1 = ${linePosts} interior line posts; terminal posts entered separately = ${terminal}.`,
          `Top rail: ceil(${lengthFt(v.net_run_ft,system)} ÷ ${lengthFt(v.rail_piece_ft,system)}) = ${railPieces} pieces. Tension bars: ${tensionBars}; tension bands: ${tensionBands} (assumes one per foot of fence height on each bar; many kits use one fewer per bar, ${tensionBars * Math.max(1, up(v.fence_height_ft) - 1)} here); rail ties: ${railTies}; post ties: ${postTies}.`
        ];
        if (bags !== null) steps.push(`Concrete: ${linePosts} line posts × ${d2(v.line_post_bags)} + ${terminal} terminal posts × ${d2(v.terminal_post_bags)} = ${d2(linePosts * v.line_post_bags + terminal * v.terminal_post_bags)}, rounded up = ${bags} ${noun(bags, 'bag')}.`);
        break;
      }
      case 'drop-ceiling-grid-materials': {
        whole('panel_width_ft', [2,4]);
        const bays = up(v.room_width_ft / 4), rows = up(v.room_run_ft / 2);
        const panelCols = up(v.room_width_ft / v.panel_width_ft);
        const rawPanels = rows * panelCols;
        const panels = up(rawPanels * (1 + v.panel_extra_percent / 100));
        const mainLines = Math.max(0, bays - 1);
        const mainPieces = mainLines * up(v.room_run_ft / v.main_piece_ft);
        const cross4 = Math.max(0, rows - 1) * bays;
        const cross2 = v.panel_width_ft === 2 ? Math.max(0, panelCols - bays) * rows : 0;
        const anglePieces = 2 * up(v.room_run_ft / v.angle_piece_ft) + 2 * up(v.room_width_ft / v.angle_piece_ft);
        purchase = panels; unit = panels === 1 ? 'panel' : 'panels';
        details = {rawPanels, panels, mainLines, mainPieces, cross4, cross2, anglePieces, perimeterFt:2*(v.room_run_ft+v.room_width_ft)};
        lines.push(`Grid: ${mainPieces} main ${noun(mainPieces, 'runner')} of ${lengthFt(v.main_piece_ft, system)}, ${cross4} cross ${noun(cross4, 'tee')} of ${lengthFt(4, system)}` + (cross2 ? ` and ${cross2} of ${lengthFt(2, system)}` : '') + `, ${anglePieces} wall ${noun(anglePieces, 'angle')} of ${lengthFt(v.angle_piece_ft, system)}`);
        let wires = null;
        if (has('hanger_spacing_ft') && v.hanger_spacing_ft > 0) {
          wires = mainLines * (up(v.room_run_ft / v.hanger_spacing_ft) + 1);
          lines.push(mainLines ? `Hanger wires: ${wires} (${up(v.room_run_ft / v.hanger_spacing_ft) + 1} along each of ${mainLines} main runner ${noun(mainLines, 'line')}, one at each end and no more than ${lengthFt(v.hanger_spacing_ft, system)} apart)`
            : 'Hanger wires: none; the room is too narrow for a main runner line inside it');
          if (mainLines && has('wire_length_ft') && v.wire_length_ft > 0) lines.push(`Hanger wire to cut: ${wires} × ${lengthFt(v.wire_length_ft, system)} = ${lengthFt(wires * v.wire_length_ft, system)}`);
        }
        lines.push(costLine('Estimated cost', [[noun(panels, 'panel'), panels, v.panel_price], [noun(mainPieces, 'main runner'), mainPieces, v.main_price], [noun(cross4, 'long cross tee'), cross4, v.cross4_price], [noun(cross2, 'short cross tee'), cross2, v.cross2_price], [noun(anglePieces, 'wall angle'), anglePieces, v.angle_price]]));
        steps = [
          `Panel layout from one corner: ${panelCols} columns × ${rows} rows = ${rawPanels} ${noun(rawPanels, 'panel')}; ${d2(v.panel_extra_percent)}% extra gives ${panels} ${unit}.`,
          `Main runners every ${lengthFt(4,system)} across the room: ${mainLines} ${noun(mainLines, 'row')}, ${mainPieces} ${noun(mainPieces, 'piece')} at the length you entered. Cross tees: ${cross4} long and ${cross2} short. Boundaries: ceil(${lengthFt(v.room_width_ft,system)} ÷ ${lengthFt(4,system)}) − 1 = ${mainLines}; main pieces: ${mainLines} × ceil(${lengthFt(v.room_run_ft,system)} ÷ ${lengthFt(v.main_piece_ft,system)}) = ${mainPieces}; long tees: (${rows} rows − 1) × ${bays} bays = ${cross4}` + (cross2 ? `; short tees: (${panelCols} columns − ${bays} bays) × ${rows} rows = ${cross2}.` : '.'),
          `Perimeter angle: ${lengthFt(details.perimeterFt,system)}; ${anglePieces} ${noun(anglePieces, 'piece')} at the length you entered when each wall is cut separately: 2 × (${lengthFt(v.room_run_ft,system)} + ${lengthFt(v.room_width_ft,system)}) = ${lengthFt(details.perimeterFt,system)}; 2 × ceil(${lengthFt(v.room_run_ft,system)} ÷ ${lengthFt(v.angle_piece_ft,system)}) + 2 × ceil(${lengthFt(v.room_width_ft,system)} ÷ ${lengthFt(v.angle_piece_ft,system)}) = ${anglePieces}.`
        ];
        if (wires !== null && mainLines) steps.push(`Hangers: (ceil(${lengthFt(v.room_run_ft, system)} ÷ ${lengthFt(v.hanger_spacing_ft, system)}) + 1) per main runner line × ${mainLines} ${noun(mainLines, 'line')} = ${wires}.`);
        break;
      }
      case 'cabinet-door-cut-list': {
        // E2: overlay or inset, panel size (Freud: + two groove depths, − 1/8 in across, − 1/16 in along), same-size openings, board feet
        whole('door_count', [1,2]);
        const inset = has('door_style') && v.door_style === 1;
        if (has('door_style')) whole('door_style', [0, 1]);
        const sets = has('openings') ? v.openings : 1;
        if (has('openings')) whole('openings');
        if (sets < 1) throw Error('Enter at least one opening.');
        const gap = v.meeting_gap_in;
        const doorWidth = inset ? (v.opening_width_in - 2*gap - (v.door_count-1)*gap) / v.door_count
          : (v.opening_width_in + 2*v.side_overlay_in - (v.door_count-1)*gap) / v.door_count;
        const doorHeight = inset ? v.opening_height_in - 2*gap : v.opening_height_in + 2*v.vertical_overlay_in;
        const railCut = doorWidth - 2*v.stile_width_in + 2*v.tenon_in;
        if (doorWidth <= 2*v.stile_width_in || doorHeight <= 2*v.stile_width_in || railCut <= 0 || v.tenon_in > v.stile_width_in) throw Error('Door and rail dimensions must be positive; check stock and tenon.');
        const pw = has('panel_width_gap_in') ? v.panel_width_gap_in : 0, pl = has('panel_length_gap_in') ? v.panel_length_gap_in : 0;
        const panelW = doorWidth - 2*v.stile_width_in + 2*v.tenon_in - pw;
        const panelL = doorHeight - 2*v.stile_width_in + 2*v.tenon_in - pl;
        if (panelW <= 0 || panelL <= 0) throw Error('Panel size must be positive; check the panel allowances.');
        const doors = v.door_count * sets, stiles = 2 * doors, rails = 2 * doors;
        purchase = round(met ? doorWidth / IN_PER_CM : doorWidth, 2);
        unit = met ? 'cm door width each' : 'in door width each';
        details = {doorWidthIn:doorWidth,doorHeightIn:doorHeight,railCutIn:railCut,stiles,rails,panelW,panelL};
        const dim = n => met ? `${d2(n / IN_PER_CM)} cm` : `${frac16(n)} in`;
        const dec = n => `${d2(met ? n/IN_PER_CM : n)} ${met?'cm':'in'}`;
        lines.push(met ? `Door size: ${d2(doorWidth / IN_PER_CM)} × ${d2(doorHeight / IN_PER_CM)} cm, ${doors} ${noun(doors, 'door')} (${inset ? 'inset' : 'overlay'})`
          : `Door size: ${frac16(doorWidth)} × ${frac16(doorHeight)} in, ${doors} ${noun(doors, 'door')} (${inset ? 'inset' : 'overlay'})`);
        lines.push(`Cut list: ${stiles} stiles at ${dim(doorHeight)}, ${rails} rails at ${dim(railCut)}, ${doors} ${noun(doors, 'panel')} ${met ? `${d2(panelW / IN_PER_CM)} × ${d2(panelL / IN_PER_CM)} cm` : `${frac16(panelW)} × ${frac16(panelL)} in`}`);
        let bf = null;
        if (has('stock_thickness_in') && v.stock_thickness_in > 0) {
          bf = v.stock_thickness_in * v.stile_width_in * (stiles * doorHeight + rails * railCut) / 144;
          lines.push(`Frame lumber: ${d2(bf)} board feet of ${dim(v.stock_thickness_in)} stock, before offcuts`);
        }
        lines.push(costLine('Frame lumber cost', [['board feet', bf || 0, has('bf_price') ? v.bf_price : null, bf ? d2(bf) : '']]));
        steps = [
          inset ? `Each door width: (${dim(v.opening_width_in)} opening − 2 × ${dim(gap)} gaps${v.door_count > 1 ? ` − ${dim(gap)} meeting gap` : ''}) ÷ ${v.door_count} = ${dec(doorWidth)}; height: ${dim(v.opening_height_in)} − 2 × ${dim(gap)} = ${dec(doorHeight)}.`
            : `Each door width: (${dim(v.opening_width_in)} opening + 2 × ${dim(v.side_overlay_in)} overlay${v.door_count > 1 ? ` − ${dim(gap)} meeting gap` : ''}) ÷ ${v.door_count} = ${dec(doorWidth)}.`,
          inset ? `Stile cut: ${dec(doorHeight)} each × ${stiles} stiles.` : `Stile cut: ${dim(v.opening_height_in)} + 2 × ${dim(v.vertical_overlay_in)} overlay = ${dec(doorHeight)} each × ${stiles} stiles.`,
          `Rail cut: ${dec(doorWidth)} − 2 × ${dim(v.stile_width_in)} stiles + 2 × ${dim(v.tenon_in)} tenons = ${dec(railCut)} each × ${rails} rails.`,
          `Panel: ${dec(railCut)} − ${met ? d2(pw / IN_PER_CM) + ' cm' : frac16(pw) + ' in'} across; ${dec(doorHeight)} − 2 × ${dim(v.stile_width_in)} + 2 × ${dim(v.tenon_in)} − ${met ? d2(pl / IN_PER_CM) + ' cm' : frac16(pl) + ' in'} along = ${dec(panelW)} × ${dec(panelL)}.`
        ];
        if (bf !== null) steps.push(`Board feet: ${d2(v.stock_thickness_in)} in thick × ${d2(v.stile_width_in)} in wide × (${stiles} × ${d2(doorHeight)} in + ${rails} × ${d2(railCut)} in) ÷ 144 = ${d2(bf)}.`);
        break;
      }
      case 'curtain-fabric-yardage': {
        whole('panel_count');
        const usable = v.fabric_width_in - v.unusable_edges_in;
        if (usable <= 0 || v.fullness_ratio < 1 || v.panel_count < 1) throw Error('Check usable fabric width, fullness, and panel count.');
        const drops = Math.max(v.panel_count, up(v.track_width_in*v.fullness_ratio/usable));
        const rawCut = v.finished_drop_in + v.top_allowance_in + v.hem_allowance_in;
        const cut = v.pattern_repeat_in > 0 ? up(rawCut/v.pattern_repeat_in)*v.pattern_repeat_in : rawCut;
        const exactYards = drops*cut/36;
        const yards = up(exactYards/v.order_increment_yards)*v.order_increment_yards;
        purchase = round(met ? yards * 0.9144 : yards, 3);
        unit = met ? 'linear m of fabric' : 'linear yd of fabric';
        details = {usableWidthIn:usable,drops,rawCutIn:rawCut,cutIn:cut,exactYards,yards};
        lines.push(`Cut ${drops} ${noun(drops, 'width')} of ${lengthIn(v.fabric_width_in, system)} fabric, each ${lengthIn(cut, system)} long`);
        steps = [
          `Usable fabric width: ${lengthIn(v.fabric_width_in,system)} − ${lengthIn(v.unusable_edges_in,system)} edges = ${lengthIn(usable,system)}. ceil(${lengthIn(v.track_width_in,system)} × ${d2(v.fullness_ratio)} fullness ÷ ${lengthIn(usable,system)}) = ${up(v.track_width_in*v.fullness_ratio/usable)}, with at least one drop per panel = ${drops} drops.`,
          `Cut length: ${lengthIn(v.finished_drop_in,system)} drop + ${lengthIn(v.top_allowance_in,system)} top + ${lengthIn(v.hem_allowance_in,system)} hem = ${lengthIn(rawCut,system)}; rounded to repeat = ${lengthIn(cut,system)} per drop.`,
          `Total: ${drops} × ${lengthIn(cut,system)} = ${d2(met ? exactYards*0.9144 : exactYards)} ${met?'m':'yd'}; order in ${d2(met?v.order_increment_yards*0.9144:v.order_increment_yards)} ${met?'m':'yd'} steps = ${d2(met?yards*0.9144:yards)} ${met?'m':'yd'}.`
        ];
        break;
      }
      default: throw Error('Unknown calculator.');
    }
    lines = lines.filter(Boolean);
    if (!Number.isFinite(purchase) || purchase < 0 || steps.concat(lines).some(s => s.includes('NaN'))) throw Error('Result exceeds supported range.');
    return {purchase,unit,steps,lines,details};
  }
  root.TwoCutBCalc = {calculate:calc};
  if (typeof module !== 'undefined' && module.exports) module.exports = {calculate:calc, frac16};
  if (!root.document) return;
  const form = root.document.getElementById('calculator');
  const result = root.document.getElementById('result');
  const dataEl = root.document.getElementById('tool-data');
  if (!form || !result || !dataEl) return;
  const data = JSON.parse(dataEl.textContent);
  const units = root.document.getElementById('system');
  const escape = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  // E2: fields that do not apply to the chosen option are hidden (not removed, so share links keep their positions)
  const MODES = {
    'cabinet-door-cut-list': {field: 'door_style', hide: {1: ['side_overlay_in', 'vertical_overlay_in']}},
    'french-drain-materials': {field: 'pipe_type', hide: {1: ['pipe_diameter_in', 'pipe_piece_ft', 'pipe_price_ft']}}
  }[data.id];
  function applyMode() {
    if (!MODES || !form.elements.namedItem(MODES.field)) return;
    const off = new Set(MODES.hide[Number(form.elements.namedItem(MODES.field).value)] || []);
    for (const keys of Object.values(MODES.hide)) for (const k of keys) {
      const el = form.elements.namedItem(k), lab = form.querySelector(`label[for="${k}"]`);
      if (el) el.style.display = off.has(k) ? 'none' : '';
      // the page's unit box (span.tc-u, site.js) sits right after the input; hide it with the field
      const box = el && el.nextElementSibling;
      if (box && box.classList.contains('tc-u')) box.style.display = off.has(k) ? 'none' : '';
      if (lab) lab.style.display = off.has(k) ? 'none' : '';
    }
  }
  function render() {
    applyMode();
    try {
      const fields = Object.fromEntries(data.fields.filter(f => form.elements.namedItem(f.key)).map(f => [f.key, {...f,value:form.elements.namedItem(f.key).value}]));
      const answer = calc(data.id, fields, units.value);
      result.innerHTML = `<h2>Material estimate</h2><p><strong>${escape(display(answer.purchase))} ${escape(answer.unit)}</strong></p>${answer.lines.map(l=>`<p class="tc-summary">${escape(prose(l))}</p>`).join('')}<ol>${answer.steps.map(s=>`<li>${escape(s)}</li>`).join('')}</ol>`;
    } catch (error) { result.innerHTML = `<h2>Check inputs</h2><p role="alert">${escape(error.message)}</p>`; }
  }
  function switchUnits() {
    const old = units.dataset.previous || 'us';
    const next = units.value;
    if (old !== next) data.fields.forEach(f => {
      const factor = factors[f.kind] || 1;
      const el = form.elements.namedItem(f.key);
      if (el && el.value && factor !== 1) el.value = String(round(Number(el.value)*(next==='metric'?1/factor:factor),6));
      const label = root.document.getElementById(`unit-${f.key}`);
      if (label) label.textContent = next === 'metric' ? (METRIC_LABEL[f.kind] || label.dataset.us || '') : (label.dataset.us || '');
    });
    units.dataset.previous = next; render();
  }
  // the page adds its unit boxes and the optional-fields fold after this script runs (and a share link or saved state may
  // already be in inset / stone-only mode), so re-hide when the form's children change; style changes are not observed
  if (MODES) new MutationObserver(applyMode).observe(form, {childList: true, subtree: true});
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  units.addEventListener('change', switchUnits);
  render();
})(typeof window !== 'undefined' ? window : globalThis);
