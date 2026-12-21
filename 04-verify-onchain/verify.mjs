// Check a ChainMemory record straight on the chain, without the ChainMemory API
// and without any key. Node.js 18+, no dependencies.
//
//   node verify.mjs <chain_memory_id>
//
// It calls getMemory(id) on the memory contract through the public JSON-RPC,
// decodes the answer by hand, and then compares it with the public API record.
// If both agree, the API is telling you the same thing the chain says.

const RPC = 'https://rpc.chainmemory.ai';
const API = 'https://api.chainmemory.ai';
const CONTRACT = '0xE84224e2660fd620aA6d09522718Ae0e5cF33F7d';
const GET_MEMORY = '0x2257406e'; // first 4 bytes of keccak256("getMemory(uint256)")

const id = Number(process.argv[2]);
if (!Number.isInteger(id) || id < 1) {
  console.log('usage: node verify.mjs <chain_memory_id>');
  process.exit(1);
}

async function rpc(method, params) {
  const r = await fetch(RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}

const chainId = parseInt(await rpc('eth_chainId', []), 16);
const data = GET_MEMORY + id.toString(16).padStart(64, '0');
const raw = (await rpc('eth_call', [{ to: CONTRACT, data }, 'latest'])).slice(2);
if (raw.length < 64 * 9) throw new Error(`memory ${id} not found on-chain`);
const word = i => raw.slice(i * 64, (i + 1) * 64);
const num = i => Number(BigInt('0x' + word(i)));

const chain = {
  memory_id: num(0),
  ai_id: num(1),
  summary_length: num(4),
  event_hash: '0x' + word(5),
  timestamp: num(6),
  importance: num(7),
  is_sealed: num(8) !== 0,
  encrypted_summary_size: num(num(3) / 32), // dynamic bytes: offset, then length
};

if (chain.memory_id !== id) {
  console.log(`memory ${id} does not exist on-chain (yet). New memories take about 30-40 s to be anchored.`);
  process.exit(1);
}

console.log(`chain id ${chainId}, contract ${CONTRACT}`);
console.log('on-chain record (read from the RPC, not from the API):');
for (const [k, v] of Object.entries(chain)) console.log(`  ${k.padEnd(24)} ${v}`);
console.log(`  ${'date'.padEnd(24)} ${new Date(chain.timestamp * 1000).toISOString()}`);

const api = await (await fetch(`${API}/v1/memory/${id}/verify`)).json();
const keys = ['memory_id', 'ai_id', 'event_hash', 'timestamp', 'importance', 'is_sealed', 'summary_length', 'encrypted_summary_size'];
const diff = keys.filter(k => String(api[k]).toLowerCase() !== String(chain[k]).toLowerCase());
console.log(diff.length ? `API and chain DISAGREE on: ${diff.join(', ')}` : 'API and chain agree on every field.');
console.log('The content itself is stored encrypted and is not shown here.');
