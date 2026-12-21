// ChainMemory from Node.js 18+, no dependencies.
//
//   export CHAINMEMORY_API_KEY=aic_...     (Windows: set CHAINMEMORY_API_KEY=aic_...)
//   node memory.mjs save "We chose PostgreSQL for the user DB"
//   node memory.mjs list
//   node memory.mjs search "which database"
//   node memory.mjs anchor 3               wait until memory_number 3 is on-chain, then verify it
//
// Optional: CHAINMEMORY_PROJECT (default "examples").
// Without CHAINMEMORY_API_KEY it reads .chainmemory.env from the current folder (01-quickstart creates it).

const API = 'https://api.chainmemory.ai';
const PROJECT = process.env.CHAINMEMORY_PROJECT || 'examples';

// Without CHAINMEMORY_API_KEY, use the key that 01-quickstart saved in .chainmemory.env
import { existsSync, readFileSync } from 'node:fs';
if (!process.env.CHAINMEMORY_API_KEY && existsSync('.chainmemory.env')) {
  for (const line of readFileSync('.chainmemory.env', 'utf8').split(/\r?\n/)) {
    const [k, ...v] = line.split('=');
    if (k === 'CHAINMEMORY_API_KEY') process.env.CHAINMEMORY_API_KEY = v.join('=');
  }
}

async function call(method, path, body, withKey = true) {
  const headers = { 'Content-Type': 'application/json' };
  if (withKey) {
    if (!process.env.CHAINMEMORY_API_KEY) throw new Error('Set CHAINMEMORY_API_KEY first (see 01-quickstart).');
    headers['x-api-key'] = process.env.CHAINMEMORY_API_KEY;
  }
  const r = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  if (r.status === 402) throw new Error('No AIC left for fees. Claim free AIC at https://faucet.chainmemory.ai (one claim every 72 hours per wallet and per IP address).');
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${text}`);
  return JSON.parse(text);
}

async function save(text) {
  const r = await call('POST', '/v1/memory', { summary: text, project: PROJECT, category: 'DECISION', importance: 5 });
  console.log(`saved: memory_number ${r.memory_number} (fee 0.001 AIC). It is anchored about 30-40 s later.`);
}

async function list() {
  const r = await call('GET', `/v1/memories/list?${new URLSearchParams({ project: PROJECT, limit: 20 })}`);
  for (const m of r.memories) {
    const state = m.synced_chain ? `on-chain #${m.chain_memory_id}` : 'pending anchor';
    console.log(`${String(m.memory_number).padStart(5)}  ${state.padEnd(18)}  ${(m.summary_preview || '').slice(0, 70)}`);
  }
  console.log(`${r.total_filtered ?? r.count} memories in project '${PROJECT}'`);
}

async function search(q) {
  const r = await call('GET', `/v1/memories/search?${new URLSearchParams({ q, limit: 5 })}`);
  for (const m of r.memories) console.log(`${(m._score ?? 0).toFixed(2)}  ${(m.summary || '').slice(0, 90)}`);
  if (!r.memories.length) console.log('no matches yet (a new memory may take a few seconds to become searchable)');
}

async function anchor(number) {
  for (let i = 0; i < 18; i++) {
    const r = await call('GET', `/v1/memories/list?${new URLSearchParams({ project: PROJECT, synced: 1, limit: 100 })}`);
    const m = r.memories.find(x => x.memory_number === number);
    if (m && m.chain_memory_id) {
      console.log(`anchored: chain_memory_id ${m.chain_memory_id}`);
      const pub = await call('GET', `/v1/memory/${m.chain_memory_id}/verify`, undefined, false);
      console.log(`public record event_hash: ${pub.event_hash}`);
      console.log(pub.event_hash.toLowerCase() === m.event_hash.toLowerCase() ? 'matches your memory' : 'DOES NOT MATCH your memory');
      return;
    }
    console.log('not anchored yet, waiting 10 s...');
    await new Promise(ok => setTimeout(ok, 10000));
  }
  throw new Error('not anchored after 3 minutes');
}

const [cmd, arg] = process.argv.slice(2);
const run = { save: () => save(arg), list, search: () => search(arg), anchor: () => anchor(Number(arg)) }[cmd];
if (!run || (cmd !== 'list' && !arg)) {
  console.log('usage: node memory.mjs save "text" | list | search "query" | anchor <memory_number>');
} else {
  run().catch(e => { console.error(e.message); process.exit(1); });
}
