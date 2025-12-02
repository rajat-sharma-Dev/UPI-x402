# x402 TransferWithAuthorization Fix

## Problem Identified

**Signature verification was failing** with error: `invalid_exact_evm_payload_signature`

### Root Cause

**Mismatch between frontend and backend EIP-712 signature types:**

| Component | Signature Type Used | Result |
|-----------|-------------------|---------|
| **Frontend** (before fix) | `ReceiveWithAuthorization` | ❌ Incompatible |
| **Backend (x402 SDK)** | `TransferWithAuthorization` | ✅ Standard |

The frontend was signing payments with `ReceiveWithAuthorization`, but the x402 SDK backend was verifying signatures using `TransferWithAuthorization`. This caused signature verification to fail because:

1. Different EIP-712 types produce different signatures for the same data
2. The backend couldn't recover the correct signer address from the signature
3. The x402 facilitator rejected all payments

## Solution

**Changed frontend to use `TransferWithAuthorization`** to match the x402 SDK standard.

### Files Changed

#### `/apps/frontend/src/services/x402-payment.ts`

**Before:**
```typescript
// Sign with ReceiveWithAuthorization (WRONG - incompatible with x402)
const signature = await walletClient.signTypedData({
  types: {
    ReceiveWithAuthorization: [
      { name: 'from', type: 'address' },
      { name: 'to', type: 'address' },
      { name: 'value', type: 'uint256' },
      { name: 'validAfter', type: 'uint256' },
      { name: 'validBefore', type: 'uint256' },
      { name: 'nonce', type: 'bytes32' },
    ],
  },
  primaryType: 'ReceiveWithAuthorization',
  message: authorizationParams,
});
```

**After:**
```typescript
// Sign with TransferWithAuthorization (CORRECT - matches x402 SDK)
const signature = await walletClient.signTypedData({
  types: {
    TransferWithAuthorization: [
      { name: 'from', type: 'address' },
      { name: 'to', type: 'address' },
      { name: 'value', type: 'uint256' },
      { name: 'validAfter', type: 'uint256' },
      { name: 'validBefore', type: 'uint256' },
      { name: 'nonce', type: 'bytes32' },
    ],
  },
  primaryType: 'TransferWithAuthorization',
  message: authorizationParams,
});
```

## How x402 Works with TransferWithAuthorization

### EIP-3009 Standard (Used by x402)

The x402 SDK implements **EIP-3009: Transfer With Authorization**, which allows:

1. **Payer signs authorization** off-chain (no gas cost)
2. **Payee executes transfer** on-chain (payee pays gas)
3. **USDC contract validates** signature and transfers tokens

### Signature Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    EIP-712 Typed Data                        │
├─────────────────────────────────────────────────────────────┤
│ Domain:                                                      │
│   name: "USD Coin"                                          │
│   version: "2"                                              │
│   chainId: 84532 (base-sepolia)                            │
│   verifyingContract: 0x036CbD53842c5426634e7929541eC2318f3dCF7e │
├─────────────────────────────────────────────────────────────┤
│ Message Type: TransferWithAuthorization                     │
│   from: 0xPayer (signer)                                    │
│   to: 0xPayee (merchant)                                    │
│   value: amount in atomic units                             │
│   validAfter: unix timestamp                                │
│   validBefore: unix timestamp                               │
│   nonce: 32-byte random value                              │
└─────────────────────────────────────────────────────────────┘
         │
         ▼
   [Wallet signs]
         │
         ▼
    Signature (132 bytes hex)
         │
         ▼
   [Sent to backend in X-PAYMENT header]
         │
         ▼
   [x402 facilitator verifies signature]
         │
         ▼
   [Backend calls USDC.transferWithAuthorization()]
```

## Verification in x402 SDK

The x402 SDK verifies signatures using viem's `verifyTypedData`:

```javascript
// From: node_modules/x402/dist/esm/chunk-EAFXNFCO.mjs
const permitTypedData = {
  types: authorizationTypes,  // TransferWithAuthorization
  primaryType: "TransferWithAuthorization",
  domain: {
    name,     // "USD Coin"
    version,  // "2"
    chainId,
    verifyingContract: erc20Address
  },
  message: {
    from: exactEvmPayload.authorization.from,
    to: exactEvmPayload.authorization.to,
    value: exactEvmPayload.authorization.value,
    validAfter: exactEvmPayload.authorization.validAfter,
    validBefore: exactEvmPayload.authorization.validBefore,
    nonce: exactEvmPayload.authorization.nonce
  }
};

const recoveredAddress = await client.verifyTypedData({
  address: exactEvmPayload.authorization.from,
  ...permitTypedData,
  signature: exactEvmPayload.signature
});
```

## Settlement with transferWithAuthorization

When settling, the x402 SDK calls USDC's `transferWithAuthorization`:

```javascript
// From: node_modules/x402/dist/esm/chunk-EAFXNFCO.mjs
const tx = await wallet.writeContract({
  address: paymentRequirements.asset,
  abi: usdcABI,
  functionName: "transferWithAuthorization",
  args: [
    payload.authorization.from,        // payer
    payload.authorization.to,          // payee
    BigInt(payload.authorization.value),
    BigInt(payload.authorization.validAfter),
    BigInt(payload.authorization.validBefore),
    payload.authorization.nonce,
    parsedSig.v || parsedSig.yParity,  // signature components
    parsedSig.r,
    parsedSig.s
  ],
  chain: wallet.chain
});
```

## Why TransferWithAuthorization (Not ReceiveWithAuthorization)?

| Method | Who Executes? | Who Pays Gas? | x402 Support |
|--------|--------------|---------------|--------------|
| `transferWithAuthorization` | **Payee** | **Payee** | ✅ Standard |
| `receiveWithAuthorization` | **Payer** | **Payer** | ❌ Not supported |

The x402 protocol uses `transferWithAuthorization` because:

1. **Merchant pays gas** - Better UX for customers
2. **Standard implementation** - Supported by all USDC contracts
3. **Batch settlement** - Merchants can batch multiple payments
4. **Reliable execution** - Merchant controls when settlement happens

## Expected Flow After Fix

1. ✅ **Frontend**: User signs payment with `TransferWithAuthorization`
2. ✅ **Backend**: x402 facilitator verifies signature successfully
3. ✅ **Settlement**: Merchant calls `transferWithAuthorization` on USDC contract
4. ✅ **Result**: USDC transferred from user to merchant

## Testing

After this fix, the payment flow should work:

```bash
# Test the complete x402 flow
cd /Users/rajatsharma/Desktop/Stealth
./test-x402-flow.sh
```

Expected output:
```
✅ Payment verified successfully via x402 facilitator
✅ Payment settled successfully via x402 facilitator
```

## References

- **EIP-3009**: https://eips.ethereum.org/EIPS/eip-3009
- **USDC Implementation**: Circle's USDC supports `transferWithAuthorization`
- **x402 SDK Source**: `node_modules/x402/dist/esm/chunk-EAFXNFCO.mjs` (verify function)
- **Frontend Implementation**: `apps/frontend/src/services/x402-payment.ts`
- **Backend Implementation**: `apps/backend/src/services/x402/x402-service.ts`

## Status

✅ **Fixed** - Frontend now uses `TransferWithAuthorization` to match x402 SDK
