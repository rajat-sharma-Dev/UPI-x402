# x402 Signature Verification Debugging

## Current Issue

The x402 facilitator is rejecting payments with:
```
invalid_exact_evm_payload_signature
```

This means the EIP-712 signature recovery is failing when the facilitator tries to verify it.

## What We've Fixed So Far

1. ✅ Changed from `TransferWithAuthorization` to `ReceiveWithAuthorization`
2. ✅ Removed `version` field from authorization (not part of the signed message)
3. ✅ Converted BigInt values to strings for JSON encoding
4. ✅ Set correct network name ("base-sepolia" not networkId)

## Current Signature Flow

### Frontend (`x402-payment.ts`)
```typescript
// 1. Create authorization params
const authorizationParams = {
  from: account.address,
  to: paymentRequirements.payTo,
  value: BigInt(paymentRequirements.maxAmountRequired),
  validAfter: BigInt(0),
  validBefore: BigInt(deadline),
  nonce,
};

// 2. Sign with EIP-712
const signature = await walletClient.signTypedData({
  account,
  domain: {
    name: "USD Coin",           // From paymentRequirements.extra.name
    version: "2",                // From paymentRequirements.extra.version
    chainId: 84532,              // Base Sepolia
    verifyingContract: "0x036..." // USDC contract
  },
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

// 3. Create x402 payload
const paymentPayload = {
  x402Version: 1,
  scheme: 'exact',
  network: 'base-sepolia',
  resource: '...',
  payload: {
    signature,
    authorization: {
      from: authorizationParams.from,
      to: authorizationParams.to,
      value: authorizationParams.value.toString(),      // Convert BigInt to string
      validAfter: authorizationParams.validAfter.toString(),
      validBefore: authorizationParams.validBefore.toString(),
      nonce: authorizationParams.nonce,
    },
  },
};
```

## Possible Issues

### 1. EIP-712 Domain Mismatch
The USDC contract might use slightly different domain parameters:
- Different `name` (e.g., "USDC" vs "USD Coin")
- Different `version` format
- Missing `salt` field

### 2. Signature Format
- viem might be producing a different signature format than x402 expects
- v, r, s might need to be separate vs concatenated

### 3. x402 Facilitator Expectations
The x402 facilitator might be:
- Using a different signature recovery method
- Expecting additional fields in the payload
- Validating against a cached domain that's different

## Solution Approaches

### Approach 1: Use x402 SDK's Built-in Payment Creation
Instead of manually creating the EIP-712 signature, use x402's built-in functions:

```typescript
import { exact } from 'x402/schemes';

// Let x402 handle the signing
const payment = await exact.evm.createPaymentHeader({
  walletClient,
  paymentRequirements,
});
```

**Pros:**
- x402 SDK knows the exact signature format it expects
- Handles all EIP-712 domain construction
- Guaranteed to work with x402 facilitator

**Cons:**
- Less control over the signing process
- Need to verify x402 SDK exports this function

### Approach 2: Debug Signature Recovery
Add logging to see what address is recovered:

```typescript
// Backend: Add signature recovery
import { verifyTypedData } from 'viem';

const recovered Address = await verifyTypedData({
  address: decodedPayment.payload.authorization.from,
  domain: {
    name: 'USD Coin',
    version: '2',
    chainId: 84532,
    verifyingContract: paymentRequirements.asset,
  },
  types: {
    ReceiveWithAuthorization: [/*...*/],
  },
  primaryType: 'ReceiveWithAuthorization',
  message: decodedPayment.payload.authorization,
  signature: decodedPayment.payload.signature,
});

logger.info('Signature recovery:', {
  expected: decodedPayment.payload.authorization.from,
  recovered: recoveredAddress,
  match: recoveredAddress === decodedPayment.payload.authorization.from,
});
```

### Approach 3: Check USDC Contract Directly
Query the USDC contract to get the exact EIP-712 domain:

```bash
cast call 0x036CbD53842c5426634e7929541eC2318f3dCF7e "name()" --rpc-url https://sepolia.base.org
cast call 0x036CbD53842c5426634e7929541eC2318f3dCF7e "version()" --rpc-url https://sepolia.base.org
cast call 0x036CbD53842c5426634e7929541eC2318f3dCF7e "DOMAIN_SEPARATOR()" --rpc-url https://sepolia.base.org
```

## Recommended Next Steps

1. **Try Approach 1 first** - Use x402's built-in payment creation
   - Check if `exact.evm.createPaymentHeader` exists in v0.7.3
   - If not, check for similar functions

2. **If Approach 1 doesn't work**, try Approach 2
   - Add signature recovery in backend
   - Compare recovered vs expected address
   - Check if domain parameters match

3. **Last resort**: Contact x402 support or check their examples
   - Look for working Base Sepolia examples
   - Check their GitHub issues for similar problems

## Technical Details

### EIP-3009 `receiveWithAuthorization` Signature
According to EIP-3009 spec:
```solidity
function receiveWithAuthorization(
    address from,
    address to,
    uint256 value,
    uint256 validAfter,
    uint256 validBefore,
    bytes32 nonce,
    uint8 v,
    bytes32 r,
    bytes32 s
) external
```

EIP-712 Type:
```
ReceiveWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)
```

Domain:
```
{
  name: string,      // e.g., "USD Coin"
  version: string,   // e.g., "2"
  chainId: uint256,  // e.g., 84532
  verifyingContract: address // USDC contract address
}
```

### Current Logs Show
```json
{
  "from": "0xfc23834846a42eD1edC70f253CF1919c93EAbA16",
  "to": "0x7ce3d5aF5Cf3b9Bf753E10141A8D1eb98e129CE5",
  "value": "236686",
  "validAfter": "0",
  "validBefore": "1764544468",
  "nonce": "0xbeefbd1c6825d6b5b0a3f304c9e7ed4d4ff16e219775367730a6fd019685876b"
}
```

This looks correct! So the issue must be in the EIP-712 domain or signature format.

## Action Items

- [ ] Check if x402 SDK v0.7.3 has `createPaymentHeader` function
- [ ] Add signature recovery debugging in backend
- [ ] Query USDC contract for exact domain parameters
- [ ] Compare our signature with a known working x402 example
- [ ] Check x402 facilitator source code for signature verification logic
