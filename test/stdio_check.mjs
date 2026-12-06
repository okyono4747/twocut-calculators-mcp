// REVENUE_EXECUTION.md: CI check for the stdio entry point — initialize, tools/list (33 tools), one tools/call.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const p = spawn(process.execPath, [fileURLToPath(new URL('../src/stdio.js', import.meta.url))], { stdio: ['pipe', 'pipe', 'inherit'] });
const msgs = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'ci', version: '1' } } },
  { jsonrpc: '2.0', method: 'notifications/initialized' },
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'concrete_slab', arguments: { length: 10, width: 8, depth: 4 } } },
];
let out = '';
p.stdout.on('data', d => { out += d; });
p.on('close', () => {
  const r = Object.fromEntries(out.trim().split('\n').map(l => JSON.parse(l)).map(j => [j.id, j.result]));
  const fails = [];
  if (!r[1] || !r[1].serverInfo) fails.push('initialize');
  if (!r[2] || r[2].tools.length !== 33) fails.push(`tools/list ${r[2] && r[2].tools.length}`);
  if (!r[3] || r[3].isError || !/bags/.test(r[3].structuredContent.headline)) fails.push('tools/call');
  console.log(fails.length ? `FAIL ${fails.join(', ')}` : `OK version=${r[1].serverInfo.version} tools=${r[2].tools.length} call="${r[3].structuredContent.headline}"`);
  process.exit(fails.length ? 1 : 0);
});
p.stdin.end(msgs.map(m => JSON.stringify(m)).join('\n') + '\n');
