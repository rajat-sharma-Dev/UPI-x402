# x402 Two-Step Settlement Flow ✅

## The Correct Payment Flow

Your platform uses a **two-step flow** where on-chain settlement happens AFTER successful INR delivery:

```
┌─────────────────────────────────────────────────────────────┐
│                    STEP 1: VERIFY SIGNATURE                  │
│  User signs permit → Verify signature → Store as PENDING    │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   STEP 2: SETTLE ON-CHAIN                    │
│ Deliver INR → Confirm delivery → Settle USDC → Mark SETTLED │
└─────────────────────────────────────────────────────────────┘
```

## Why This Flow?

**You should NOT settle USDC until INR delivery succeeds!**

### Problems with Immediate Settlement:
- ❌ USDC locked on-chain
- ❌ INR delivery might fail
- ❌ Cannot reverse on-chain transaction
- ❌ Customer loses money if delivery fails

### Benefits of Two-Step Settlement:
- ✅ Verify payment is valid first
- ✅ Deliver INR to customer
- ✅ **ONLY settle USDC if delivery succeeds**
- ✅ Can cancel if delivery fails
- ✅ Customer protected

## Detailed Flow

### Step 1: Payment Initiation & Signature Verification

**Endpoint**: `POST /api/v1/payment/initiate`

**Flow**:
1. **First Request** (no X-PAYMENT header):
   ```
   POST /api/v1/payment/initiate
   Body: { qrData, amountINR }
   
   Response: 402 Payment Required
   {
     "x402Version": 1,
     "error": "X-PAYMENT header is required",
     "accepts": [PaymentRequirements],
     "paymentReference": "PAY_..."
   }
   ```

2. **Client Creates Payment**:
   ```typescript
   // Client signs EIP-3009 TransferWithAuthorization
   const signature = await walletClient.signTypedData({
     domain: { name, version, chainId, verifyingContract },
     types: { TransferWithAuthorization: [...] },
     message: { from, to, value, validAfter, validBefore, nonce }
   });
   
   // Create x402 payment payload
   const payment = {
     x402Version: 1,
     scheme: 'exact',
     network: 'base-sepolia',
     resource: 'http://...',
     payload: { signature, authorization }
   };
   
   // Encode and send
   const encodedPayment = exact.evm.encodePayment(payment);
   ```

3. **Second Request** (with X-PAYMENT header):
   ```
   POST /api/v1/payment/initiate
   Headers: { "X-PAYMENT": "eyJ4NDAyVmVyc2lvbiI6MSwic2NoZW1lIjoiZXhhY3QiLCJuZX..." }
   Body: { qrData, amountINR }
   
   Response: 200 OK
   {
     "success": true,
     "paymentId": 123,
     "paymentReference": "PAY_...",
     "payer": "0x...",
     "status": "PENDING",
     "message": "Payment signature verified. Awaiting INR delivery..."
   }
   ```

4. **Backend Processing**:
   ```typescript
   // Decode payment
   const decodedPayment = exact.evm.decodePayment(encodedPayment);
   
   // Verify signature using x402 facilitator
   const result = await verify(publicClient, decodedPayment, requirements);
   
   if (result.isValid) {
     // Store as PENDING (NOT settled yet!)
     await prisma.payment.create({
       data: {
         paymentReference,
         signature: encodedPayment,  // Store for later settlement
         status: 'PENDING',          // Important!
         transactionHash: null,      // No tx yet
         payer: result.payer,
         // ...
       }
     });
     
     // Return 200 OK immediately
     return { success: true, status: 'PENDING' };
   }
   ```

**Key Points**:
- ✅ Signature is verified (payment is valid)
- ✅ Payment stored as `PENDING`
- ✅ No on-chain transaction yet
- ✅ USDC still in user's wallet
- ✅ X-PAYMENT signature saved for later

---

### Step 2: INR Delivery & On-Chain Settlement

**Endpoint**: `POST /api/v1/payment/:id/settle`

**Flow**:
1. **Company Delivers INR**:
   ```
   - Company initiates bank transfer
   - Sends INR to customer's bank account
   - Waits for confirmation
   ```

2. **Delivery Confirmed**:
   ```
   - Bank webhook confirms delivery
   - OR manual verification by admin
   - OR customer confirms receipt
   ```

3. **Trigger On-Chain Settlement**:
   ```
   POST /api/v1/payment/123/settle
   
   Response: 200 OK
   {
     "success": true,
     "paymentId": 123,
     "status": "SETTLED",
     "transactionHash": "0x...",
     "message": "Payment settled on-chain successfully"
   }
   ```

4. **Backend Processing**:
   ```typescript
   // Get PENDING payment
   const payment = await prisma.payment.findUnique({ where: { id } });
   
   if (payment.status !== 'PENDING') {
     return { error: 'Payment already settled or failed' };
   }
   
   // Reconstruct requirements
   const requirements = x402Service.createPaymentRequirements(...);
   
   // Settle on-chain using saved signature
   const result = await settle(
     walletClient,  // Needs SETTLEMENT_PRIVATE_KEY
     exact.evm.decodePayment(payment.signature),
     requirements
   );
   
   if (result.success) {
     // Update status
     await prisma.payment.update({
       where: { id },
       data: {
         status: 'SETTLED',
         transactionHash: result.transaction,
       }
     });
     
     // Credit vault, trigger hedging, etc.
     return { success: true, transactionHash: result.transaction };
   }
   ```

**Key Points**:
- ✅ Only called AFTER INR delivery succeeds
- ✅ Uses saved X-PAYMENT signature
- ✅ Executes `transferWithAuthorization` on-chain
- ✅ USDC transferred to company wallet
- ✅ Payment marked as `SETTLED`
- ✅ Transaction hash recorded

---

## Payment States

```typescript
enum PaymentStatus {
  PENDING   = 'PENDING',   // Signature verified, not settled
  SETTLED   = 'SETTLED',   // On-chain settlement succeeded
  FAILED    = 'FAILED',    // Settlement failed
  CANCELLED = 'CANCELLED'  // Cancelled before settlement
}
```

### State Transitions:

```
PENDING
  │
  ├─→ SETTLED   (INR delivery succeeded → settlement succeeded)
  ├─→ FAILED    (INR delivery succeeded → settlement failed)
  └─→ CANCELLED (INR delivery failed → refund customer)
```

---

## Configuration Required

### SETTLEMENT_PRIVATE_KEY

The backend needs a private key to execute the on-chain settlement:

```bash
# .env
SETTLEMENT_PRIVATE_KEY=0x...  # Hot wallet for settlement
```

**Why?**
- The `settle()` function calls `transferWithAuthorization` on-chain
- Requires gas to execute the transaction
- This wallet doesn't need USDC, just enough ETH for gas
- The USDC comes from the user's signed permit

**Security Note**:
- This is a "hot wallet" (always online)
- Only needs gas, not USDC
- Keep minimal ETH balance
- Monitor for unauthorized usage

---

## Example Full Flow

### 1. User Initiates Payment

```typescript
// Frontend
const response = await fetch('/api/v1/payment/initiate', {
  method: 'POST',
  body: JSON.stringify({ qrData, amountINR: 100 })
});

// 402 Payment Required
const { accepts, paymentReference } = await response.json();
```

### 2. User Signs Permit

```typescript
// Frontend
const payment = await createX402Payment(walletClient, accepts[0]);

const response = await fetch('/api/v1/payment/initiate', {
  method: 'POST',
  headers: { 'X-PAYMENT': payment },
  body: JSON.stringify({ qrData, amountINR: 100 })
});

// 200 OK - Signature verified
const { paymentId, status } = await response.json();
// status === 'PENDING'
```

### 3. Company Delivers INR

```bash
# Internal system
# Transfer 100 INR to customer's bank account
# Wait for bank confirmation...
```

### 4. Confirm Delivery & Settle

```typescript
// Backend (automated or manual)
const response = await fetch(`/api/v1/payment/${paymentId}/settle`, {
  method: 'POST'
});

// 200 OK - Settlement succeeded
const { transactionHash, status } = await response.json();
// status === 'SETTLED'
// transactionHash === '0x...'
```

---

## Error Handling

### If INR Delivery Fails

```typescript
// DON'T call settle endpoint
// Mark payment as CANCELLED
await prisma.payment.update({
  where: { id: paymentId },
  data: { status: 'CANCELLED' }
});

// User's USDC is still in their wallet (signature never executed)
// Refund if needed
```

### If Settlement Fails

```typescript
// Settlement endpoint returns 500
{
  "error": "On-chain settlement failed",
  "details": "Insufficient gas" // or other error
}

// Payment marked as FAILED
// Investigate and retry, or refund customer
```

---

## Advantages of This Approach

1. **Customer Protection**
   - USDC only leaves wallet if INR delivery succeeds
   - No risk of losing money to failed delivery

2. **Company Protection**
   - Signature is verified upfront
   - Know payment is valid before delivering INR

3. **Flexibility**
   - Can cancel before settlement
   - Can batch settlements for gas efficiency
   - Can implement partial settlements

4. **Compliance**
   - Audit trail of signature → delivery → settlement
   - Can prove INR was delivered before USDC taken

5. **Scalability**
   - Settle payments in batches
   - Optimize gas costs
   - Queue settlements during low gas periods

---

## Next Steps

1. ✅ Configure `SETTLEMENT_PRIVATE_KEY` in environment
2. ✅ Test signature verification (Step 1)
3. ✅ Test on-chain settlement (Step 2)
4. 🚀 Integrate with INR delivery system
5. 🚀 Automate settlement after delivery confirmation
6. 🚀 Implement batch settlement for efficiency

---

## Summary

Your two-step flow is **the correct approach** for a payment platform:

1. **Verify First** - Check signature is valid
2. **Deliver Then** - Send INR to customer
3. **Settle Last** - Only take USDC if delivery succeeded

This protects both the customer and your company! 🎯
