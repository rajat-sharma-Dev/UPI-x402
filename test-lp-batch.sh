#!/bin/bash

# LP Batch Settlement Test Script
# Demonstrates the complete USDC → INR batch conversion flow

echo "🧪 LP Batch Settlement System Test"
echo "===================================="
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

API_BASE="http://localhost:4021/api/v1"

echo -e "${BLUE}📊 Initial State${NC}"
echo "----------------"

echo -e "\n1. Check current batch accumulation:"
curl -s "$API_BASE/admin/batch/stats" | jq '{
  currentBatch: .currentBatch,
  totalSettled: .totalSettled
}'

echo -e "\n2. Check available LP providers:"
curl -s "$API_BASE/admin/lp/providers" | jq '.'

echo -e "\n3. Check vault stats:"
curl -s "$API_BASE/admin/vault/stats" | jq '.'

echo -e "\n${YELLOW}💡 Current System Status:${NC}"
echo "   - Batch accumulation: Payments being added to queue"
echo "   - Trigger conditions: \$10,000 USDC OR 10 minutes"
echo "   - LP providers: 3 mock adapters ready"
echo ""

echo -e "${BLUE}🔄 Flow Explanation${NC}"
echo "-------------------"
cat << 'EOF'

When USDC arrives:
  1. OnchainWatcher detects transfer
  2. Creates Payment record
  3. Adds to current batch (accumulation)
  
When batch triggers ($10k or 10min):
  4. Request quotes from all LPs in parallel
  5. Compare quotes (select highest INR)
  6. Execute conversion with best LP
  7. Create Settlement record (status: PENDING)
  
When LP completes settlement (webhook):
  8. Update Settlement (status: INR_CREDITED)
  9. Credit vault with INR
  10. Ready for merchant payouts!

EOF

echo -e "${GREEN}✅ Test Complete${NC}"
echo ""
echo "To trigger a batch conversion manually:"
echo "  1. Send USDC to receiver address (triggers accumulation)"
echo "  2. Wait for batch to reach \$10k or 10 minutes"
echo "  3. Watch logs: tail -f apps/backend/logs/combined.log"
echo ""
echo "To monitor in real-time:"
echo "  watch -n 2 'curl -s $API_BASE/admin/batch/stats | jq'"
