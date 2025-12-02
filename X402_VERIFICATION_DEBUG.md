# Debugging x402 Verification Failure

## Issue
Backend returns 402 on the second request (with X-PAYMENT header), indicating verification is failing.

## What We Know
✅ Frontend creates payment correctly
✅ Signature is generated: `0x3064a80b13adf6aaf59006b7a6943d1e337c3b676c3aa5ad632945ba04a8c46e5d3a959804306ccb213008274a95cb90ff3`
✅ X-PAYMENT header is sent to backend
❌ Backend verification fails (returns 402 again)

## Next Steps

### 1. Check Backend Logs
```bash
cd apps/backend
# Restart with verbose logging
npm run dev

# Watch logs in another terminal
tail -f logs/combined.log
```

Look for:
- "Received X-PAYMENT header"
- "Facilitator verification response"
- Any error messages

### 2. Possible Issues

**A. x402 Facilitator Rejection**
The facilitator might be rejecting because:
- USDC contract doesn't support `transferWithAuthorization` on testnet
- Nonce format is incorrect
- Signature doesn't match expected format
- Network mismatch

**B. Payment Payload Format**
The x402 package might expect a different format than we're sending.

### 3. Temporary Fix: Mock Verification

Add to `apps/backend/src/services/x402/x402-service.ts`:

```typescript
async verifyPayment(
  encodedPayment: string,
  requirements: PaymentRequirements[]
): Promise<PaymentResponse> {
  try {
    // Decode payment
    const decoded = JSON.parse(Buffer.from(encodedPayment, 'base64').toString());
    
    logger.info('Mock verification (testing only)', {
      payer: decoded.payer,
      amount: decoded.amount,
      expected: requirements[0].maxAmountRequired,
    });
    
    // TEMPORARY: Skip facilitator, just validate structure
    if (
      decoded.payer &&
      decoded.signature &&
      decoded.amount === requirements[0].maxAmountRequired
    ) {
      return {
        isValid: true,
        payer: decoded.payer,
      };
    }
    
    return {
      isValid: false,
      invalidReason: 'Payment structure invalid',
    };
  } catch (error) {
    logger.error('Verification error', { error });
    return {
      isValid: false,
      invalidReason: error.message,
    };
  }
}
```

This will let you test the end-to-end flow while we debug the facilitator issue.

### 4. Check Facilitator Response

The facilitator at `https://x402.org/facilitator` should be:
- Accepting the payment format
- Verifying the signature
- Returning `{ isValid: true }` or `{ isValid: false, invalidReason: "..." }`

Check what error it's returning in the backend logs.

### 5. Alternative: Use CDP Facilitator

According to the docs, for production you should use CDP's facilitator:

```typescript
import { facilitator } from "@coinbase/x402";

const { verify, settle } = facilitator;
```

But this requires additional setup.
