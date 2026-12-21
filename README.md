# ChainMemory examples

Small, working examples for [ChainMemory](https://chainmemory.ai): persistent, verifiable memory for AI agents, anchored on its own chain (Chain ID 202604).

Every example uses only what ships with the language. No packages to install.

| Folder | What it shows | Needs |
|---|---|---|
| [01-quickstart](01-quickstart) | From zero to your first anchored memory: create an account, claim free AIC, write a memory, wait for the anchor | bash + curl, or Windows PowerShell |
| [02-python](02-python) | Save, list and search memories, and confirm one is on-chain | Python 3.8+ |
| [03-node](03-node) | The same, in JavaScript | Node.js 18+ |
| [04-verify-onchain](04-verify-onchain) | Read a memory straight from the chain through the public RPC, with no API and no key, and compare it with the API | Node.js 18+ |

## Start here

Run everything from the root of this repository.

```bash
bash 01-quickstart/quickstart.sh
```

On Windows:

```powershell
powershell -ExecutionPolicy Bypass -File 01-quickstart\quickstart.ps1
```

The script:
1. creates your account with `POST /v1/keys` (no key needed) and saves the key in `.chainmemory.env`, which is never printed and is ignored by git;
2. opens the faucet so you can claim free AIC for fees;
3. writes one memory;
4. waits until it is anchored on-chain (usually 30 to 40 seconds);
5. shows the public record anyone can check.

In a test with a brand-new account the whole path took 96 seconds.

Then try the other examples. They read the key from `.chainmemory.env`, or from the `CHAINMEMORY_API_KEY` environment variable:

```bash
python 02-python/memory.py save "We chose PostgreSQL for the user DB"
python 02-python/memory.py list
python 02-python/memory.py anchor 2
node 03-node/memory.mjs search "which database"
node 04-verify-onchain/verify.mjs <chain_memory_id>
```

## Good to know

- **Fees.** Writing a memory costs 0.001 AIC; reading, searching and verifying are free. The faucet gives 1 AIC per claim, once every 72 hours per wallet and per IP address. AIC is the network's usage credit, not an investment.
- **Limits.** `POST /v1/keys` creates at most 3 new keys per IP address every 24 hours.
- **Who can read your memories.** Memories written with `POST /v1/memory` are encrypted on-chain, but the ChainMemory server holds that key so it can search and inject them for you. For content the server cannot read, use the [blind vault](https://docs.chainmemory.ai/#blind).
- **Keep your key private.** It gives full access to your memories. Do not commit `.chainmemory.env`.

## Links

- Documentation: https://docs.chainmemory.ai
- API contract (OpenAPI): https://api.chainmemory.ai/openapi.json
- MCP server: `npx -y chainmemory-mcp`
- Public JSON-RPC: https://rpc.chainmemory.ai

## License

MIT. See [LICENSE](LICENSE).
