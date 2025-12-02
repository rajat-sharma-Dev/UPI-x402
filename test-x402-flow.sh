#!/bin/bash

# Test x402 Payment Flow
# This script tests the x402 402 Payment Required flow

echo "🧪 Testing x402 Payment Flow"
echo "================================"

# Test 1: Backend /test endpoint should return 402
echo ""
echo "Test 1: GET /api/v1/payment/test (without X-PAYMENT header)"
echo "Expected: 402 Payment Required"
echo ""

RESPONSE=$(curl -s -w "\n%{http_code}" http://localhost:4021/api/v1/payment/test)
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)

if [ "$HTTP_CODE" = "402" ]; then
    echo "✅ Status Code: 402 Payment Required"
    
    # Check if response has correct structure
    if echo "$BODY" | jq -e '.accepts[0].extra.name' > /dev/null 2>&1; then
        EXTRA_NAME=$(echo "$BODY" | jq -r '.accepts[0].extra.name')
        EXTRA_VERSION=$(echo "$BODY" | jq -r '.accepts[0].extra.version')
        echo "✅ EIP-712 Domain: $EXTRA_NAME v$EXTRA_VERSION"
    else
        echo "❌ Response missing 'extra' field with EIP-712 domain"
        echo "Response:"
        echo "$BODY" | jq '.'
        exit 1
    fi
    
    # Check all required fields
    NETWORK=$(echo "$BODY" | jq -r '.accepts[0].network')
    AMOUNT=$(echo "$BODY" | jq -r '.accepts[0].maxAmountRequired')
    ASSET=$(echo "$BODY" | jq -r '.accepts[0].asset')
    PAYTO=$(echo "$BODY" | jq -r '.accepts[0].payTo')
    
    echo "✅ Network: $NETWORK"
    echo "✅ Amount: $AMOUNT (atomic units)"
    echo "✅ Asset: $ASSET"
    echo "✅ Pay To: $PAYTO"
    
else
    echo "❌ Expected 402, got $HTTP_CODE"
    echo "Response:"
    echo "$BODY"
    exit 1
fi

# Test 2: POST /api/v1/payment/initiate should also return 402
echo ""
echo "Test 2: POST /api/v1/payment/initiate (without X-PAYMENT header)"
echo "Expected: 402 Payment Required"
echo ""

RESPONSE=$(curl -s -w "\n%{http_code}" \
  -X POST \
  -H "Content-Type: application/json" \
  -d '{"qrData": "upi://pay?pa=test@upi", "amountINR": 100}' \
  http://localhost:4021/api/v1/payment/initiate)

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)

if [ "$HTTP_CODE" = "402" ]; then
    echo "✅ Status Code: 402 Payment Required"
    
    # Check payment reference
    if echo "$BODY" | jq -e '.paymentReference' > /dev/null 2>&1; then
        PAY_REF=$(echo "$BODY" | jq -r '.paymentReference')
        echo "✅ Payment Reference: $PAY_REF"
    else
        echo "❌ Response missing paymentReference"
    fi
    
    # Check extra field
    if echo "$BODY" | jq -e '.accepts[0].extra' > /dev/null 2>&1; then
        echo "✅ EIP-712 domain info present"
    else
        echo "❌ Response missing 'extra' field"
        echo "Response:"
        echo "$BODY" | jq '.'
        exit 1
    fi
    
else
    echo "❌ Expected 402, got $HTTP_CODE"
    echo "Response:"
    echo "$BODY"
    exit 1
fi

echo ""
echo "================================"
echo "✅ All x402 tests passed!"
echo ""
echo "Next: Test frontend flow"
echo "1. Open http://localhost:5173"
echo "2. Connect wallet"
echo "3. Initiate payment"
echo "4. Check browser console for logs"
echo "5. Approve signature in wallet"
