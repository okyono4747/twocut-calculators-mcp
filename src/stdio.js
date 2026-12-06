#!/usr/bin/env node
// REVENUE_EXECUTION.md: stdio transport for the same server (used by Glama's mcp-proxy and local MCP clients).
// Reads newline-delimited JSON-RPC from stdin, answers through the Worker's own fetch handler, writes one line per reply.
import readline from 'node:readline';
import worker from './index.js';

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
let queue = Promise.resolve();
rl.on('line', line => {
  if (!line.trim()) return;
  queue = queue.then(async () => {
    const res = await worker.fetch(new Request('http://local/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: line }));
    if (res.status === 202) return;
    const text = await res.text();
    if (text) process.stdout.write(JSON.stringify(JSON.parse(text)) + '\n');
  }).catch(e => process.stderr.write(`stdio error: ${e && e.message}\n`));
});
// stdin closed: let pending replies finish and stdout drain; the process then exits on its own.
