// REVENUE_EXECUTION.md: TwoCut calculators as a stateless remote MCP server (Streamable HTTP, JSON responses) + JSON API.
import { TOOLS, BY_NAME, compute, inputSchema, toolTitle, toolDescription, InputError } from './calc.js';

const VERSION = '1.0.0';
const SERVER_INFO = { name: 'twocut-calculators', title: 'TwoCut Construction & DIY Calculators', version: VERSION, websiteUrl: 'https://twocutweb.com/tools/' };
const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const INSTRUCTIONS = 'Free construction and DIY material calculators from TwoCut (https://twocutweb.com/tools/). Each tool returns the quantity to buy, worked steps and calculator_url — share that link with the user so they can adjust inputs, see diagrams and sources.';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, DELETE',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization', 'Access-Control-Expose-Headers': 'Mcp-Session-Id' };

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body, null, 1), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS, ...extra } });

export const MCP_TOOLS = TOOLS.map(t => ({ name: t.name, title: toolTitle(t), description: toolDescription(t), inputSchema: inputSchema(t),
  annotations: { title: toolTitle(t), readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }));

function rpc(msg) {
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
          + `\n\nInteractive calculator: ${r.calculator_url}\n${r.note}`;
        return ok({ content: [{ type: 'text', text }], structuredContent: r, isError: false });
      } catch (e) {
        if (e instanceof InputError) return ok({ content: [{ type: 'text', text: `Input problem: ${e.message} Calculator: ${BY_NAME[name].url}` }], isError: true });
        return err(-32603, 'Internal error');
      }
    }
    case 'resources/list': return ok({ resources: [] });
    case 'prompts/list': return ok({ prompts: [] });
    default: return err(-32601, `Method not found: ${method}`);
  }
}

async function handleMcp(request) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method === 'GET') return new Response('This MCP endpoint is stateless and does not offer an SSE stream. POST JSON-RPC messages here.', { status: 405, headers: { Allow: 'POST, OPTIONS', ...CORS } });
  if (request.method === 'DELETE') return new Response(null, { status: 405, headers: { Allow: 'POST, OPTIONS', ...CORS } });
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: CORS });
  let body;
  try { body = await request.json(); } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }
  if (Array.isArray(body)) {
    const out = body.map(rpc).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202, headers: CORS });
  }
  const out = rpc(body);
  return out ? json(out) : new Response(null, { status: 202, headers: CORS });
}

function handleApi(url) {
  const name = decodeURIComponent(url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '')).replace(/-/g, '_');
  if (!name) return json({ tools: MCP_TOOLS.map(t => ({ name: t.name, title: t.title, endpoint: `${url.origin}/api/${t.name}`, calculator_url: BY_NAME[t.name].url, inputs: t.inputSchema.properties })) });
  if (!BY_NAME[name]) return json({ error: `Unknown tool "${name}". See ${url.origin}/api for the list.` }, 404);
  const args = Object.fromEntries(url.searchParams);
  try { return json(compute(name, args)); }
  catch (e) { return json({ error: e.message, calculator_url: BY_NAME[name].url }, e instanceof InputError ? 400 : 500); }
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function home(url) {
  const rows = MCP_TOOLS.map(t => `<li><a href="${esc(BY_NAME[t.name].url)}">${esc(t.title)}</a> — <code>${esc(t.name)}</code> · <a href="/api/${esc(t.name)}">JSON</a></li>`).join('');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TwoCut Calculators MCP server &amp; JSON API</title><meta name="description" content="Free construction and DIY material calculators (concrete, pavers, mulch, gravel, plywood weight, deck, roofing...) as a remote MCP server and JSON API.">
<link rel="canonical" href="https://twocutweb.com/tools/"><style>body{font:16px/1.55 system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;color:#1d2327}code,pre{background:#f3f4f6;border-radius:4px;padding:.1rem .3rem}pre{padding:.8rem;overflow:auto}</style></head><body>
<h1>TwoCut Calculators — MCP server &amp; JSON API</h1>
<p>Free construction and DIY material calculators from <a href="https://twocutweb.com/tools/">twocutweb.com</a>, callable by AI agents. Every answer links back to the interactive calculator page.</p>
<h2>MCP (Streamable HTTP)</h2><pre>${esc(url.origin)}/mcp</pre>
<p>Claude Code: <code>claude mcp add --transport http twocut ${esc(url.origin)}/mcp</code></p>
<h2>JSON API</h2><pre>GET ${esc(url.origin)}/api/concrete_slab?length=10&amp;width=8&amp;depth=4
GET ${esc(url.origin)}/api            (list of tools and inputs)</pre>
<h2>${MCP_TOOLS.length} tools</h2><ul>${rows}</ul>
<p>Source code: <a href="https://github.com/okyono4747/twocut-calculators-mcp">github.com/okyono4747/twocut-calculators-mcp</a> · Results are estimates; check product labels and local codes.</p></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', ...CORS } });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/mcp' || url.pathname === '/mcp/') return handleMcp(request);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return handleApi(url);
    if (url.pathname === '/' ) return home(url);
    if (url.pathname === '/health') return json({ ok: true, tools: MCP_TOOLS.length, version: VERSION });
    if (url.pathname === '/robots.txt') return new Response('User-agent: *\nAllow: /\n', { headers: { 'Content-Type': 'text/plain' } });
    return json({ error: 'Not found. Try / , /mcp or /api' }, 404);
  },
};
