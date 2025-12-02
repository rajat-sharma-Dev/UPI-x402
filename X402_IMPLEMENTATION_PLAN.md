# x402 Proper Implementation Plan

## Current Problem

The system is doing **direct USDC transfers** instead of using the x402 protocol.

### Current Flow (WRONG ❌)
```
User → Scan QR → Enter Amount → Connect Wallet → Direct USDC Transfer → Done
```

### Correct x402 Flow (RIGHT ✅)
```
1. User → POST /api/v1/payment/initiate { qrData, amountINR }
   Backend → 402 Payment Required + PaymentRequirements
   
2. User's wallet → Sign x402 payment payload (EIP-712)
   
3. User → POST /api/v1/payment/initiate { qrData, amountINR }
   Headers: { X-PAYMENT: <signed-payload> }
   Backend → Verify via facilitator → 200 OK + payment accepted
   
4. Backend → Async settlement (facilitator settles USDC on-chain)
   
5. Backend → Credit vault → Trigger hedging → PSP payout
```

## Implementation Steps

### Phase 1: Backend x402 Endpoint (402 Response)

**File: `apps/backend/src/routes/payment.routes.ts`**

Current:
```typescript
router.post('/initiate', async (req, res) => {
  // Just returns payment reference
  res.json({ paymentReference, x402Requirements });
});
```

Should be:
```typescript
router.post('/initiate', async (req, res) => {
  const payment = req.header('X-PAYMENT');
  
  if (!payment) {
    // Return 402 Payment Required
    const requirements = x402Service.createPaymentRequirements(...);
    return res.status(402).json({
      x402Version: 1,
      error: 'X-PAYMENT header is required',
      accepts: [requirements],
    });
  }
  
  // Verify payment
  const verified = await x402Service.verifyPayment(payment, [requirements]);
  if (!verified.isValid) {
    return res.status(402).json({
      x402Version: 1,
      error: verified.invalidReason,
      accepts: [requirements],
    });
  }
  
  // Payment verified - accept and settle async
  res.json({ success: true, paymentReference });
  
  // Settle async
  await x402Service.settlePayment(payment, requirements);
});
```

### Phase 2: Frontend x402 Client

**Install x402 client packages:**
```bash
cd apps/frontend
pnpm add x402 viem @scure/base
```

**Create x402 payment helper:**

`apps/frontend/src/services/x402-payment.ts`:
```typescript
import { exact } from 'x402/schemes';
import { WalletClient } from 'viem';

export async function createX402Payment(
  walletClient: WalletClient,
  paymentRequirements: PaymentRequirements,
  amount: string
) {
  // Sign EIP-712 payment payload
  const payment = await exact.evm.createPayment(
    walletClient,
    paymentRequirements,
    BigInt(amount)
  );
  
  return exact.evm.encodePayment(payment);
}
```

**Update PaymentFlow to use x402:**

```typescript
const handleSendPayment = async () => {
  try {
    // 1. First request (no X-PAYMENT) → Get 402
    const response = await fetch('/api/v1/payment/initiate', {
      method: 'POST',
      body: JSON.stringify({ qrData, amountINR }),
    });
    
    if (response.status === 402) {
      const { accepts } = await response.json();
      const requirements = accepts[0];
      
      // 2. Sign x402 payment
      const x402Payment = await createX402Payment(
        walletClient,
        requirements,
        usdcAmount
      );
      
      // 3. Retry with X-PAYMENT header
      const retryResponse = await fetch('/api/v1/payment/initiate', {
        method: 'POST',
        headers: {
          'X-PAYMENT': x402Payment,
        },
        body: JSON.stringify({ qrData, amountINR }),
      });
      
      if (retryResponse.ok) {
        // Payment accepted!
        setStep(PaymentStep.COMPLETE);
      }
    }
  } catch (error) {
    setError(error.message);
  }
};
```

### Phase 3: Backend Settlement Flow

```typescript
// After verifying payment
const settleResult = await x402Service.settlePayment(payment, requirements);

if (settleResult.success) {
  // Store in DB
  await prisma.payment.create({
    data: {
      paymentReference,
      transactionHash: settleResult.transactionHash,
      status: 'SETTLED',
      // ...
    }
  });
  
  // Credit vault
  await vaultService.creditEntry({
    paymentId,
    amountUSDC,
    amountINR,
    payeeIdentifier: upiData.upiId,
  });
  
  // Trigger hedging
  await hedgingQueue.add({ vaultEntryId });
}
```

## Testing

1. Start backend: `pnpm dev`
2. Hit `/api/v1/payment/initiate` without X-PAYMENT → Should get **402**
3. Sign payment and retry with X-PAYMENT → Should get **200**
4. Check logs for facilitator verification
5. Check DB for payment record

## Success Criteria

✅ Backend returns 402 on first request
✅ Frontend handles 402 and signs payment
✅ Frontend retries with X-PAYMENT header
✅ Backend verifies via x402 facilitator
✅ Backend settles payment on-chain
✅ Payment recorded in DB with transaction hash
