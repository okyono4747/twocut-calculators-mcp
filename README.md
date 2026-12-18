# TwoCut Calculators MCP Server
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-okyono4747-twocut-calculators-mcp-e09414ee/badge.svg)](https://www.tensorblock.co/mcp/servers/github-okyono4747-twocut-calculators-mcp-e09414ee)


[![okyono4747/twocut-calculators-mcp MCP server](https://glama.ai/mcp/servers/okyono4747/twocut-calculators-mcp/badges/score.svg)](https://glama.ai/mcp/servers/okyono4747/twocut-calculators-mcp)

Free construction and DIY material calculators from **[TwoCut — twocutweb.com](https://twocutweb.com/tools/)**, available to AI agents as a remote **MCP server** and a plain **JSON API**.
Ask an agent "how many 80 lb bags of concrete for a 10×8 ft, 4 in slab?" and it gets the same answer, worked steps and link as the calculator on the site.

- MCP endpoint (Streamable HTTP, no auth): `https://mcp.twocutweb.com/mcp`
- JSON API: `https://mcp.twocutweb.com/api/<tool>?...` · tool list: [`/api`](https://mcp.twocutweb.com/api)
- Every result includes `calculator_url` (the interactive page with diagrams, sources and options) and a short `note`.
- Free. Inputs are used only to compute each result and are not stored. Results are estimates — check product labels and local codes.

## Connect

Server address (Streamable HTTP, no authentication, read-only, free):

```
https://mcp.twocutweb.com/mcp
```

Pick your client below.

### Claude Code

```bash
claude mcp add --transport http twocut https://mcp.twocutweb.com/mcp
```

### Claude (claude.ai / Claude Desktop)

- Find it in the Claude connector directory (community connector): https://claude.ai/directory/twocut-calculators
- Or add it as a custom connector: **Customize → Connectors → + Add → Add custom connector** → enter `https://mcp.twocutweb.com/mcp` → **Continue** → check the name → under **Sign-in method**, choose **No sign-in** (change it if Claude picked something else) → **Add**. On Team and Enterprise plans an Owner adds custom connectors in **Organization settings → Connectors**.

### ChatGPT

Following [OpenAI's connect guide](https://developers.openai.com/plugins/deploy/connect-chatgpt):

1. Open `chatgpt.com/plugins`, click **+**, then choose **Add custom MCP server**.
2. Enter a name and a short description.
3. Under **Connection**, choose a public endpoint and enter the server URL, including `/mcp`: `https://mcp.twocutweb.com/mcp`
4. Configure authentication (choose no authentication if offered).
5. Select **I understand and want to continue**, then **Create as a plugin**.

Depending on your account or workspace policy, adding a custom MCP server may not be available.

### Cursor

Deep link (open it on a machine with Cursor installed):

```
cursor://anysphere.cursor-deeplink/mcp/install?name=twocut&config=eyJ1cmwiOiJodHRwczovL21jcC50d29jdXR3ZWIuY29tL21jcCJ9
```

The `config` value is the Base64 encoding of `{"url":"https://mcp.twocutweb.com/mcp"}`.

Or add it by hand to `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "twocut": {
      "url": "https://mcp.twocutweb.com/mcp"
    }
  }
}
```

### VS Code (GitHub Copilot)

Add to `.mcp.json` in your workspace, or to `~/.copilot/mcp-config.json` for all workspaces ([VS Code MCP configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)):

```json
{
  "mcpServers": {
    "twocut": {
      "type": "http",
      "url": "https://mcp.twocutweb.com/mcp",
      "tools": ["*"]
    }
  }
}
```

### Local stdio (new in 1.1.0)

Run the server locally instead of using the hosted endpoint. Requires Node.js (tested with Node 18, 20, 22 and 24). It exposes the same 33 tools.

```bash
git clone https://github.com/okyono4747/twocut-calculators-mcp.git
cd twocut-calculators-mcp
node src/stdio.js
```

Example client configuration (replace the path with your clone's location):

```json
{
  "mcpServers": {
    "twocut": {
      "command": "node",
      "args": ["/path/to/twocut-calculators-mcp/src/stdio.js"]
    }
  }
}
```

### Discovery documents

- Server card: https://mcp.twocutweb.com/mcp/server-card
- AI catalog: https://mcp.twocutweb.com/.well-known/ai-catalog.json
- OpenAPI 3.1 spec: https://mcp.twocutweb.com/openapi.json (plain HTTP `GET /api/{tool}`)
- Developer page: https://twocutweb.com/tools/developers/
- Glama listing: https://glama.ai/mcp/connectors/io.github.okyono4747/twocut-calculators-mcp

## Privacy
We count how many times each tool is called (tool name, whether the call came through MCP or the JSON API, and the date only). We do not store the values you enter, your IP address, or anything that identifies you.
Details: https://mcp.twocutweb.com/privacy

## JSON API examples

```bash
curl "https://mcp.twocutweb.com/api/concrete_slab?length=10&width=8&depth=4"
curl "https://mcp.twocutweb.com/api/paver_patio?length=12&width=10&units=us"
curl "https://mcp.twocutweb.com/api/plywood?material=marine&thickness=1/2&count=10"
curl "https://mcp.twocutweb.com/api/mulch?units=metric&length=6&width=2.5&depth=7.5"
```

Response (shortened):
```json
{
 "tool": "concrete_slab",
 "headline": "49 bags",
 "summary": ["Ready-mix volume: 1.09 yd³ with waste (0.99 yd³ before waste)", "Bagged mix to carry: 3,920 lb in 80 lb bags"],
 "steps": ["Slab volume: 80 ft² × 4 in ÷ 12 = 26.67 ft³", "..."],
 "calculator_url": "https://twocutweb.com/tools/concrete-slab-calculator/",
 "note": "Estimate only: check product labels and local codes."
}
```

Units: field tools take `units=us` (feet, inches, ft², ft³) or `units=metric` (m, cm/mm, m², m³); each input's unit is in the tool's input schema. Inputs you leave out use the calculator page's defaults.

## Tools (33)

| Tool | What it calculates | Calculator page |
|---|---|---|
| `concrete_slab` | Concrete Slab Bag Calculator | [twocutweb.com/tools/concrete-slab-calculator/](https://twocutweb.com/tools/concrete-slab-calculator/) |
| `paver_patio` | Paver Patio Pack Calculator | [twocutweb.com/tools/paver-patio-calculator/](https://twocutweb.com/tools/paver-patio-calculator/) |
| `mulch` | Mulch Bag Calculator | [twocutweb.com/tools/mulch-bag-calculator/](https://twocutweb.com/tools/mulch-bag-calculator/) |
| `gravel` | Gravel Tonnage Calculator | [twocutweb.com/tools/gravel-tonnage-calculator/](https://twocutweb.com/tools/gravel-tonnage-calculator/) |
| `topsoil` | Topsoil Cubic Yard and Bag Calculator | [twocutweb.com/tools/topsoil-cubic-yard-calculator/](https://twocutweb.com/tools/topsoil-cubic-yard-calculator/) |
| `brick_wall` | Brick Wall and Mortar Bag Calculator | [twocutweb.com/tools/brick-wall-calculator/](https://twocutweb.com/tools/brick-wall-calculator/) |
| `roofing_shingles` | Roofing Shingle Bundle Calculator | [twocutweb.com/tools/roofing-shingle-bundle-calculator/](https://twocutweb.com/tools/roofing-shingle-bundle-calculator/) |
| `post_hole_concrete` | Post Hole Concrete Bag Calculator | [twocutweb.com/tools/post-hole-concrete-calculator/](https://twocutweb.com/tools/post-hole-concrete-calculator/) |
| `concrete_block_wall` | Concrete Block Wall and Mortar Bag Calculator | [twocutweb.com/tools/concrete-block-wall-calculator/](https://twocutweb.com/tools/concrete-block-wall-calculator/) |
| `retaining_wall_blocks` | Retaining Wall Block and Pallet Calculator | [twocutweb.com/tools/retaining-wall-block-calculator/](https://twocutweb.com/tools/retaining-wall-block-calculator/) |
| `drywall_sheets` | Drywall Sheet and Pack Calculator | [twocutweb.com/tools/drywall-sheet-calculator/](https://twocutweb.com/tools/drywall-sheet-calculator/) |
| `paint_gallons` | Wall Paint Can Calculator | [twocutweb.com/tools/paint-gallon-calculator/](https://twocutweb.com/tools/paint-gallon-calculator/) |
| `flooring_cartons` | Flooring Carton Calculator | [twocutweb.com/tools/flooring-carton-calculator/](https://twocutweb.com/tools/flooring-carton-calculator/) |
| `insulation_batts` | Insulation Batt Pack Calculator | [twocutweb.com/tools/insulation-batt-calculator/](https://twocutweb.com/tools/insulation-batt-calculator/) |
| `tile_count` | Tile Count and Box Calculator | [twocutweb.com/tools/tile-count-calculator/](https://twocutweb.com/tools/tile-count-calculator/) |
| `stair_stringer` | Stair Rise, Run and Stringer Geometry Calculator | [twocutweb.com/tools/stair-stringer-calculator/](https://twocutweb.com/tools/stair-stringer-calculator/) |
| `sod_rolls` | Sod Roll and Pallet Calculator | [twocutweb.com/tools/sod-roll-calculator/](https://twocutweb.com/tools/sod-roll-calculator/) |
| `board_feet` | Board Foot Lumber Calculator | [twocutweb.com/tools/board-foot-calculator/](https://twocutweb.com/tools/board-foot-calculator/) |
| `wall_studs` | Wall Stud Framing Calculator | [twocutweb.com/tools/wall-stud-framing-calculator/](https://twocutweb.com/tools/wall-stud-framing-calculator/) |
| `rebar_grid` | Rebar Grid Calculator | [twocutweb.com/tools/rebar-grid-calculator/](https://twocutweb.com/tools/rebar-grid-calculator/) |
| `cabinet_door_cut_list` | Cabinet Door Cut List Calculator | [twocutweb.com/tools/cabinet-door-cut-list/](https://twocutweb.com/tools/cabinet-door-cut-list/) |
| `chain_link_fence` | Chain Link Fence Material List Calculator | [twocutweb.com/tools/chain-link-fence-bill/](https://twocutweb.com/tools/chain-link-fence-bill/) |
| `curtain_fabric` | Curtain Fabric Yardage Calculator | [twocutweb.com/tools/curtain-fabric-yardage/](https://twocutweb.com/tools/curtain-fabric-yardage/) |
| `drop_ceiling_grid` | Drop Ceiling Grid Materials Calculator | [twocutweb.com/tools/drop-ceiling-grid-materials/](https://twocutweb.com/tools/drop-ceiling-grid-materials/) |
| `french_drain` | French Drain Materials Calculator | [twocutweb.com/tools/french-drain-materials/](https://twocutweb.com/tools/french-drain-materials/) |
| `carpet_roll` | Carpet Roll Yardage Calculator | [twocutweb.com/tools/carpet-roll-yardage/](https://twocutweb.com/tools/carpet-roll-yardage/) |
| `caulk_cartridges` | Caulk Cartridge Calculator | [twocutweb.com/tools/caulk-cartridges/](https://twocutweb.com/tools/caulk-cartridges/) |
| `grout` | Multi-Area Grout Package Planner | [twocutweb.com/tools/grout/](https://twocutweb.com/tools/grout/) |
| `metal_roof_panels` | Metal Roof Panel Count Calculator | [twocutweb.com/tools/metal-roof-panel-count/](https://twocutweb.com/tools/metal-roof-panel-count/) |
| `self_leveling_underlayment` | Self Leveling Underlayment Bags Calculator | [twocutweb.com/tools/self-leveling-underlayment-bags/](https://twocutweb.com/tools/self-leveling-underlayment-bags/) |
| `thinset_mortar` | Thinset Mortar Bags Calculator | [twocutweb.com/tools/thinset-mortar-bags/](https://twocutweb.com/tools/thinset-mortar-bags/) |
| `plywood` | Plywood, OSB, MDF & marine plywood sheet weight | [twocutweb.com/tools/plywood/](https://twocutweb.com/tools/plywood/) |
| `deck` | Deck boards, joists & screws | [twocutweb.com/tools/deck/](https://twocutweb.com/tools/deck/) |

## Try it on Glama

This server is listed on Glama: [glama.ai/mcp/servers/okyono4747/twocut-calculators-mcp](https://glama.ai/mcp/servers/okyono4747/twocut-calculators-mcp). There you can:

- browse the server's tools and check its quality score
- test the server online using [MCP Inspector](https://glama.ai/mcp/inspector)

## How it works

The Worker runs the **same JavaScript calculation engines** that power twocutweb.com (copied unchanged into `src/vendor/` by `scripts/sync_from_site.py`). `test/parity.mjs` checks every tool against the site's own engine and against headlines captured from the live calculator pages in a browser (880 checks, all passing at release).

```bash
npm run dev     # local Worker on :8799 (wrangler)
npm test        # parity check against a running Worker
npm run deploy  # Cloudflare Workers
```

## License

MIT — see [LICENSE](LICENSE). Calculator pages and content: © [TwoCut](https://twocutweb.com/).
