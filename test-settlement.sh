#!/bin/bash

# Test x402 Two-Step Settlement Flow
# 
# This script demonstrates the complete flow:
# 1. Payment signature verification (stores as PENDING)
# 2. On-chain settlement (after INR delivery)

echo "🧪 Testing x402 Two-Step Settlement Flow"
echo "=========================================="
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Backend URL
BACKEND_URL="http://localhost:4021/api/v1/payment"

# Get the latest payment ID from the database
echo -e "${BLUE}📋 Fetching latest PENDING payment...${NC}"
PAYMENT_ID=$(curl -s "$BACKEND_URL/status/PAY_1764542200221_53MW9H" | jq -r '.paymentId')

if [ "$PAYMENT_ID" = "null" ] || [ -z "$PAYMENT_ID" ]; then
  echo -e "${RED}❌ No PENDING payment found${NC}"
  echo ""
  echo "Please make a payment first via the frontend, then run this script."
  exit 1
fi

echo -e "${GREEN}✅ Found payment: $PAYMENT_ID${NC}"
echo ""

# Check payment status
echo -e "${BLUE}📊 Current payment status:${NC}"
curl -s "$BACKEND_URL/status/PAY_1764542200221_53MW9H" | jq '.'
echo ""

# Ask for confirmation
echo -e "${YELLOW}⚠️  This will trigger on-chain settlement (requires gas)${NC}"
echo -e "${YELLOW}   Settlement wallet must have ETH on Base Sepolia${NC}"
echo ""
read -p "Continue with settlement? (y/n) " -n 1 -r
echo ""

if [[ ! $REPLY =~ ^[Yy]$ ]]; then
  echo "Settlement cancelled"
  exit 0
fi

# Trigger settlement
echo ""
echo -e "${BLUE}💰 Triggering on-chain settlement...${NC}"
SETTLE_RESPONSE=$(curl -s -X POST "$BACKEND_URL/$PAYMENT_ID/settle")

echo "$SETTLE_RESPONSE" | jq '.'

# Check if successful
SUCCESS=$(echo "$SETTLE_RESPONSE" | jq -r '.success')
if [ "$SUCCESS" = "true" ]; then
  TX_HASH=$(echo "$SETTLE_RESPONSE" | jq -r '.transactionHash')
  echo ""
  echo -e "${GREEN}✅ Settlement successful!${NC}"
  echo -e "${GREEN}   Transaction: $TX_HASH${NC}"
  echo ""
  echo -e "${BLUE}🔍 View on BaseScan:${NC}"
  echo "   https://sepolia.basescan.org/tx/$TX_HASH"
  echo ""
  
  # Check final status
  echo -e "${BLUE}📊 Final payment status:${NC}"
  curl -s "$BACKEND_URL/status/PAY_1764542200221_53MW9H" | jq '.'
else
  ERROR=$(echo "$SETTLE_RESPONSE" | jq -r '.error')
  echo ""
  echo -e "${RED}❌ Settlement failed: $ERROR${NC}"
  echo ""
  echo -e "${YELLOW}Common issues:${NC}"
  echo "  1. SETTLEMENT_PRIVATE_KEY not configured in .env"
  echo "  2. Settlement wallet has no ETH for gas"
  echo "  3. Payment already settled"
fi

echo ""
