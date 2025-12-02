# Demo Mode: Immediate On-Chain Settlement

## ✅ What's Been Implemented

I've modified the payment flow to do **immediate on-chain settlement** for performance testing. This allows you to measure the exact blockchain transaction time in milliseconds.

## 🚀 Quick Start

### 1. Setup Settlement Wallet (Choose One)

**Option A: Generate New Wallet**
```bash
cd /Users/rajatsharma/Desktop/Stealth
node get-wallet-address.js
```

This will:
- Generate a new private key
- Show instructions to get the wallet address
- Tell you how to fund it

**Option B: Use Existing MetaMask Wallet**
- Export private key from MetaMask (testnet wallet only!)
- Must have Base Sepolia ETH for gas fees

### 2. Add Private Key to .env

Edit `/Users/rajatsharma/Desktop/Stealth/apps/backend/.env`:

```bash
# Add this line (replace with your actual private key)
SETTLEMENT_PRIVATE_KEY=0xYOUR_PRIVATE_KEY_HERE
```

**⚠️ CRITICAL**: 
- Private key must start with `0x`
- Use a testnet-only wallet
- Wallet needs ~0.01 ETH on Base Sepolia for gas

### 3. Get Base Sepolia ETH

Visit: https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet

Request testnet ETH for your settlement wallet address.

### 4. Restart Backend

```bash
# Kill current backend
pkill -f "tsx src/index.ts"

# Start with new config
cd /Users/rajatsharma/Desktop/Stealth
npm run dev:backend
```

Look for this log:
```
✅ x402 Service initialized with settlement capability
```

If you see:
```
⚠️ SETTLEMENT_PRIVATE_KEY not configured - settlement disabled
```

Then the private key is not set correctly.

## 📊 Testing Settlement Speed

### Make a Payment

1. Open frontend: http://localhost:5173
2. Enter amount (e.g., 10 INR)
3. Click "Pay with USDC"
4. Sign with MetaMask

### Expected Response

```json
{
  "success": true,
  "paymentReference": "PAY_1764542200221_53MW9H",
  "paymentId": "5faa0d26-5755-435a-836c-d64de84f475e",
  "payer": "0xfc23834846a42eD1edC70f253CF1919c93EAbA16",
  "status": "SETTLED",
  "transactionHash": "0x1234...abcd",
  "message": "[DEMO] Payment settled on-chain immediately for performance testing.",
  "amountUSDC": "118343",
  "amountINR": 10,
  "performanceMetrics": {
    "settlementDuration": "1234ms",
    "settlementDurationMs": 1234,
    "settlementSpeed": "FAST",
    "timestamp": "2025-12-01T04:10:00.000Z"
  }
}
```

### Performance Benchmarks

| Speed | Duration | Emoji |
|-------|----------|-------|
| BLAZING_FAST | < 1000ms | 🚀 |
| FAST | 1000-3000ms | ⚡ |
| SLOW | > 3000ms | 🐢 |

**Base Sepolia** has ~2 second block time, so expect **FAST** (1-3 seconds) settlements.

### Backend Logs

You'll see detailed performance logging:

```
2025-12-01 04:06:41 [info]: Payment stored as PENDING
2025-12-01 04:06:41 [info]: 🚀 [DEMO] Starting immediate on-chain settlement
2025-12-01 04:06:43 [info]: ✅ Payment settled on-chain successfully {
  "transactionHash": "0x1234...abcd",
  "settlementDuration": "2145ms",
  "settlementSpeed": "⚡ FAST"
}
```

## 🔍 Verifying Transactions

### View in Block Explorer

**BaseScan Sepolia**: https://sepolia.basescan.org/

Search for the transaction hash from the response.

### Check in MetaMask

1. Open MetaMask
2. Switch to Base Sepolia network
3. Go to Activity tab
4. You should see the USDC transfer

## 📋 What Changed?

### Old Flow (Two-Step)
```
┌─────────────────────────────────────────────────┐
│ Step 1: Signature Verification                  │
│ POST /initiate                                  │
│ → Verify signature                              │
│ → Store as PENDING                              │
│ → Return { status: "PENDING" }                  │
└─────────────────────────────────────────────────┘
                     ⏰ Wait for INR delivery
┌─────────────────────────────────────────────────┐
│ Step 2: On-Chain Settlement                     │
│ POST /:id/settle                                │
│ → Settle USDC on-chain                          │
│ → Return { status: "SETTLED", txHash }          │
└─────────────────────────────────────────────────┘
```

### New Flow (Demo - Immediate)
```
┌─────────────────────────────────────────────────┐
│ POST /initiate                                  │
│ → Verify signature                              │
│ → Store as PENDING                              │
│ → ⏱️  START TIMER                                │
│ → Settle USDC on-chain immediately              │
│ → ⏱️  STOP TIMER                                 │
│ → Update to SETTLED                             │
│ → Return {                                      │
│     status: "SETTLED",                          │
│     txHash,                                     │
│     performanceMetrics: {                       │
│       settlementDurationMs: 1234                │
│     }                                           │
│   }                                             │
└─────────────────────────────────────────────────┘
```

## 🛠️ Technical Details

### Modified File
`/apps/backend/src/routes/payment.routes.ts` - Line ~177

### What Happens
1. Payment signature verified via x402 facilitator
2. Payment saved to database as `PENDING`
3. **[NEW]** Immediate call to `x402Service.settlePayment()`
4. Timer started before settlement
5. On-chain transaction executed via EIP-3009
6. Timer stopped after settlement
7. Database updated to `SETTLED` with transaction hash
8. Response includes exact settlement duration

### Settlement Process
- Uses x402 facilitator's `settle()` function
- Executes EIP-3009 `receiveWithAuthorization` on USDC contract
- Transfers USDC from user to receiver wallet
- Returns transaction hash

## 🔄 Switching Back to Production

To revert to the two-step flow (settlement after INR delivery):

1. Edit `/apps/backend/src/routes/payment.routes.ts`
2. Remove lines ~177-238 (immediate settlement block)
3. Restore original response:
```typescript
res.json({
  success: true,
  status: 'PENDING',
  message: 'Payment signature verified. Awaiting INR delivery.'
});
```

The production settlement endpoint at `POST /api/v1/payment/:id/settle` remains unchanged and functional.

## 📚 Files Changed

1. `/apps/backend/src/routes/payment.routes.ts` - Added immediate settlement
2. `/apps/backend/.env` - Added SETTLEMENT_PRIVATE_KEY field
3. `/apps/backend/src/services/x402/x402-service.ts` - Fixed payer extraction
4. Created: `/DEMO_SETTLEMENT_SETUP.md` - Setup guide
5. Created: `/get-wallet-address.js` - Wallet helper script

## ⚠️ Important Notes

### Security
- **NEVER** use a private key from a wallet with real funds
- This is for **testnet only** (Base Sepolia)
- In production, use a proper key management solution (HSM, KMS, etc.)

### Gas Costs
- Each settlement costs ~0.0001 ETH in gas
- 0.01 ETH = ~100 test settlements
- Get more from faucet when needed

### Performance Factors
Settlement time depends on:
- Base Sepolia network congestion
- RPC provider response time (Alchemy)
- x402 facilitator latency
- Gas price settings

### Expected Ranges
- **Optimistic**: 800-1200ms (very fast network)
- **Normal**: 1500-2500ms (typical)
- **Slow**: 3000-5000ms (congested network)

## 🎯 Success Criteria

✅ Backend logs show: `✅ x402 Service initialized with settlement capability`  
✅ Payment succeeds with `status: "SETTLED"`  
✅ Transaction hash returned in response  
✅ Transaction visible on BaseScan  
✅ USDC transferred in MetaMask  
✅ Settlement duration shown in milliseconds  

## 🐛 Troubleshooting

### Error: "Settlement wallet not configured"
**Fix**: Add `SETTLEMENT_PRIVATE_KEY=0x...` to `.env` and restart backend

### Error: "Insufficient funds for gas"
**Fix**: Get Base Sepolia ETH from faucet: https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet

### Error: "Transaction reverted"
**Possible causes**:
- User hasn't approved USDC spending (frontend should handle this)
- Signature expired (validBefore timestamp passed)
- Invalid signature
- Nonce already used (try a new payment)

### Settlement taking > 10 seconds
**Possible causes**:
- Base Sepolia network issues
- RPC provider throttling
- Check BaseScan for network status

## 📞 Need Help?

Check logs at:
- Backend: Terminal output
- Database: Use Prisma Studio to check payment status
- Blockchain: https://sepolia.basescan.org/

## 🎉 Ready to Test!

1. Add `SETTLEMENT_PRIVATE_KEY` to `.env`
2. Fund wallet with Base Sepolia ETH
3. Restart backend
4. Make a payment from frontend
5. Check the settlement duration in response
6. Verify transaction on BaseScan

**Let's measure some blockchain speed! 🚀**
