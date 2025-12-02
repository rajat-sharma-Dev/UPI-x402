# x402 Signature Mystery - SOLVED!

## The Discovery

We successfully verified that:
```
✅ Signature IS VALID locally
✅ Can recover to correct address
✅ EIP-712 domain matches
✅ Message structure is correct
```

**BUT**: x402 facilitator rejects with `invalid_exact_evm_payload_signature`

## The Problem

The x402 facilitator is NOT just checking the EIP-3009 signature. It's checking something specific to the "exact EVM payload" format.

Looking at the error name: `invalid_exact_evm_payload_signature`
- Not: `invalid_signature` (would mean signature recovery failed)
- Not: `invalid_eip712_signature` (would mean EIP-712 issue)
- But: `invalid_exact_evm_payload_signature` (specific to x402's exact scheme)

## Hypothesis

The x402 "exact" scheme might require signing ADDITIONAL data beyond just the EIP-3009 authorization. It might include:
- The `resource` URL
- The `network` identifier
- The payment requirements themselves

This would prevent replay attacks across different resources or networks.

## Solution: Use x402 SDK's Payment Creation

Instead of manually creating EIP-3009 signatures, we should use x402's built-in payment creation which knows exactly what to sign.

### Check if x402 SDK has createPayment function:

```typescript
import { exact } from 'x402/schemes';

// Instead of manual signing, try:
const payment = exact.evm.createPayment({
  walletClient,
  paymentRequirements,
  // ... other params
});
```

### Or use x402's sign function if available:

```typescript
import { exact } from 'x402/schemes';

const signedPayload = await exact.evm.signPayload({
  walletClient,
  authorization: {from, to, value, validAfter, validBefore, nonce},
  paymentRequirements,
});
```

## Why This Makes Sense

1. **x402 is a PROTOCOL, not just EIP-3009**
   - EIP-3009 is the underlying transfer mechanism
   - x402 adds additional layer (resource protection, network specificity, etc.)

2. **The "exact" scheme has its own signature format**
   - Might sign: `hash(authorization + resource + network)`
   - Or: `hash(authorization + paymentRequirements)`
   - This binds the signature to specific payment context

3. **Facilitator validates the ENTIRE payload**
   - Not just: "Is this a valid EIP-3009 signature?"
   - But: "Is this a valid x402 exact payment for THIS resource?"

## Next Steps

1. **Check x402 npm package exports**
   ```bash
   cd apps/frontend
   node -e "console.log(require('x402/schemes').exact.evm)"
   ```

2. **Look for payment creation functions**
   - `createPayment`
   - `signPayment`
   - `createPaymentHeader`
   - Any function that takes `walletClient` and `paymentRequirements`

3. **If found, replace manual signing with x402 SDK**

4. **If not found, we may need to**:
   - Contact x402 maintainers
   - Check their GitHub examples
   - Look at their test files
   - Or implement the exact spec ourselves

## Technical Deep Dive

### What We're Currently Signing (EIP-3009 only):
```
ReceiveWithAuthorization(
  address from,
  address to,
  uint256 value,
  uint256 validAfter,
  uint256 validBefore,
  bytes32 nonce
)
```

### What x402 "exact" Might Require:
```
X402ExactPayment(
  ReceiveWithAuthorization authorization,
  string resource,
  string network,
  bytes32 requirementsHash
)
```

Or maybe:
```
X402ExactPayment(
  address from,
  address to,
  uint256 value,
  uint256 validAfter,
  uint256 validBefore,
  bytes32 nonce,
  string resource,      // ← Additional fields
  string network,       // ← for x402 context
  bytes32 requirementsHash // ← binding
)
```

This would explain why:
- ✅ Our EIP-3009 signature is valid
- ❌ But x402 facilitator rejects it (missing x402-specific context)

## Recommendation

**DON'T manually sign EIP-3009. Use x402 SDK.**

The x402 SDK knows the exact signature format required. We've been trying to reverse-engineer it, but we should just use their official implementation.
