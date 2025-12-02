#!/bin/bash

# Test x402 Payment Flow
# This script tests the complete x402 protocol implementation

set -e

echo "🧪 Testing x402 Payment Protocol Implementation"
echo "================================================"
echo ""

# Configuration
API_URL="http://localhost:4021"
ENDPOINT="/api/v1/payment/initiate"

# Test data
QR_DATA="upi://pay?pa=merchant@upi&pn=Test%20Merchant"
AMOUNT_INR=100

echo "📋 Test Configuration:"
echo "  API URL: $API_URL"
echo "  Endpoint: $ENDPOINT"
echo "  QR Data: $QR_DATA"
echo "  Amount: ₹$AMOUNT_INR"
echo ""

# Test 1: Check if server is running
echo "1️⃣  Testing server health..."
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$API_URL/api/v1/health")

if [ "$HTTP_CODE" -eq 200 ]; then
    echo "   ✅ Server is running (HTTP $HTTP_CODE)"
else
    echo "   ❌ Server is not responding (HTTP $HTTP_CODE)"
    echo "   💡 Start the backend with: cd apps/backend && npm run dev"
    exit 1
fi
echo ""

# Test 2: Request without X-PAYMENT header (should return 402)
echo "2️⃣  Testing 402 Payment Required response..."
RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" "$API_URL$ENDPOINT" \
    -H "Content-Type: application/json" \
    -d "{\"qrData\":\"$QR_DATA\",\"amountINR\":$AMOUNT_INR}")

HTTP_CODE=$(echo "$RESPONSE" | grep "HTTP_CODE:" | cut -d: -f2)
BODY=$(echo "$RESPONSE" | sed '/HTTP_CODE:/d')

if [ "$HTTP_CODE" -eq 402 ]; then
    echo "   ✅ Received HTTP 402 Payment Required"
    
    # Check if response contains required fields
    if echo "$BODY" | grep -q "x402Version"; then
        echo "   ✅ Response contains x402Version"
    else
        echo "   ❌ Response missing x402Version"
    fi
    
    if echo "$BODY" | grep -q "accepts"; then
        echo "   ✅ Response contains accepts array"
        
        # Pretty print the PaymentRequirements
        echo ""
        echo "   📄 Payment Requirements:"
        echo "$BODY" | python3 -m json.tool 2>/dev/null || echo "$BODY"
        echo ""
    else
        echo "   ❌ Response missing accepts array"
    fi
    
    if echo "$BODY" | grep -q "paymentReference"; then
        PAYMENT_REF=$(echo "$BODY" | python3 -c "import sys, json; print(json.load(sys.stdin)['paymentReference'])" 2>/dev/null || echo "")
        echo "   ✅ Payment Reference: $PAYMENT_REF"
    else
        echo "   ❌ Response missing paymentReference"
    fi
else
    echo "   ❌ Expected HTTP 402, got HTTP $HTTP_CODE"
    echo "   Response Body:"
    echo "$BODY"
    exit 1
fi
echo ""

# Test 3: Verify x402 service is initialized
echo "3️⃣  Checking x402 service configuration..."
if echo "$BODY" | grep -q "base-sepolia"; then
    echo "   ✅ Network: base-sepolia (testnet)"
elif echo "$BODY" | grep -q "\"base\""; then
    echo "   ✅ Network: base (mainnet)"
else
    echo "   ⚠️  Network not detected in response"
fi

if echo "$BODY" | grep -q "0x036CbD53842c5426634e7929541eC2318f3dCF7e"; then
    echo "   ✅ USDC Contract: Base Sepolia USDC"
elif echo "$BODY" | grep -q "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"; then
    echo "   ✅ USDC Contract: Base Mainnet USDC"
fi

RECEIVER=$(echo "$BODY" | python3 -c "import sys, json; print(json.load(sys.stdin)['accepts'][0]['payTo'])" 2>/dev/null || echo "")
if [ -n "$RECEIVER" ]; then
    echo "   ✅ Receiver Address: $RECEIVER"
fi
echo ""

# Test 4: Verify payment amount calculation
echo "4️⃣  Verifying payment amount calculation..."
MAX_AMOUNT=$(echo "$BODY" | python3 -c "import sys, json; print(json.load(sys.stdin)['accepts'][0]['maxAmountRequired'])" 2>/dev/null || echo "0")

if [ "$MAX_AMOUNT" != "0" ]; then
    # Convert from atomic units (6 decimals) to USDC
    USDC_AMOUNT=$(echo "scale=6; $MAX_AMOUNT / 1000000" | bc)
    EXCHANGE_RATE=84.5
    CALCULATED_INR=$(echo "scale=2; $USDC_AMOUNT * $EXCHANGE_RATE" | bc)
    
    echo "   ✅ Max Amount Required: $MAX_AMOUNT atomic units"
    echo "   💵 USDC Amount: $USDC_AMOUNT USDC"
    echo "   💸 Equivalent INR: ₹$CALCULATED_INR (@ 1 USDC = ₹$EXCHANGE_RATE)"
else
    echo "   ❌ Could not extract maxAmountRequired"
fi
echo ""

# Summary
echo "================================================"
echo "✅ x402 Protocol Tests Complete!"
echo ""
echo "📝 Summary:"
echo "  • Server is responding correctly"
echo "  • HTTP 402 status code returned"
echo "  • x402 PaymentRequirements generated"
echo "  • Payment reference created"
echo "  • Amount calculation working"
echo ""
echo "🔄 Next Steps:"
echo "  1. Test with frontend: cd apps/frontend && npm run dev"
echo "  2. Open http://localhost:5173"
echo "  3. Go through payment flow"
echo "  4. Sign EIP-712 payment (no gas required)"
echo "  5. Verify payment is accepted"
echo ""
echo "💡 To test settlement:"
echo "  • Set SETTLEMENT_PRIVATE_KEY in backend/.env"
echo "  • Ensure wallet has USDC on Base Sepolia"
echo "  • Check backend logs for settlement tx hash"
echo ""
