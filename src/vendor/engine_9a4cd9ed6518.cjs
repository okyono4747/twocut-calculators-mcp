// REVENUE_EXECUTION.md: file-only calculator; no network, storage, or deployment.
(function () {
'use strict';
const DATA = {"sources":[{"id":"fpl-ch5","name":"USDA Forest Products Laboratory, Wood Handbook (FPL-GTR-282), Ch. 5","url":"https://research.fs.usda.gov/download/treesearch/62244.pdf"},{"id":"cwc-pb","name":"Canadian Wood Council: North American particleboard EPD (average density 709.79 kg/m³)","url":"https://cwc.ca/wp-content/uploads/2019/03/Particle-Board.pdf"},{"id":"marine-datasheet","name":"Chesapeake Light Craft: Okoume marine plywood (BS1088)","url":"https://clcboats.com/products/okoume-marine-plywood"},{"id":"apa","name":"APA — The Engineered Wood Association: plywood and OSB overview","url":"https://www.apawood.org/engineered-wood-products/plywood-osb/"},{"id":"apa-y510","name":"APA Y510 Plywood Design Specification, Table 1 (approximate weight, psf)","url":"https://law.resource.org/pub/us/cfr/ibr/inc/ansi/apa.y510.1997.pdf"},{"id":"lp-osb","name":"LP sub-flooring guide, Table 6 (OSB approximate weight, psf)","url":"https://pdf.lowes.com/productdocuments/1ff03d4b-57c7-4b4b-981c-39aa9bd11f06/12069001.pdf"},{"id":"medite","name":"Roseburg Medite MDF product data","url":"https://www.buildsite.com/pdf/roseburg/Medite-MDF-Product-Data-2253208.pdf"},{"id":"cpa-storage","name":"Composite Panel Association: Storage and Handling of Particleboard and MDF","url":"https://www.compositepanel.org/wp-content/uploads/23-CPA-0071_Print_Technical-Bulletin_3_Storage-and-Handling_Final.pdf"}],"materials":[{"id":"softwood","name":"Softwood plywood (US construction, APA model)","short":"Softwood plywood","density":564,"min":460,"max":700,"source":"apa-y510","note":"Matches APA's 2.2 lb/ft² for 3/4 in panels."},{"id":"hardwood","name":"Hardwood plywood (birch-core model)","short":"Hardwood plywood","density":680,"min":630,"max":730,"source":"fpl-ch5","note":"Near solid yellow birch at 12% moisture (USDA Wood Handbook: 694 kg/m³)."},{"id":"osb","name":"OSB","short":"OSB","density":640,"min":615,"max":705,"source":"lp-osb","note":"Matches LP's 2.5 lb/ft² for 3/4 in aspen OSB.","note_at":0.01905},{"id":"mdf","name":"MDF (standard, uncoated)","short":"MDF","density":750,"min":700,"max":800,"source":"medite","note":"Roseburg Medite lists 721–753 kg/m³ at 3/4 in.","note_at":0.01905},{"id":"particleboard","name":"Particleboard (uncoated)","short":"Particleboard","density":710,"min":600,"max":780,"source":"cwc-pb","note":"North American average (Canadian Wood Council)."},{"id":"marine","name":"Marine plywood (Okoume model)","short":"Marine plywood","density":500,"min":450,"max":550,"source":"marine-datasheet","note":"Chesapeake Light Craft's BS1088 sheet weights work out to about 525–535 kg/m³."}]};
const materials = Object.fromEntries(DATA.materials.map(m => [m.id, m]));
const LB_PER_KG = 1 / 0.45359237;
function positive(value, name) {
  const str = String(value).trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(str)) throw new Error(`${name} must be a positive number.`);
  const n = Number(str);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`${name} must be a positive number.`);
  return n;
}
function parseThickness(value, unit = 'in') {
  if (!['in', 'mm'].includes(unit)) throw new Error('Choose inches or millimeters for thickness.');
  const s = String(value).trim();
  let n;
  const f = /^(?:(\d+)\s+)?(\d+)\/(\d+)$/.exec(s);
  if (f) {
    if (!Number(f[3])) throw new Error('Thickness fraction cannot divide by zero.');
    n = Number(f[1] || 0) + Number(f[2]) / Number(f[3]);
    if (!(n > 0)) throw new Error('Thickness must be positive.');
  } else n = positive(s, 'Thickness');
  const meters = n * (unit === 'in' ? .0254 : .001);
  if (meters > .1) throw new Error('Enter a sheet thickness of 100 mm (3.937 in) or less.');
  return meters;
}
function calculate(input = {}) {
  const m = materials[input.material || 'softwood'];
  if (!m) throw new Error('Choose a supported material.');
  const unit = input.sizeUnit || 'ft';
  if (!['ft', 'in', 'mm'].includes(unit)) throw new Error('Choose feet, inches, or millimeters for sheet size.');
  const factor = {ft: .3048, in: .0254, mm: .001}[unit];
  const widthM = positive(input.width ?? 4, 'Width') * factor;
  const lengthM = positive(input.length ?? 8, 'Length') * factor;
  if (widthM > 10 || lengthM > 20) throw new Error('Sheet size is limited to 10 m wide and 20 m long.');
  const count = positive(input.count ?? 1, 'Sheet count');
  if (!Number.isSafeInteger(count) || count > 10000) throw new Error('Sheet count must be a whole number from 1 to 10,000.');
  const thicknessM = parseThickness(input.thickness ?? '3/4', input.thicknessUnit || 'in');
  const areaM2 = widthM * lengthM;
  const areaFt2 = areaM2 / (.3048 * .3048);
  const volumeM3 = areaM2 * thicknessM;
  const sheetKg = volumeM3 * m.density, minKg = volumeM3 * m.min, maxKg = volumeM3 * m.max;
  const totalKg = sheetKg * count, totalLb = totalKg * LB_PER_KG;
  return {material:m.id,widthM,lengthM,thicknessM,count,areaM2,areaFt2,volumeM3,
    sheetKg,sheetLb:sheetKg*LB_PER_KG,minKg,maxKg,minLb:minKg*LB_PER_KG,maxLb:maxKg*LB_PER_KG,
    totalKg,totalLb,totalMinKg:minKg*count,totalMaxKg:maxKg*count,totalMinLb:minKg*count*LB_PER_KG,totalMaxLb:maxKg*count*LB_PER_KG,
    lbPerFt2:sheetKg*LB_PER_KG/areaFt2,kgPerM2:sheetKg/areaM2,
    payload:[1000,1500,2000].map(capacity=>({capacity,percent:totalLb/capacity*100,remaining:capacity-totalLb,over:totalLb>capacity}))};
}
const fmt = n => n.toLocaleString('en-US', {minimumFractionDigits:1,maximumFractionDigits:1});
function init(doc, win) {
  const $ = id => doc.getElementById(id);
  if (!$('calculator')) return;
  const form = $('calculator');
  const thicknessLists = {in:['1/4','3/8','1/2','5/8','3/4','1 1/8'],mm:['3','6','9','12','15','18','25']};
  function setThicknessOptions(selected) {
    $('thickness').replaceChildren(...thicknessLists[$('thickness-unit').value].map(v=> {
      const o = doc.createElement('option');o.value=v;o.textContent=v + ($('thickness-unit').value==='in'?' in':' mm');return o;
    }));
    if (selected && !thicknessLists[$('thickness-unit').value].includes(selected)) {
      const option = doc.createElement('option');
      option.value = selected; option.textContent = selected + ($('thickness-unit').value === 'in' ? ' in' : ' mm');
      $('thickness').append(option);
    }
    $('thickness').value=selected || ($('thickness-unit').value==='mm'?'18':'3/4');
  }
  function syncSize() {
    const custom = $('size').value === 'custom';
    $('custom-size').hidden=!custom;
    for (const id of ['width','length','size-unit']) $(id).disabled=!custom;
  }
  function inputs() {
    let width=$('width').value,length=$('length').value,sizeUnit=$('size-unit').value;
    if ($('size').value!=='custom') { [width,length]=$('size').value.split('x');sizeUnit='ft'; }
    return {material:$('material').value,thickness:$('thickness').value,thicknessUnit:$('thickness-unit').value,width,length,sizeUnit,count:$('count').value};
  }
  function update() {
    const error=$('calc-error');error.textContent='';
    for (const id of ['count','width','length']) $(id).removeAttribute('aria-invalid');
    try {
      const r=calculate(inputs()),m=materials[r.material];
      $('results').hidden=false;
      const metric=$('thickness-unit').value==='mm' || ($('size').value==='custom' && $('size-unit').value==='mm');
      $('sheet-lb').textContent=metric?fmt(r.sheetKg)+' kg':fmt(r.sheetLb)+' lb';$('sheet-kg').textContent=metric?'':fmt(r.sheetKg)+' kg';
      $('sheet-range').textContent=metric?`Density range: ${fmt(r.minKg)}–${fmt(r.maxKg)} kg`:`Density range: ${fmt(r.minLb)}–${fmt(r.maxLb)} lb / ${fmt(r.minKg)}–${fmt(r.maxKg)} kg`;
      $('total-lb').textContent=metric?fmt(r.totalKg)+' kg':fmt(r.totalLb)+' lb';$('total-kg').textContent=metric?'':fmt(r.totalKg)+' kg';
      $('total-range').textContent=metric?`Density range: ${fmt(r.totalMinKg)}–${fmt(r.totalMaxKg)} kg`:`Density range: ${fmt(r.totalMinLb)}–${fmt(r.totalMaxLb)} lb / ${fmt(r.totalMinKg)}–${fmt(r.totalMaxKg)} kg`;
      $('per-area').textContent=metric?fmt(r.kgPerM2)+' kg/m²':fmt(r.lbPerFt2)+' lb/ft²';$('metric-area').textContent=metric?'':fmt(r.kgPerM2)+' kg/m²';
      $('per-area').closest('.stat').querySelector('dt').textContent=metric?'Weight per square metre':'Weight per square foot';
      $('sheet-area').textContent=metric?fmt(r.areaM2)+' m²':fmt(r.areaFt2)+' ft²';$('metric-sheet-area').textContent=metric?'':fmt(r.areaM2)+' m²';
      const note=doc.querySelector('#results .payload-note');
      if(note)note.textContent=metric?"Reference values, not your truck's rated payload. Passengers and other cargo count too.":"Reference values, not your truck's rated payload. Passengers and other cargo count too.";
      $('density-note').textContent=`${m.name}: ${m.density} kg/m³ (range ${m.min}–${m.max}).${(!m.note_at||Math.abs(r.thicknessM-m.note_at)<1e-6)?' '+m.note:''}`;
      const mm=(x,d)=>(x*1000).toFixed(d).replace(/\.?0+$/,'');$('quantity-caption').textContent=`${r.count} sheet${r.count===1?'':'s'} · ${mm(r.thicknessM,2)} mm · ${Math.round(r.widthM*1000)} × ${Math.round(r.lengthM*1000)} mm`;
      $('total-lb').closest('.stat').hidden=r.count===1;
      $('payload-rows').replaceChildren(...r.payload.map(p=> {
        const tr=doc.createElement('tr');
        for(const [i,t] of [metric?fmt(p.capacity/LB_PER_KG)+' kg':Math.round(p.capacity).toLocaleString('en-US')+' lb',fmt(p.percent)+'%',metric?(p.over?`Over by ${fmt(-p.remaining/LB_PER_KG)} kg`:`${fmt(p.remaining/LB_PER_KG)} kg before other loads`):(p.over?`Over by ${fmt(-p.remaining)} lb`:`${Math.round(p.remaining).toLocaleString('en-US')} lb before other loads`)].entries()){
          const cell=doc.createElement(i===0?'th':'td');if(i===0)cell.setAttribute('scope','row');cell.textContent=t;tr.append(cell);
        }
        if(p.over)tr.className='status-over';return tr;
      }));
    } catch(e) {
      error.textContent=e.message;$('results').hidden=true;
      for(const id of ['count','width','length']) if(!$(id).disabled) $(id).setAttribute('aria-invalid','true');
    }
  }
  const params=new URLSearchParams(win.location.search);
  if(materials[params.get('material')])$('material').value=params.get('material');
  if(['mm','in'].includes(params.get('thicknessUnit')))$('thickness-unit').value=params.get('thicknessUnit');
  setThicknessOptions(thicknessLists[$('thickness-unit').value].includes(params.get('thickness'))?params.get('thickness'):null);
  if(['4x8','4x10','5x5','custom'].includes(params.get('size')))$('size').value=params.get('size');
  for(const id of ['width','length','count'])if(params.has(id))$(id).value=params.get(id);
  if(['ft','in','mm'].includes(params.get('sizeUnit')))$('size-unit').value=params.get('sizeUnit');
  syncSize();
  let previousThicknessUnit = $('thickness-unit').value;
  let previousSizeUnit = $('size-unit').value;
  // Decimal strings without exponent notation also satisfy the strict input parser.
  const convertedDecimal = value => Number(value.toPrecision(15)).toLocaleString('en-US', {useGrouping:false, maximumFractionDigits:20});
  $('thickness-unit').addEventListener('change',()=>{
    const meters = parseThickness($('thickness').value, previousThicknessUnit);
    setThicknessOptions(convertedDecimal(meters / ($('thickness-unit').value === 'in' ? .0254 : .001)));
    previousThicknessUnit = $('thickness-unit').value;
    update();
  });
  $('size-unit').addEventListener('change',()=>{
    const factors = {ft:.3048, in:.0254, mm:.001};
    for (const id of ['width','length']) {
      const field = $(id), raw = field.value.trim();
      if (/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) && Number(raw) > 0)
        field.value = convertedDecimal(Number(raw) * factors[previousSizeUnit] / factors[$('size-unit').value]);
    }
    previousSizeUnit = $('size-unit').value;
    update();
  });
  $('size').addEventListener('change',()=>{syncSize();update();});
  form.addEventListener('input',update);form.addEventListener('change',update);
  form.addEventListener('submit',e=>e.preventDefault());
  update();
}
const api={calculate,parseThickness,materials,LB_PER_KG,init};
if(typeof module!=='undefined' && module.exports)module.exports=api;
if(typeof document!=='undefined')init(document,window);
})();
