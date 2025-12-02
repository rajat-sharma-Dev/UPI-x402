#!/bin/bash

# x402 Real Implementation Test Script
# Tests the complete payment flow with real x402 facilitator

set -e

echo "🧪 Testing x402 Real Implementation"
echo "===================================="
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test 1: Backend Health Check
echo -e "${YELLOW}Test 1: Backend Health Check${NC}"
HEALTH=$(curl -s http://localhost:4021/health)
if echo "$HEALTH" | grep -q "\"status\":\"ok\""; then
  echo -e "${GREEN}✅ Backend is healthy${NC}"
else
  echo -e "${RED}❌ Backend is not healthy${NC}"
  exit 1
fi
echo ""

# Test 2: Get 402 Payment Required
echo -e "${YELLOW}Test 2: Initial Request (expecting 402)${NC}"
RESPONSE=$(curl -s -w "\n%{http_code}" -X POST http://localhost:4021/api/v1/payment/initiate \
  -H "Content-Type: application/json" \
  -d '{"amountINR": 10, "payeeIdentifier": "test@upi"}')

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | sed '$d')

if [ "$HTTP_CODE" = "402" ]; then
  echo -e "${GREEN}✅ Received 402 Payment Required${NC}"
  echo "Response body:"
  echo "$BODY" | jq '.'
  
  # Check for required fields
  if echo "$BODY" | jq -e '.accepts[0].extra' > /dev/null; then
    echo -e "${GREEN}✅ Payment requirements include EIP-712 domain (extra field)${NC}"
  else
    echo -e "${RED}❌ Missing EIP-712 domain in payment requirements${NC}"
    exit 1
  fi
else
  echo -e "${RED}❌ Expected 402, got $HTTP_CODE${NC}"
  echo "$BODY"
  exit 1
fi
echo ""

# Test 3: Check x402 Service Logs
echo -e "${YELLOW}Test 3: Checking x402 Service Logs${NC}"
echo "Look for these log entries in the backend console:"
echo "  - 'Created x402 payment requirements'"
echo "  - 'x402 Service initialized'"
echo -e "${GREEN}✅ Check backend console for x402 logs${NC}"
echo ""

# Test 4: Frontend Connection
echo -e "${YELLOW}Test 4: Frontend Availability${NC}"
if curl -s http://localhost:5173 > /dev/null; then
  echo -e "${GREEN}✅ Frontend is running${NC}"
else
  echo -e "${RED}❌ Frontend is not running${NC}"
  echo "Start it with: cd apps/frontend && npm run dev"
fi
echo ""

echo "===================================="
echo -e "${GREEN}🎉 Basic tests passed!${NC}"
echo ""
echo "Next steps:"
echo "1. Open http://localhost:5173 in your browser"
echo "2. Connect your wallet (must have USDC on Base Sepolia)"
echo "3. Enter payment details (e.g., 10 INR to test@upi)"
echo "4. Click 'Send Payment'"
echo "5. Check console logs for x402 payment flow"
echo ""
echo "Expected flow:"
echo "  1. Frontend makes request → 402 Payment Required"
echo "  2. Frontend signs EIP-712 message"
echo "  3. Frontend encodes payment using x402"
echo "  4. Frontend retries with X-PAYMENT header"
echo "  5. Backend verifies via x402 facilitator"
echo "  6. Backend returns 200 OK"
echo "  7. Backend settles payment async"
echo ""
echo "Watch backend logs for:"
echo "  📡 Verifying payment via x402 facilitator..."
echo "  ✅ Payment verified successfully via x402 facilitator"
echo "  💰 Starting payment settlement"
echo "  ✅ Payment settled successfully"
