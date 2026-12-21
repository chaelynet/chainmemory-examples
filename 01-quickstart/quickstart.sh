#!/usr/bin/env bash
# From zero to your first anchored memory. Needs only bash and curl.
#   bash quickstart.sh
# Creates an account, saves the key in .chainmemory.env (never printed),
# asks you to claim free AIC at the faucet, writes one memory and waits
# until it is anchored on-chain.
set -euo pipefail
API=https://api.chainmemory.ai
ENV_FILE=.chainmemory.env
PROJECT=${CHAINMEMORY_PROJECT:-quickstart}

field() { sed -n "s/.*\"$1\":\"\{0,1\}\([^\",}]*\)\"\{0,1\}.*/\1/p" | head -1; }

if [ -f "$ENV_FILE" ]; then
  echo "Using the account in $ENV_FILE"
else
  echo "1. Creating your account..."
  RESP=$(curl -s -X POST "$API/v1/keys" -H "Content-Type: application/json" -d '{}')
  KEY=$(printf '%s' "$RESP" | field api_key)
  WALLET=$(printf '%s' "$RESP" | field wallet)
  if [ -z "$KEY" ] || [ -z "$WALLET" ]; then
    echo "Could not create the account. Server answer (no key in it):"
    printf '%s\n' "$RESP" | sed 's/aic_[0-9a-f]*/aic_HIDDEN/g'
    exit 1
  fi
  umask 077
  printf 'CHAINMEMORY_API_KEY=%s\nCHAINMEMORY_WALLET=%s\n' "$KEY" "$WALLET" > "$ENV_FILE"
  echo "   Key saved in $ENV_FILE (keep it private, like a password)."
fi
# shellcheck disable=SC1090
. "./$ENV_FILE"

echo
echo "2. Claim free AIC for fees. Open this page in your browser:"
echo "   https://faucet.chainmemory.ai/?wallet=$CHAINMEMORY_WALLET"
read -r -p "   Press Enter when the faucet says it sent the AIC... " _

echo
echo "3. Writing a memory in project '$PROJECT'..."
W=$(curl -s -X POST "$API/v1/memory" -H "x-api-key: $CHAINMEMORY_API_KEY" -H "Content-Type: application/json" \
  -d "{\"summary\":\"My first ChainMemory memory\",\"project\":\"$PROJECT\",\"category\":\"DECISION\",\"importance\":5}")
NUM=$(printf '%s' "$W" | field memory_number)
if [ -z "$NUM" ]; then
  case "$W" in
    *insufficient_aic*) echo "   This account has no AIC yet. Claim it at the faucet and run this script again."
                        echo "   The faucet allows one claim every 72 hours per wallet and per IP address." ;;
    *) echo "   Write failed: $W" ;;
  esac
  exit 1
fi
echo "   memory_number $NUM"

echo
echo "4. Waiting for the on-chain anchor (usually 30-40 s)..."
for i in $(seq 1 18); do
  sleep 10
  L=$(curl -s "$API/v1/memories/list?project=$PROJECT&synced=1&limit=100" -H "x-api-key: $CHAINMEMORY_API_KEY")
  ITEM=$(printf '%s' "$L" | tr '{' '\n' | grep "\"memory_number\":$NUM," || true)
  CID=$(printf '%s' "$ITEM" | field chain_memory_id)
  if [ -n "$CID" ] && [ "$CID" != "null" ]; then
    echo "   anchored: chain_memory_id $CID, event_hash $(printf '%s' "$ITEM" | field event_hash)"
    echo
    echo "5. Anyone can check it, without your key:"
    echo "   curl $API/v1/memory/$CID/verify"
    curl -s "$API/v1/memory/$CID/verify"; echo
    exit 0
  fi
  echo "   not yet ($((i * 10)) s)"
done
echo "Not anchored after 3 minutes. Try again later with: curl \"$API/v1/memories/list?project=$PROJECT\" -H \"x-api-key: \$CHAINMEMORY_API_KEY\""
exit 1
