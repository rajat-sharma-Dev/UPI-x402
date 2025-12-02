# Quick Start - x402 Payment Testing

## Start the System

```bash
# Terminal 1: Start Backend
cd /Users/rajatsharma/Desktop/Stealth/apps/backend
npm run dev
# Should see: "✅ Server running on port 4021"

# Terminal 2: Start Frontend  
cd /Users/rajatsharma/Desktop/Stealth/apps/frontend
npm run dev
# Should see: "Local: http://localhost:5173"

# Terminal 3: Test Backend (Optional)
cd /Users/rajatsharma/Desktop/Stealth
./test-x402-flow.sh
```

## Test the x402 Flow

### 1. Backend Test (CLI)
```bash
# Test should return 402 with payment requirements
curl -v http://localhost:4021/api/v1/payment/test

# Look for:
# < HTTP/1.1 402 Payment Required
# {"x402Version":1,"error":"X-PAYMENT header is required","accepts":[...]}
```

### 2. Frontend Test (Browser)

1. **Open** http://localhost:5173
2. **Open Browser DevTools** (F12)
3. **Open Console tab** - You'll see logs here
4. **Connect Wallet**
   - Click "Connect Wallet"
   - Choose MetaMask or Coinbase Wallet
   - Switch to **Base Sepolia** network
5. **Initiate Payment**
   - Skip QR scan (for testing)
   - Enter amount: `100` INR
   - Click "Continue"
   - Click "Send Payment"
6. **Watch Console** - Should see:
   ```
   Making x402 request to: http://localhost:4021/api/v1/payment/initiate
   First response status: 402
   Payment requirements: { extra: { name: "USD Coin", version: "2" } }
   Signing EIP-712 message: ...
   ```
7. **Approve Signature in Wallet**
   - MetaMask popup will appear
   - Click "Sign"
8. **Watch Console** - Should see:
   ```
   Signature created: 0x...
   Retrying with X-PAYMENT header
   Second response status: 200
   ```
9. **Success!** - Should see "Payment Accepted!" screen

## Common Issues

### ❌ Error: "Cannot read properties of undefined (reading 'signature')"

**Check:**
1. Is backend running? → `curl http://localhost:4021/health`
2. Does 402 response have `extra` field? → Run `./test-x402-flow.sh`
3. Check browser console for which log is missing

**Debug:**
```bash
# Terminal with backend logs should show:
# "x402 Service initialized"
# "Created payment requirements"
```

### ❌ Wallet Signature Rejected

**This is normal!** User clicked "Reject" in wallet popup.

**Fix:** Try again and click "Approve/Sign"

### ❌ "Failed to fetch" or CORS error

**Fix:**
1. Make sure backend is running on port 4021
2. Check `apps/backend/src/index.ts` has CORS enabled:
   ```typescript
   app.use(cors({ origin: 'http://localhost:5173' }));
   ```

## What to Look For

### ✅ Success Indicators

**Backend Logs:**
```
x402 Service initialized { facilitator: 'https://x402.org/facilitator', ... }
Created payment requirements
Payment verified via x402
Payment settled on-chain
```

**Browser Console:**
```
Making x402 request to: ...
First response status: 402
Payment requirements: { extra: { name: "USD Coin", version: "2" } }
Signing EIP-712 message: ...
Signature created: 0x...
Retrying with X-PAYMENT header
Second response status: 200
```

**Browser Network Tab:**
- POST `/api/v1/payment/initiate` → Status: **402**
- POST `/api/v1/payment/initiate` → Status: **200** (retry with X-PAYMENT)

### ❌ Failure Indicators

**Missing `extra` field:**
```json
// BAD - This will cause error
{
  "accepts": [{
    "asset": "0x...",
    // ❌ Missing "extra" field
  }]
}

// GOOD - This is correct
{
  "accepts": [{
    "asset": "0x...",
    "extra": {
      "name": "USD Coin",
      "version": "2"
    }
  }]
}
```

## Next Steps After Testing

Once you see ✅ Success:

1. **Check Database**
   ```bash
   cd apps/backend
   npx prisma studio
   # Open browser to http://localhost:5555
   # Check "Payment" table for new record
   ```

2. **Check Transaction on Block Explorer**
   - Copy transaction hash from backend logs
   - Open https://sepolia.basescan.org/tx/0x...
   - Should see USDC transfer

3. **Test End-to-End**
   - Scan real UPI QR code
   - Enter real amount
   - Complete payment
   - Verify INR payout (Phase 4)

## Environment Check

Make sure these are set in `apps/backend/.env`:

```bash
FACILITATOR_URL=https://x402.org/facilitator
NODE_PROVIDER_URL=https://sepolia.base.org
RECEIVER_WALLET_ADDRESS=0xYOUR_ADDRESS
NETWORK=base-sepolia
USDC_CONTRACT_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e
```

## Still Getting Error?

1. **Copy the FULL error from console**
2. **Note which console.log appeared last** - This tells you where it failed
3. **Check the debugging guide:** `X402_DEBUGGING.md`
4. **Run backend test:** `./test-x402-flow.sh`

If error persists, the issue is likely:
- ❌ Backend not creating `extra` field correctly
- ❌ Network request failing before reaching backend
- ❌ Wallet not connected properly

Check each step systematically using the logs!
