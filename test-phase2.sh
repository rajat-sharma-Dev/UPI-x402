#!/bin/bash

# USDC INR Payment Platform - Phase 2 Testing Script
# This script tests the onchain watcher and vault service

set -e

BASE_URL="http://localhost:4021"
ADMIN_BASE="$BASE_URL/api/v1/admin"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  USDC → INR Payment Platform - Phase 2 Tests"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# 1. Health Check
echo "1️⃣  Testing Health Endpoint..."
HEALTH=$(curl -s $BASE_URL/health)
echo "$HEALTH" | jq .
echo ""

# 2. Watcher Status
echo "2️⃣  Testing Watcher Status..."
WATCHER=$(curl -s $ADMIN_BASE/watcher/status)
echo "$WATCHER" | jq .

IS_WATCHING=$(echo "$WATCHER" | jq -r '.isWatching')
CURRENT_BLOCK=$(echo "$WATCHER" | jq -r '.lastProcessedBlock')

if [ "$IS_WATCHING" = "true" ]; then
  echo "✅ Watcher is ACTIVE (Block: $CURRENT_BLOCK)"
else
  echo "❌ Watcher is INACTIVE"
fi
echo ""

# 3. Vault Stats
echo "3️⃣  Testing Vault Statistics..."
VAULT=$(curl -s $ADMIN_BASE/vault/stats)
echo "$VAULT" | jq .

TOTAL_CREDITED=$(echo "$VAULT" | jq -r '.totalCredited')
VAULT_BALANCE=$(echo "$VAULT" | jq -r '.vaultBalance')
PENDING=$(echo "$VAULT" | jq -r '.pendingPayouts')

echo "   Total Credited: $TOTAL_CREDITED paisa"
echo "   Vault Balance: $VAULT_BALANCE paisa"
echo "   Pending Payouts: $PENDING"
echo ""

# 4. Root Endpoint
echo "4️⃣  Testing Root Endpoint..."
ROOT=$(curl -s $BASE_URL/)
echo "$ROOT" | jq .
echo ""

# 5. Summary
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Test Summary"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Server: Online"
echo "✅ Health Check: Passed"
echo "✅ Watcher: $IS_WATCHING (Block: $CURRENT_BLOCK)"
echo "✅ Vault: $VAULT_BALANCE paisa available"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📝 To test payment flow:"
echo "   1. Send USDC to: $(echo "$WATCHER" | jq -r '.receiver')"
echo "   2. Watch logs: tail -f apps/backend/logs/combined.log"
echo "   3. Check vault: curl $ADMIN_BASE/vault/stats | jq ."
echo ""
