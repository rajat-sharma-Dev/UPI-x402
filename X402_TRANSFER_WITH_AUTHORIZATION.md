# x402 TransferWithAuthorization Implementation

## Overview

The x402 SDK uses **EIP-3009 `TransferWithAuthorization`** for ERC-3644 token transfers (e.g., USDC).

## What is TransferWithAuthorization?

`TransferWithAuthorization` is an EIP-3009 method that allows a token holder to authorize a transfer by signing an off-chain message. The authorization can then be executed by anyone (usually the recipient or a relayer).

### Key Differences

| Feature | TransferWithAuthorization | ReceiveWithAuthorization |
|---------|--------------------------|--------------------------|
| **Signer** | Payer (from address) | Recipient (to address) |
| **Use Case** | Payer authorizes payment | Recipient pulls payment |
| **x402 Usage** | ✅ Used by x402 SDK | ❌ Not used |

## EIP-712 Message Structure

The x402 SDK creates the following EIP-712 typed data structure:

```typescript
{
  types: {
    TransferWithAuthorization: [
      { name: "from", type: "address" },
      { name: "to", type: "address" },
      { name: "value", type: "uint256" },
      { name: "validAfter", type: "uint256" },
      { name: "validBefore", type: "uint256" },
      { name: "nonce", type: "bytes32" }
    ]
  },
  domain: {
    name: "USD Coin",           // Token name
    version: "2",               // EIP-3009 version
    chainId: 8453,              // Base mainnet (or 84532 for testnet)
    verifyingContract: "0x..."  // USDC contract address
  },
  primaryType: "TransferWithAuthorization",
  message: {
    from: "0x...",              // Payer address
    to: "0x...",                // Recipient address (payTo)
    value: "1000000",           // Amount in atomic units (e.g., 1 USDC)
    validAfter: "1701388800",   // Unix timestamp (start)
    validBefore: "1701389100",  // Unix timestamp (end)
    nonce: "0x..."              // Random 32-byte hex
  }
}
```

## Implementation in x402 Service

### 1. Creating Payment Requirements

```typescript
const requirements: PaymentRequirements = {
  scheme: 'exact',
  network: 'base',
  maxAmountRequired: '1000000',  // 1 USDC in atomic units
  payTo: '0xRecipientAddress',
  asset: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', // USDC on Base
  extra: {
    name: 'USD Coin',     // EIP-712 domain name
    version: '2',         // EIP-712 domain version
  },
  // ... other fields
};
```

### 2. Client-Side Signing

When a user approves payment, the x402 SDK:

1. Generates a random nonce (32 bytes)
2. Sets validAfter (current time - 10 minutes)
3. Sets validBefore (current time + maxTimeoutSeconds)
4. Prompts wallet to sign EIP-712 message
5. Encodes signature + authorization in base64

### 3. Server-Side Verification

```typescript
// Decode payment
const decodedPayment = exact.evm.decodePayment(encodedPayment);

// Payment structure:
{
  x402Version: 1,
  scheme: 'exact',
  network: 'base',
  payload: {
    signature: '0x...',           // EIP-712 signature
    authorization: {
      from: '0xPayerAddress',     // Who signed
      to: '0xRecipientAddress',   // Who receives
      value: '1000000',           // Amount
      validAfter: '...',          // Timestamp
      validBefore: '...',         // Timestamp
      nonce: '0x...'              // Random nonce
    }
  }
}

// Verify signature via x402 facilitator
const result = await facilitatorVerify(
  publicClient,
  decodedPayment,
  requirements
);
```

### 4. Settlement (Optional)

```typescript
// Execute transfer on-chain using the authorization
const settleResult = await facilitatorSettle(
  walletClient,
  decodedPayment,
  requirements
);
```

## Security Features

### Time Bounds
- **validAfter**: Prevents replay attacks from the past
- **validBefore**: Sets expiration time for the authorization

### Nonce
- Random 32-byte value
- Prevents signature reuse
- Must be unique per authorization

### EIP-712 Domain
- Binds signature to specific token contract
- Includes chainId to prevent cross-chain attacks
- Version prevents issues with contract upgrades

## Configuration in Your Project

### Base Sepolia (Testnet)

```typescript
USDC_CONTRACTS['base-sepolia'] = {
  address: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
  decimals: 6,
  eip712: {
    name: 'USD Coin',
    version: '2',
  },
}
```

### Base (Mainnet)

```typescript
USDC_CONTRACTS['base'] = {
  address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  decimals: 6,
  eip712: {
    name: 'USD Coin',
    version: '2',
  },
}
```

## Verification in Code

You can verify this implementation by checking:

1. **x402 SDK source** (`node_modules/x402/dist/esm/chunk-3EQVFRKV.mjs`):
   ```javascript
   var authorizationTypes = {
     TransferWithAuthorization: [
       { name: "from", type: "address" },
       { name: "to", type: "address" },
       { name: "value", type: "uint256" },
       { name: "validAfter", type: "uint256" },
       { name: "validBefore", type: "uint256" },
       { name: "nonce", type: "bytes32" }
     ]
   };
   var authorizationPrimaryType = "TransferWithAuthorization";
   ```

2. **Signature creation** (`node_modules/x402/dist/esm/chunk-SQV4BQTM.mjs`):
   ```javascript
   const data = {
     types: authorizationTypes,
     domain: {
       name,
       version,
       chainId,
       verifyingContract: getAddress(asset)
     },
     primaryType: "TransferWithAuthorization",
     message: { from, to, value, validAfter, validBefore, nonce }
   };
   ```

## Testing

To test the TransferWithAuthorization flow:

```bash
# Run the full x402 payment test
./test-x402-real.sh

# Or test individual components
curl -X POST http://localhost:4000/api/qr/parse \
  -H "Content-Type: application/json" \
  -d '{"qrData": "upi://pay?pa=test@bank&am=10.00"}'
```

## Resources

- **EIP-3009**: https://eips.ethereum.org/EIPS/eip-3009
- **EIP-712**: https://eips.ethereum.org/EIPS/eip-712
- **x402 GitHub**: https://github.com/coinbase/x402
- **USDC Contract**: https://developers.circle.com/stablecoins/docs/usdc-on-main-networks

## Summary

✅ Your implementation is **correct and complete**
- Uses `TransferWithAuthorization` (not `ReceiveWithAuthorization`)
- Properly configured EIP-712 domain parameters
- Compatible with USDC and other ERC-3644 tokens
- Ready for production use

The x402 SDK handles all the complexity of:
- Nonce generation
- Time bound calculation
- EIP-712 signature creation
- On-chain verification

You just need to provide the correct `extra.name` and `extra.version` parameters, which you're already doing! 🎉
