// REVENUE_EXECUTION.md: TwoCut calculators as a stateless remote MCP server (Streamable HTTP, JSON responses) + JSON API.
import { TOOLS, BY_NAME, compute, inputSchema, toolTitle, toolDescription, InputError } from './calc.js';

const VERSION = '1.1.1';
const SERVER_INFO = { name: 'twocut-calculators', title: 'TwoCut Construction & DIY Calculators', version: VERSION, websiteUrl: 'https://twocutweb.com/tools/' };
const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const INSTRUCTIONS = 'Construction and DIY material quantity calculators from TwoCut (https://twocutweb.com/tools/). Each tool returns the quantity to buy, worked steps and calculator_url, the matching interactive calculator page with input options, diagrams and sources.';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, DELETE',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization', 'Access-Control-Expose-Headers': 'Mcp-Session-Id' };

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body, null, 1), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS, ...extra } });

export const MCP_TOOLS = TOOLS.map(t => ({ name: t.name, title: toolTitle(t), description: toolDescription(t), inputSchema: inputSchema(t),
  annotations: { title: toolTitle(t), readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }));

function rpc(msg, counted = []) {
  const { id, method, params } = msg || {};
  const ok = result => ({ jsonrpc: '2.0', id, result });
  const err = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
  if (!msg || msg.jsonrpc !== '2.0' || typeof method !== 'string') return err(-32600, 'Invalid Request');
  const isNote = id === undefined;
  if (isNote) return null; // notifications (initialized, cancelled, ...) need no reply
  switch (method) {
    case 'initialize': {
      const asked = params && params.protocolVersion;
      return ok({ protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0], capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS });
    }
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: MCP_TOOLS });
    case 'tools/call': {
      const name = params && params.name;
      if (!BY_NAME[name]) return err(-32602, `Unknown tool: ${name}`);
      try {
        const r = compute(name, (params && params.arguments) || {});
        const text = [r.headline, ...(r.summary || [])].join('\n') + (r.steps && r.steps.length ? '\n\nSteps:\n' + r.steps.map((s, i) => `${i + 1}. ${s}`).join('\n') : '')
          + `\n\nCalculator page: ${r.calculator_url}\n${r.note}`;
        counted.push(name);
        return ok({ content: [{ type: 'text', text }], structuredContent: r, isError: false });
      } catch (e) {
        if (e instanceof InputError) return ok({ content: [{ type: 'text', text: `Input problem: ${e.message}` }], isError: true });
        return ok({ content: [{ type: 'text', text: `Could not calculate ${name} with these inputs. Check that every number is positive and in the units the input description gives, then try again.` }], isError: true });
      }
    }
    case 'resources/list': return ok({ resources: [] });
    case 'prompts/list': return ok({ prompts: [] });
    default: return err(-32601, `Method not found: ${method}`);
  }
}

async function handleMcp(request, env, ctx) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method === 'GET') return new Response('This MCP endpoint is stateless and does not offer an SSE stream. POST JSON-RPC messages here.', { status: 405, headers: { Allow: 'POST, OPTIONS', ...CORS } });
  if (request.method === 'DELETE') return new Response(null, { status: 405, headers: { Allow: 'POST, OPTIONS', ...CORS } });
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: CORS });
  let body;
  try { body = await request.json(); } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }
  const counted = [];
  if (Array.isArray(body)) {
    const out = body.map(m => rpc(m, counted)).filter(Boolean);
    for (const n of counted) countCall(env, ctx, n, 'mcp');
    return out.length ? json(out) : new Response(null, { status: 202, headers: CORS });
  }
  const out = rpc(body, counted);
  for (const n of counted) countCall(env, ctx, n, 'mcp');
  return out ? json(out) : new Response(null, { status: 202, headers: CORS });
}

function handleApi(url, env, ctx) {
  const name = decodeURIComponent(url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '')).replace(/-/g, '_');
  if (!name) return json({ tools: MCP_TOOLS.map(t => ({ name: t.name, title: t.title, endpoint: `${url.origin}/api/${t.name}`, calculator_url: BY_NAME[t.name].url, inputs: t.inputSchema.properties })) });
  if (!BY_NAME[name]) return json({ error: `Unknown tool "${name}". See ${url.origin}/api for the list.` }, 404);
  const args = Object.fromEntries(url.searchParams);
  try { const r = compute(name, args); countCall(env, ctx, name, 'api'); return json(r); }
  catch (e) { return json({ error: e.message, calculator_url: BY_NAME[name].url }, e instanceof InputError ? 400 : 500); }
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function home(url) {
  const rows = MCP_TOOLS.map(t => `<li><a href="${esc(BY_NAME[t.name].url)}">${esc(t.title)}</a> — <code>${esc(t.name)}</code> · <a href="/api/${esc(t.name)}">JSON</a></li>`).join('');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TwoCut Calculators MCP server &amp; JSON API</title><meta name="description" content="Free construction and DIY material calculators (concrete, pavers, mulch, gravel, plywood weight, deck, roofing...) as a remote MCP server and JSON API.">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="canonical" href="https://twocutweb.com/tools/"><style>body{font:16px/1.55 system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;color:#1d2327}code,pre{background:#f3f4f6;border-radius:4px;padding:.1rem .3rem}pre{padding:.8rem;overflow:auto}</style></head><body>
<h1>TwoCut Calculators — MCP server &amp; JSON API</h1>
<p>Free construction and DIY material calculators from <a href="https://twocutweb.com/tools/">twocutweb.com</a>, callable by AI agents. Each answer includes the matching interactive calculator page.</p>
<h2>MCP (Streamable HTTP)</h2><pre>${esc(url.origin)}/mcp</pre>
<p>Claude Code: <code>claude mcp add --transport http twocut ${esc(url.origin)}/mcp</code></p>
<p>Discovery: <a href="/mcp/server-card">server card</a> · <a href="/.well-known/ai-catalog.json">AI catalog</a> · <a href="/openapi.json">OpenAPI 3.1</a></p>
<h2>JSON API</h2><pre>GET ${esc(url.origin)}/api/concrete_slab?length=10&amp;width=8&amp;depth=4
GET ${esc(url.origin)}/api            (list of tools and inputs)</pre>
<h2>${MCP_TOOLS.length} tools</h2><ul>${rows}</ul>
<p>Also listed on Glama: <a href="https://glama.ai/mcp/connectors/io.github.okyono4747/twocut-calculators-mcp">glama.ai/mcp/connectors/io.github.okyono4747/twocut-calculators-mcp</a></p>
<p>Source code: <a href="https://github.com/okyono4747/twocut-calculators-mcp">github.com/okyono4747/twocut-calculators-mcp</a> · <a href="/privacy">Privacy policy</a> · Support: <a href="mailto:hello@twocutweb.com">hello@twocutweb.com</a> · Results are estimates; check product labels and local codes.</p></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', ...CORS } });
}

function privacy() {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Privacy policy — TwoCut Calculators MCP server &amp; JSON API</title><style>body{font:16px/1.55 system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;color:#1d2327}</style></head><body>
<h1>Privacy policy — TwoCut Calculators MCP server &amp; JSON API</h1>
<p>Last updated: 2026-12-09. This policy covers the remote MCP server at <code>https://mcp.twocutweb.com/mcp</code> and the JSON API at <code>https://mcp.twocutweb.com/api/</code>. The website twocutweb.com has its own <a href="https://twocutweb.com/privacy/">privacy notice</a>.</p>
<h2>Who operates it</h2><p>TwoCut, operated by 52 MALL, Republic of Korea. Contact: <a href="mailto:hello@twocutweb.com">hello@twocutweb.com</a>.</p>
<h2>What data the server receives</h2><ul>
<li>The name of the calculator tool and the inputs sent with the call (measurements, unit system and options such as material or thickness). Nothing else from your conversation with an AI assistant is sent to or requested by this server.</li>
<li>Standard request metadata that every web request carries (IP address, user agent, time), which our hosting provider Cloudflare processes to deliver and protect the service.</li></ul>
<p>There are no accounts, no sign-in, no cookies and no tracking or advertising code in MCP or API responses.</p>
<h2>How the data is used</h2>
<p>Inputs are used only to compute the result returned for that call. We do not store the inputs or the results.</p>
<p>The data is not used for advertising or model training. We do not build user profiles. There are no accounts and no cookies. Responses from the MCP server and the JSON API contain no tracking or ad code.</p>
<h2>Usage count</h2>
<p>Each successful tool call through MCP (tools/call) or the JSON API (GET /api/&lt;tool&gt;) adds 1 to a daily counter stored in a Cloudflare D1 database. Each counter row holds only the tool name, the channel (MCP or JSON API), the UTC date, and the count.</p>
<p>We count how many times each tool is called (tool name, whether the call came through MCP or the JSON API, and the date only). We do not store the values you enter, your IP address, or anything that identifies you.</p>
<h2>Sharing and retention</h2>
<p>We do not sell or share the data. Cloudflare, which hosts this service, processes standard request metadata (IP address, user agent, and time) to deliver and protect the service, under its own <a href="https://www.cloudflare.com/privacypolicy/">privacy policy</a>. We do not turn on Cloudflare Workers request logging.</p>
<h2>Changes and contact</h2><p>Changes to this policy are posted on this page with a new date. Questions or requests: <a href="mailto:hello@twocutweb.com">hello@twocutweb.com</a>.</p>
</body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', ...CORS } });
}

// Site favicon (same files as twocutweb.com/static) so directories show the TwoCut icon for this host.
const FAVICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#202521"/><path d="M16 18h19v6h-6v25h-7V24h-6z" fill="#f7f7f0"/><path d="m46 16-9 34h6l9-34z" fill="#ff9e52"/></svg>';
const FAVICON_ICO_B64 = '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';
const favicon = ico => ico
  ? new Response(Uint8Array.from(atob(FAVICON_ICO_B64), c => c.charCodeAt(0)), { headers: { 'Content-Type': 'image/x-icon', 'Cache-Control': 'public, max-age=86400' } })
  : new Response(FAVICON_SVG, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' } });


// ---------- discovery documents (SEP-2127 server card, AI catalog, OpenAPI, Glama claim) ----------
const ORIGIN = 'https://mcp.twocutweb.com';
const GLAMA_CLAIM = { $schema: 'https://glama.ai/mcp/schemas/connector.json', claim: 'glama_claim_7rQw-7TgYLbEemIYbteBl_rZZdlCSj-k' };
const CARD_DESC = '33 construction & DIY material calculators: concrete, pavers, mulch, gravel, plywood weight, deck.';
function serverCard() {
  return { $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json', name: 'io.github.okyono4747/twocut-calculators-mcp',
    title: SERVER_INFO.title, version: VERSION, description: CARD_DESC, websiteUrl: SERVER_INFO.websiteUrl,
    repository: { url: 'https://github.com/okyono4747/twocut-calculators-mcp', source: 'github' },
    remotes: [{ type: 'streamable-http', url: `${ORIGIN}/mcp`, supportedProtocolVersions: PROTOCOLS }] };
}
function aiCatalog() {
  return { specVersion: '1.0', entries: [{ identifier: 'urn:air:twocutweb.com:mcp:calculators', type: 'application/mcp-server-card+json', url: `${ORIGIN}/mcp/server-card`,
    name: SERVER_INFO.title, description: CARD_DESC }] };
}
function openapi() {
  const paths = {};
  for (const t of MCP_TOOLS) {
    const parameters = Object.entries(t.inputSchema.properties || {}).map(([name, sch]) => {
      const schema = sch.enum ? { type: 'string', enum: sch.enum, ...(sch.default !== undefined ? { default: sch.default } : {}) } : { type: sch.type || 'string' };
      return { name, in: 'query', required: false, description: sch.description, schema };
    });
    paths[`/api/${t.name}`] = { get: { operationId: t.name, summary: t.title, description: t.description, parameters,
      responses: { 200: { description: 'Calculation result', content: { 'application/json': { schema: { $ref: '#/components/schemas/Result' } } } },
        400: { description: 'Input problem', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } } } } };
  }
  return { openapi: '3.1.0', info: { title: 'TwoCut Calculators JSON API', version: VERSION, description: 'Free, read-only construction and DIY material calculators. No auth. Every result links to the matching interactive calculator on twocutweb.com. Same tools as the MCP server at ' + ORIGIN + '/mcp.',
      contact: { email: 'hello@twocutweb.com', url: 'https://twocutweb.com/tools/' }, license: { name: 'MIT', identifier: 'MIT' } },
    servers: [{ url: ORIGIN }], paths,
    components: { schemas: {
      Result: { type: 'object', properties: { tool: { type: 'string' }, headline: { type: 'string' }, summary: { type: 'array', items: { type: 'string' } }, steps: { type: 'array', items: { type: 'string' } }, inputs_used: { type: 'object' }, calculator_url: { type: 'string', format: 'uri' }, note: { type: 'string' } } },
      Error: { type: 'object', properties: { error: { type: 'string' }, calculator_url: { type: 'string', format: 'uri' } } } } } };
}
const CACHE = { 'Cache-Control': 'public, max-age=3600' };
async function etagged(request, body, type) {
  const text = JSON.stringify(body, null, 1);
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text)))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
  const etag = `"${hash}"`;
  const headers = { 'Content-Type': type, ...CORS, ...CACHE, ETag: etag };
  if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers });
  return new Response(text, { headers });
}

// Count-only usage metric (owner approved 2026-12-09): one D1 row per UTC day, tool and channel ('mcp' or 'api') holding a
// count. Only successful calls to a known tool name are counted. No inputs, results, IP or user agent are written.
// Fire-and-forget: a failed write (free-tier limit, outage) never affects the response. No env (stdio, tests) = no count.
function countCall(env, ctx, tool, transport) {
  if (!env || !env.COUNTS || !BY_NAME[tool]) return;
  const day = new Date().toISOString().slice(0, 10);
  const p = env.COUNTS.prepare('INSERT INTO calls (day, tool, transport, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT(day, tool, transport) DO UPDATE SET n = n + 1')
    .bind(day, tool, transport).run().catch(() => {});
  if (ctx && ctx.waitUntil) ctx.waitUntil(p);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'GET' && (url.pathname === '/mcp/.well-known/glama.json' || url.pathname === '/.well-known/glama.json')) return json(GLAMA_CLAIM);
    if (request.method === 'GET' && (url.pathname === '/mcp/server-card' || url.pathname === '/mcp/server-card/')) return etagged(request, serverCard(), 'application/mcp-server-card+json');
    if (request.method === 'GET' && url.pathname === '/.well-known/ai-catalog.json') return etagged(request, aiCatalog(), 'application/json');
    if (request.method === 'GET' && url.pathname === '/openapi.json') return etagged(request, openapi(), 'application/json');
    if (url.pathname === '/mcp' || url.pathname === '/mcp/') return handleMcp(request, env, ctx);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return handleApi(url, env, ctx);
    if (url.pathname === '/' ) return home(url);
    if (url.pathname === '/privacy' || url.pathname === '/privacy/') return privacy();
    if (url.pathname === '/favicon.ico') return favicon(true);
    if (url.pathname === '/favicon.svg') return favicon(false);
    if (url.pathname === '/health') return json({ ok: true, tools: MCP_TOOLS.length, version: VERSION });
    if (url.pathname === '/robots.txt') return new Response('User-agent: *\nAllow: /\n', { headers: { 'Content-Type': 'text/plain' } });
    return json({ error: 'Not found. Try / , /mcp or /api' }, 404);
  },
};
