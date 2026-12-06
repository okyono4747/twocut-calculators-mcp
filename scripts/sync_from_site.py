#!/usr/bin/env python3
"""REVENUE_EXECUTION.md: discovery channel for twocutweb.com calculators.
Copy the site's calculator engines (read-only source: ../tool_sites/v2/widgets) into src/vendor/
and generate src/tools.json (input schemas, defaults, select options, units, page URLs).
Never writes inside tool_sites/v2."""
import hashlib, json, re, shutil, warnings
from pathlib import Path
warnings.filterwarnings('ignore')
from bs4 import BeautifulSoup

HERE = Path(__file__).resolve().parent.parent
W = HERE.parent / 'tool_sites' / 'v2' / 'widgets'
VENDOR = HERE / 'src' / 'vendor'
BASE = 'https://twocutweb.com/tools/'

# slug -> (tool name, short description). Tools not listed are not exposed.
FIELD_TOOLS = {
    'concrete-slab-calculator': ('concrete_slab', 'Concrete slab volume (ft³/yd³) and bags of bagged concrete mix to buy, rectangle or round slab.'),
    'paver-patio-calculator': ('paver_patio', 'Pavers, packs, gravel base, bedding sand and edge restraint for a rectangular, round or L-shaped patio.'),
    'mulch-bag-calculator': ('mulch', 'Bags of mulch for a bed of given size and depth.'),
    'gravel-tonnage-calculator': ('gravel', 'Gravel volume and tons for an area and depth.'),
    'topsoil-cubic-yard-calculator': ('topsoil', 'Topsoil cubic yards for an area and depth, with optional bulk price.'),
    'brick-wall-calculator': ('brick_wall', 'Bricks for a wall area, by brick size and mortar joint.'),
    'roofing-shingle-bundle-calculator': ('roofing_shingles', 'Roofing squares and shingle bundles for a roof area.'),
    'post-hole-concrete-calculator': ('post_hole_concrete', 'Concrete bags to set fence or deck posts in holes.'),
    'concrete-block-wall-calculator': ('concrete_block_wall', 'Concrete (CMU) blocks for a wall.'),
    'retaining-wall-block-calculator': ('retaining_wall_blocks', 'Retaining wall blocks for a wall.'),
    'drywall-sheet-calculator': ('drywall_sheets', 'Drywall sheets for walls or a whole room.'),
    'paint-gallon-calculator': ('paint_gallons', 'Gallons of paint for walls or a room.'),
    'flooring-carton-calculator': ('flooring_cartons', 'Flooring cartons/boxes for one or more rooms.'),
    'insulation-batt-calculator': ('insulation_batts', 'Insulation batts for a wall or ceiling area.'),
    'tile-count-calculator': ('tile_count', 'Tiles and boxes for an area, straight or diagonal layout.'),
    'stair-stringer-calculator': ('stair_stringer', 'Stair rise/run, step count and stringer length.'),
    'sod-roll-calculator': ('sod_rolls', 'Sod rolls and pallets for lawn zones.'),
    'board-foot-calculator': ('board_feet', 'Board feet of lumber for one or more rows of boards.'),
    'wall-stud-framing-calculator': ('wall_studs', 'Studs and plates for wall framing.'),
    'rebar-grid-calculator': ('rebar_grid', 'Rebar bars for a slab grid.'),
    'cabinet-door-cut-list': ('cabinet_door_cut_list', 'Cabinet door rail/stile/panel cut sizes.'),
    'chain-link-fence-bill': ('chain_link_fence', 'Chain link fence bill of materials: mesh rolls, posts, rail, ties, concrete.'),
    'curtain-fabric-yardage': ('curtain_fabric', 'Curtain fabric yardage for panels.'),
    'drop-ceiling-grid-materials': ('drop_ceiling_grid', 'Drop (suspended) ceiling grid parts and tiles.'),
    'french-drain-materials': ('french_drain', 'French drain gravel, pipe and fabric.'),
    'carpet-roll-yardage': ('carpet_roll', 'Carpet yardage from roll width.'),
    'caulk-cartridges': ('caulk_cartridges', 'Caulk cartridges for joint length and size.'),
    'grout': ('grout', 'Grout quantity for a tiled area by tile and joint size.'),
    'metal-roof-panel-count': ('metal_roof_panels', 'Metal roof panels for a roof plane.'),
    'self-leveling-underlayment-bags': ('self_leveling_underlayment', 'Self-leveling underlayment bags for area and depth.'),
    'thinset-mortar-bags': ('thinset_mortar', 'Thinset mortar bags for a tile area.'),
}


def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def text(el): return re.sub(r'\s+', ' ', el.get_text(' ', strip=True)).strip() if el else ''


def engine_kind(calc):
    s = Path(calc).read_text()
    if 'function calc(id, input' in s: return 'b'
    if 'function calculate(id, raw, system)' in s: return 'c'
    if 'function calculate(id, input, system' in s: return 'a'
    raise SystemExit('unknown engine ' + str(calc))


def main():
    VENDOR.mkdir(parents=True, exist_ok=True)
    for f in VENDOR.glob('*.*js'): f.unlink()
    tools, engines = [], {}

    def vendor(calc):
        h = sha(calc)
        if h not in engines:
            engines[h] = f'engine_{h[:12]}.cjs'
            shutil.copyfile(calc, VENDOR / engines[h])
        return h, engines[h]

    for slug, (name, desc) in FIELD_TOOLS.items():
        d = W / slug
        h, vend = vendor(d / 'calc.js')
        data = json.loads(re.search(r'<script[^>]*id="tool-data"[^>]*>(.*?)</script>', (d / 'data.html').read_text(), re.S).group(1))
        meta = json.loads((d / 'widget.json').read_text())
        soup = BeautifulSoup((d / 'widget.html').read_text(), 'html.parser')
        panel = soup.find(id='tc-panel-main') or soup
        fields = []
        for f in data['fields']:
            el = panel.find(attrs={'name': f['key']})
            if el is None: raise SystemExit(f'{slug}: no element for {f["key"]}')
            lab = panel.find('label', attrs={'for': f['key']})
            unit_el = lab.find('span') if lab else None
            us = metric = ''
            if unit_el is not None:
                us = unit_el.get('data-unit-us', text(unit_el)); metric = unit_el.get('data-unit-metric', '')
            label = text(lab)
            ut = text(unit_el) if unit_el is not None else ''
            if ut and label.endswith(ut): label = label[: -len(ut)].strip()
            fd = {k: v for k, v in f.items() if k != 'label'}
            fd['label'] = f.get('label') or label
            if el.name == 'select':
                opts = el.find_all('option')
                sel = next((o.get('value') for o in opts if o.has_attr('selected')), opts[0].get('value'))
                fd.update(type='select', default=sel, options=[{'value': o.get('value'), 'label': text(o)} for o in opts])
            else:
                fd.update(type='number', default=el.get('value', ''))
            fd['unit_us'] = us; fd['unit_metric'] = metric
            fields.append(fd)
        tools.append({'name': name, 'slug': slug, 'engine': vend, 'engine_type': engine_kind(d / 'calc.js'), 'engine_id': data['id'],
                      'source_sha256': h, 'title': meta.get('name') or slug, 'description': desc, 'url': BASE + slug + '/', 'fields': fields})
    for slug in ('plywood', 'deck'):  # own engines with object input
        h, vend = vendor(W / slug / 'calc.js')
        tools.append({'name': slug, 'slug': slug, 'engine': vend, 'engine_type': slug, 'source_sha256': h, 'url': BASE + slug + '/'})
    (HERE / 'src' / 'tools.json').write_text(json.dumps(tools, indent=1, ensure_ascii=False))
    files = sorted(set(engines.values()))
    lines = ['// generated by scripts/sync_from_site.py — REVENUE_EXECUTION.md']
    lines += [f"import m{i} from './vendor/{v}';" for i, v in enumerate(files)]
    lines += ['export const ENGINES = {'] + [f"  '{v}': m{i}," for i, v in enumerate(files)] + ['};']
    (HERE / 'src' / 'engines.js').write_text('\n'.join(lines) + '\n')
    print(len(tools), 'tools,', len(files), 'engine files')


main()
