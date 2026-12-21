"""ChainMemory from Python, standard library only (Python 3.8+).

    export CHAINMEMORY_API_KEY=aic_...     (Windows: set CHAINMEMORY_API_KEY=aic_...)
    python memory.py save "We chose PostgreSQL for the user DB"
    python memory.py list
    python memory.py search "which database"
    python memory.py anchor 3              # wait until memory_number 3 is on-chain, then verify it

Without CHAINMEMORY_API_KEY it reads .chainmemory.env from the current folder (01-quickstart creates it).

Optional: CHAINMEMORY_PROJECT (default "examples").
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

API = "https://api.chainmemory.ai"
PROJECT = os.environ.get("CHAINMEMORY_PROJECT", "examples")

# Without CHAINMEMORY_API_KEY, use the key that 01-quickstart saved in .chainmemory.env
if not os.environ.get("CHAINMEMORY_API_KEY") and os.path.exists(".chainmemory.env"):
    for line in open(".chainmemory.env", encoding="utf-8"):
        k, _, v = line.strip().partition("=")
        if k == "CHAINMEMORY_API_KEY":
            os.environ[k] = v


def call(method, path, body=None, key=True):
    headers = {"Content-Type": "application/json"}
    if key:
        api_key = os.environ.get("CHAINMEMORY_API_KEY")
        if not api_key:
            sys.exit("Set CHAINMEMORY_API_KEY first (see 01-quickstart).")
        headers["x-api-key"] = api_key
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")
        if e.code == 402:
            sys.exit("No AIC left for fees. Claim free AIC at https://faucet.chainmemory.ai "
                     "(one claim every 72 hours per wallet and per IP address).")
        sys.exit(f"HTTP {e.code}: {detail}")


def save(text):
    r = call("POST", "/v1/memory", {"summary": text, "project": PROJECT, "category": "DECISION", "importance": 5})
    print(f"saved: memory_number {r['memory_number']} (fee 0.001 AIC). It is anchored about 30-40 s later.")


def list_memories():
    q = urllib.parse.urlencode({"project": PROJECT, "limit": 20})
    r = call("GET", f"/v1/memories/list?{q}")
    for m in r["memories"]:
        state = f"on-chain #{m['chain_memory_id']}" if m.get("synced_chain") else "pending anchor"
        print(f"{m['memory_number']:>5}  {state:<18}  {(m.get('summary_preview') or '')[:70]}")
    print(f"{r.get('total_filtered', r['count'])} memories in project '{PROJECT}'")


def search(query):
    q = urllib.parse.urlencode({"q": query, "limit": 5})
    r = call("GET", f"/v1/memories/search?{q}")
    for m in r["memories"]:
        print(f"{m.get('_score', 0):.2f}  {(m.get('summary') or '')[:90]}")
    if not r["memories"]:
        print("no matches yet (a new memory may take a few seconds to become searchable)")


def anchor(number):
    for _ in range(18):
        q = urllib.parse.urlencode({"project": PROJECT, "synced": 1, "limit": 100})
        found = [m for m in call("GET", f"/v1/memories/list?{q}")["memories"] if m["memory_number"] == number]
        if found and found[0].get("chain_memory_id"):
            m = found[0]
            print(f"anchored: chain_memory_id {m['chain_memory_id']}")
            public = call("GET", f"/v1/memory/{m['chain_memory_id']}/verify", key=False)
            same = public["event_hash"].lower() == m["event_hash"].lower()
            print(f"public record event_hash: {public['event_hash']}")
            print("matches your memory" if same else "DOES NOT MATCH your memory")
            return
        print("not anchored yet, waiting 10 s...")
        time.sleep(10)
    sys.exit("not anchored after 3 minutes")


if __name__ == "__main__":
    cmd, arg = (sys.argv[1:] + [None, None])[:2]
    if cmd == "save" and arg:
        save(arg)
    elif cmd == "list":
        list_memories()
    elif cmd == "search" and arg:
        search(arg)
    elif cmd == "anchor" and arg:
        anchor(int(arg))
    else:
        print(__doc__)
