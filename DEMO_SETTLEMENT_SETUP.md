# Demo On-Chain Settlement Setup

## Overview
For the demo, we've modified the payment flow to do **immediate on-chain settlement** and measure the exact time it takes in milliseconds.

## Quick Setup (5 minutes)

### Step 1: Create a Settlement Wallet
You need a **hot wallet** with ETH for gas fees on Base Sepolia.

**Option A: Use an existing testnet wallet**
- If you have a MetaMask wallet with Base Sepolia ETH, export its private key
- **⚠️ NEVER use a wallet with real funds!**

**Option B: Create a new wallet for settlement**
```bash
# Generate a new private key using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Step 2: Fund the Wallet with Base Sepolia ETH
1. Get the wallet address from your private key
2. Visit: https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet
3. Request testnet ETH (you need ~0.01 ETH for gas fees)

### Step 3: Add Private Key to .env
Edit `/apps/backend/.env`:
```bash
SETTLEMENT_PRIVATE_KEY=0xYOUR_PRIVATE_KEY_HERE
```

**Important**: The private key must start with `0x`

### Step 4: Restart Backend
```bash
cd /Users/rajatsharma/Desktop/Stealth
npm run dev:backend
```

You should see:
```
✅ x402 Service initialized with settlement capability
```

Instead of:
```
⚠️ SETTLEMENT_PRIVATE_KEY not configured - settlement disabled
```

## Testing the Settlement Speed

### Flow
1. Frontend initiates payment
2. User signs with MetaMask
3. Backend verifies signature
4. **[NEW]** Backend immediately settles on-chain
5. Response includes performance metrics

### Expected Response
```json
{
  "success": true,
  "paymentReference": "PAY_...",
  "paymentId": "...",
  "status": "SETTLED",
  "transactionHash": "0x...",
  "message": "[DEMO] Payment settled on-chain immediately for performance testing.",
  "performanceMetrics": {
    "settlementDuration": "1234ms",
    "settlementDurationMs": 1234,
    "settlementSpeed": "FAST",
    "timestamp": "2025-12-01T04:10:00.000Z"
  }
}
```

### Performance Benchmarks
- **🚀 BLAZING FAST**: < 1000ms (1 second)
- **⚡ FAST**: 1000-3000ms (1-3 seconds)
- **🐢 SLOW**: > 3000ms (3+ seconds)

Base Sepolia block time is ~2 seconds, so you should see settlements in 1-3 seconds range.

## What Changed?

### Before (Two-Step Flow)
```
POST /initiate → Verify signature → Store as PENDING → Return
(Later) POST /:id/settle → Settle on-chain → Update to SETTLED
```

### After (Demo Mode - Immediate Settlement)
```
POST /initiate → Verify signature → Settle on-chain → Return with metrics
```

## Production vs Demo

### Demo Mode (Current)
- Immediate settlement for performance testing
- No INR delivery required
- Pure blockchain speed measurement

### Production Mode
- Signature verification first
- INR delivery to customer
- On-chain settlement AFTER delivery succeeds
- Protects both customer and company

## Switching Back to Production Mode

To revert to the two-step flow, edit `/apps/backend/src/routes/payment.routes.ts`:
1. Remove the immediate settlement block (lines ~177-238)
2. Restore the original response that returns `status: 'PENDING'`

The production settlement endpoint at `POST /api/v1/payment/:id/settle` is still available and functional.

## Troubleshooting

### "Settlement wallet not configured"
- Check that `SETTLEMENT_PRIVATE_KEY` is set in `.env`
- Verify it starts with `0x`
- Restart the backend

### "Insufficient funds for gas"
- Get Base Sepolia ETH from faucet
- You need ~0.01 ETH for multiple test transactions

### "Transaction reverted"
- Check that the user has approved USDC spending
- Verify the USDC contract address is correct
- Check that the payment signature hasn't expired

## Next Steps

1. Add your settlement private key to `.env`
2. Restart backend
3. Test payment from frontend
4. Check the settlement duration in the response
5. Verify transaction in MetaMask and on BaseScan

**BaseScan Testnet**: https://sepolia.basescan.org/
