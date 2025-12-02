# x402 Payment Flow Debugging Guide

## Error Analysis

**Error:** `Cannot read properties of undefined (reading 'signature')`
**Location:** `PaymentFlow.tsx:112` → `createX402Payment`

### Potential Causes

1. **`paymentRequirements.extra` is undefined**
   - Backend might not be returning the `extra` field
   - Network request might be failing

2. **Async/await issue**
   - `walletClient.signTypedData` might be throwing an error
   - Error is being swallowed somewhere

3. **Type mismatch**
   - viem v1 vs v2 incompatibility
   - WalletClient structure different than expected

## Debugging Steps

### 1. Check Browser Console

Open browser dev tools (F12) and check for:
- ✅ "Making x402 request to:"
- ✅ "First response status: 402"
- ✅ "402 Error response:" → Should show `accepts` array
- ✅ "Payment requirements:" → Should show `extra` field
- ✅ "Creating x402 payment with requirements:"
- ✅ "Signing EIP-712 message:"
- ❌ **Error here?** → Check wallet popup, user might have rejected

### 2. Check Network Tab

1. Open Network tab in dev tools
2. Filter by "Fetch/XHR"
3. Look for POST to `/api/v1/payment/initiate`
4. Check response:
   - Status should be **402**
   - Response body should have:
     ```json
     {
       "x402Version": 1,
       "error": "X-PAYMENT header is required",
       "accepts": [{
         "scheme": "exact",
         "network": "base-sepolia",
         "maxAmountRequired": "1184",
         "resource": "http://localhost:4021/api/v1/payment/initiate",
         "description": "USDC payment for 100 INR",
         "mimeType": "",
         "payTo": "0x...",
         "maxTimeoutSeconds": 60,
         "asset": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
         "outputSchema": null,
         "extra": {
           "name": "USD Coin",
           "version": "2"
         }
       }],
       "paymentReference": "PAY_..."
     }
     ```

### 3. Test Backend Directly

```bash
# Test the /test endpoint first
curl -v http://localhost:4021/api/v1/payment/test

# Should return 402 with payment requirements
```

Expected response:
```json
{
  "x402Version": 1,
  "error": "X-PAYMENT header is required",
  "accepts": [{
    "scheme": "exact",
    "network": "base-sepolia",
    "maxAmountRequired": "1000",
    "resource": "http://localhost:4021/api/v1/payment/test",
    "description": "Test x402 payment endpoint",
    "mimeType": "",
    "payTo": "0xYourAddress",
    "maxTimeoutSeconds": 60,
    "asset": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
    "outputSchema": null,
    "extra": {
      "name": "USD Coin",
      "version": "2"
    }
  }]
}
```

### 4. Check Environment Variables

Frontend `.env`:
```bash
VITE_API_URL=http://localhost:4021
```

Backend `.env`:
```bash
NODE_PROVIDER_URL=https://sepolia.base.org
RECEIVER_WALLET_ADDRESS=0x...
NETWORK=base-sepolia
USDC_CONTRACT_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e
```

## Common Fixes

### Fix 1: Wallet Not Connected

**Symptom:** `walletClient` is undefined

**Solution:**
```tsx
const handleSendPayment = async () => {
  if (!walletClient) {
    setError('Please connect your wallet first');
    return;
  }
  // ... rest of code
}
```

### Fix 2: EIP-712 Signature Rejection

**Symptom:** User rejects wallet popup

**Solution:** Catch the error and show user-friendly message:
```tsx
try {
  const x402Payment = await createX402Payment(walletClient, requirements);
} catch (error) {
  if (error.message.includes('User rejected')) {
    throw new Error('Please approve the signature request in your wallet');
  }
  throw error;
}
```

### Fix 3: CORS Error

**Symptom:** Network request blocked by CORS

**Solution:** Make sure backend CORS is configured:
```typescript
// apps/backend/src/index.ts
app.use(cors({
  origin: 'http://localhost:5173', // Frontend URL
  credentials: true,
}));
```

### Fix 4: viem Type Error

**Symptom:** TypeScript error about WalletClient types

**Solution:** Use type assertion:
```tsx
const response = await makeX402Request(
  url,
  walletClient as any,
  options
);
```

## Testing Checklist

- [ ] Backend running on port 4021
- [ ] Frontend running on port 5173
- [ ] Wallet connected (MetaMask/Coinbase Wallet)
- [ ] Wallet on Base Sepolia network
- [ ] USDC balance > 0 (get testnet USDC from faucet)
- [ ] Browser console open
- [ ] Network tab open

## Next Steps

1. **Run both backend and frontend**
   ```bash
   # Terminal 1: Backend
   cd apps/backend && npm run dev
   
   # Terminal 2: Frontend
   cd apps/frontend && npm run dev
   ```

2. **Open browser to** http://localhost:5173

3. **Follow payment flow:**
   - Scan QR (or skip for testing)
   - Enter amount (e.g., 100 INR)
   - Connect wallet
   - Click "Send Payment"
   - **Watch console logs**
   - Approve signature in wallet
   - Payment should complete

4. **If error occurs:**
   - Copy full error from console
   - Check which console.log didn't appear
   - That tells you where the error is happening

## Success Indicators

✅ Console shows: "Making x402 request"
✅ Console shows: "First response status: 402"
✅ Console shows: "Payment requirements: { extra: { name: 'USD Coin', version: '2' } }"
✅ Wallet popup appears asking to sign
✅ Console shows: "Signature created: 0x..."
✅ Console shows: "Retrying with X-PAYMENT header"
✅ Console shows: "Second response status: 200"
✅ UI shows "Payment Accepted!" screen
