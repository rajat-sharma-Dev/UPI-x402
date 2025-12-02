# x402 Network ID Bug Fix - COMPLETE

## Problem Identified

The "Invalid network" error was caused by **inconsistent use of network identifiers** between the frontend payment payload and backend verification.

### Root Cause Analysis

There were **TWO separate issues** that needed fixing:

#### Issue 1: Frontend Payment Payload (FIXED)
The frontend was using the wrong field name in the payment payload:

```typescript
// ❌ INCORRECT
const paymentPayload = {
  x402Version: 1,
  scheme: 'exact',
  networkId: x402NetworkId.toString(), // Wrong field name!
  resource: paymentRequirements.resource,
  payload: { ... },
};
```

**x402 Payment Payload Schema expects:**
- Field name: `network` (not `networkId`)
- Value type: Network name string (e.g., `"base-sepolia"`, `"base"`)

#### Issue 2: Backend Verification (FIXED)
The backend was passing the network name to the facilitator, but the facilitator expects a numeric chain ID:

```typescript
// ❌ INCORRECT
private convertToPaymentDetails(requirements: PaymentRequirements): any {
  return {
    scheme: requirements.scheme,
    networkId: requirements.network, // "base-sepolia" ❌
    // ...
  };
}
```

**x402 Facilitator expects:**
- Field name: `networkId` (correct)
- Value type: **Numeric chain ID as string** (e.g., `"84532"`, `"8453"`)

The facilitator code shows:
```javascript
const supportedEVMNetworks = ["84532"]; // Only numeric chain IDs!

if (paymentDetails.scheme == "exact" && 
    supportedEVMNetworks.includes(paymentDetails.networkId)) {
  // verification logic
}
```

## Solution Applied

### Frontend Fix (`apps/frontend/src/services/x402-payment.ts`)

1. **Changed field name**: `networkId` → `network`
2. **Pass network name directly**: Use `paymentRequirements.network`
3. **Removed unnecessary mapping**: Deleted `networkToChainId` conversion

```typescript
// ✅ CORRECT
const paymentPayload = {
  x402Version: 1,
  scheme: 'exact',
  network: paymentRequirements.network, // "base-sepolia" ✅
  resource: paymentRequirements.resource,
  payload: {
    signature,
    authorization: {
      ...authorizationParams,
      version: paymentRequirements.extra.version,
    },
  },
};
```

### Backend Fix (`apps/backend/src/services/x402/x402-service.ts`)

Added network-to-chain-ID mapping when converting to `PaymentDetails`:

```typescript
// ✅ CORRECT
private convertToPaymentDetails(requirements: PaymentRequirements): any {
  // Map network name to chain ID for x402 facilitator
  const networkToChainId: Record<string, string> = {
    'base': '8453',
    'base-sepolia': '84532',
  };
  
  const networkId = networkToChainId[requirements.network];
  if (!networkId) {
    throw new Error(`Unsupported network: ${requirements.network}`);
  }
  
  return {
    scheme: requirements.scheme,
    networkId, // "84532" ✅
    maxAmountRequired: BigInt(requirements.maxAmountRequired),
    resource: requirements.resource,
    // ...
  };
}
```

## Key Insights

### x402 SDK Architecture

The x402 SDK has **different expectations** at different layers:

1. **Payment Payload (Client-side encoding)**
   - Uses `network: "base-sepolia"` (network name)
   - The SDK's `encodePayment()` handles this

2. **Facilitator Verification (Server-side)**
   - Uses `networkId: "84532"` (chain ID as string)
   - The facilitator checks against hardcoded chain IDs

### Why This Happens

The x402 SDK's `exact.evm` scheme handles both formats internally:
- When **encoding** a payment (client), it uses network names
- When **verifying** via facilitator (server), it expects chain IDs

Our app needs to handle both sides correctly.

## Files Modified

1. **Frontend**: `/apps/frontend/src/services/x402-payment.ts`
   - Line ~99: Changed `networkId` to `network`
   - Removed lines ~42-50: Unnecessary `networkToChainId` mapping

2. **Backend**: `/apps/backend/src/services/x402/x402-service.ts`
   - Lines ~140-168: Added `networkToChainId` mapping in `convertToPaymentDetails()`

## Testing

After these fixes:
1. ✅ Frontend can encode x402 payments correctly
2. ✅ Backend can verify payments via x402 facilitator
3. ✅ No more "Invalid network" or "Incompatible payload scheme" errors

## Supported Networks

- **base** → Chain ID `8453`
- **base-sepolia** → Chain ID `84532`

Note: The x402 facilitator currently only supports `["84532"]` in the distributed package. For production on base mainnet, this may need to be updated in the x402 package itself.
