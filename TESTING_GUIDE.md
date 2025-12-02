# 🚀 Quick Test Guide - USDC → INR Payment Platform

**Last Updated:** November 26, 2025  
**Phase:** 4 Complete (Frontend Live)

---

## 🌐 Running Services

### Start Everything
```bash
# Terminal 1: Start Docker (PostgreSQL + Redis)
cd /Users/rajatsharma/Desktop/Stealth
docker-compose up -d

# Terminal 2: Start Backend
cd apps/backend
npm run dev

# Terminal 3: Start Frontend
cd apps/frontend
npm run dev
```

### Service URLs
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:4021
- **Admin Dashboard:** http://localhost:5173/admin
- **Payment Flow:** http://localhost:5173/pay

---

## 🧪 End-to-End Payment Test

### Prerequisites
1. ✅ MetaMask installed
2. ✅ Connected to Base Sepolia testnet
3. ✅ Have test USDC in wallet
4. ✅ Have test ETH for gas

### Get Test Tokens
```
Base Sepolia Faucet: https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet
USDC Contract: 0x036CbD53842c5426634e7929541eC2318f3dCF7e

1. Get ETH from faucet (for gas)
2. Get USDC from faucet or swap
```

### Step-by-Step Test

#### 1. Generate Test UPI QR Code
**Option A: Use Online Generator**
- Visit: https://www.qr-code-generator.com/
- Format: `upi://pay?pa=merchant@upi&pn=Test%20Merchant&am=100&cu=INR`
- Generate QR code
- Download image

**Option B: Use Sample UPI String**
```
upi://pay?pa=testmerchant@paytm&pn=Test%20Shop&am=500&cu=INR&tn=Test%20Payment
```

#### 2. Test Payment Flow
1. Open http://localhost:5173
2. Click "🚀 Start Payment"
3. Click "📁 Upload QR Image" or use camera
4. Upload/scan your test QR code
5. Verify merchant details displayed
6. Enter amount (e.g., 100 INR)
7. See USDC equivalent (~1.18 USDC at 84.5 rate)
8. Click "Continue"
9. Connect wallet (MetaMask)
10. Review payment details
11. Click "Send Payment"
12. Approve in MetaMask
13. Wait for confirmation (~2 seconds)
14. See success screen with TX hash
15. Click "View on Block Explorer"

**Expected Result:** ✅ Transaction confirmed on BaseScan

#### 3. Verify Backend Received Payment
```bash
# Check backend logs
tail -f apps/backend/logs/combined.log

# Look for:
# - "Processing USDC transfer" message
# - "Adding payment to batch" message
# - Payment ID and amount
```

#### 4. Check Admin Dashboard
1. Open http://localhost:5173/admin
2. Verify "Current Batch" shows your payment
3. Check "Total USDC" increased
4. Check "Payments" count increased
5. Verify "Accumulation Time" is running

#### 5. Monitor Batch Settlement
```bash
# If batch threshold met ($10k or 10 minutes)
# Watch for:
# - "Batch threshold met" log
# - "Requesting LP quotes" log
# - "3 LP quotes received" log
# - "Best quote selected" log
# - "Settlement created" log
```

---

## 🔍 Backend API Tests

### Health Check
```bash
curl http://localhost:4021/health
```
**Expected:**
```json
{
  "status": "ok",
  "timestamp": "2025-11-26T...",
  "uptime": 123.45,
  "environment": "development"
}
```

### Detailed Health
```bash
curl http://localhost:4021/health/detailed
```
**Expected:**
```json
{
  "status": "healthy",
  "services": {
    "database": "healthy",
    "redis": "healthy",
    "onchainWatcher": "running"
  },
  "metrics": {
    "currentBlock": 34192694,
    "paymentsProcessed": 3
  }
}
```

### Batch Statistics
```bash
curl http://localhost:4021/api/v1/admin/batch/stats
```
**Expected:**
```json
{
  "currentBatch": {
    "totalUSDC": "3905.86",
    "paymentCount": 3,
    "accumulationTime": 523,
    "thresholdMet": false
  },
  "stats": {
    "totalBatches": 0,
    "totalSettled": "0",
    "averageBatchSize": "0"
  }
}
```

### LP Providers
```bash
curl http://localhost:4021/api/v1/admin/lp/providers
```
**Expected:**
```json
{
  "providers": [
    {
      "id": "mock-lp",
      "name": "Mock LP",
      "isActive": true,
      "quoteCount": 0,
      "totalSettled": "0"
    },
    {
      "id": "otc-desk-1",
      "name": "OTC Desk 1",
      "isActive": true,
      "quoteCount": 0,
      "totalSettled": "0"
    },
    {
      "id": "otc-desk-2",
      "name": "OTC Desk 2",
      "isActive": true,
      "quoteCount": 0,
      "totalSettled": "0"
    }
  ]
}
```

---

## 📊 Database Queries

### Check Payments
```sql
-- Connect to PostgreSQL
docker exec -it stealth-postgres-1 psql -U postgres -d usdc_inr_payments

-- View all payments
SELECT id, "txHash", "usdcAmount", "inrAmount", status, "createdAt" 
FROM "Payment" 
ORDER BY "createdAt" DESC 
LIMIT 10;

-- View current batch
SELECT * FROM "UsdcBatch" 
WHERE status = 'ACCUMULATING' 
ORDER BY "createdAt" DESC 
LIMIT 1;

-- View vault balance
SELECT SUM("inrAmount") as total_inr 
FROM "VaultLedgerEntry" 
WHERE type = 'CREDIT';
```

---

## 🐛 Common Issues & Fixes

### Frontend Not Loading
```bash
# Clear node_modules and reinstall
cd apps/frontend
rm -rf node_modules
npm install
npm run dev
```

### Backend Not Starting
```bash
# Check if port is in use
lsof -i :4021

# Kill process if needed
kill -9 <PID>

# Restart backend
cd apps/backend
npm run dev
```

### Database Connection Error
```bash
# Restart PostgreSQL
docker-compose restart postgres

# Check PostgreSQL logs
docker logs stealth-postgres-1
```

### Wallet Not Connecting
1. Check MetaMask is unlocked
2. Verify on Base Sepolia network (Chain ID: 84532)
3. Clear site permissions in MetaMask
4. Refresh page

### Transaction Failing
1. Check you have enough USDC
2. Check you have ETH for gas (~0.001 ETH)
3. Verify contract address: `0x036CbD53842c5426634e7929541eC2318f3dCF7e`
4. Check network (must be Base Sepolia)

---

## 📸 Screenshot Test Checklist

### Homepage (/)
- [ ] Hero section displays
- [ ] "Start Payment" button works
- [ ] "Admin Dashboard" button works
- [ ] Features grid shows 3 cards
- [ ] "How It Works" section visible
- [ ] Tech stack section visible
- [ ] Footer displays

### Payment Flow (/pay)
- [ ] Step 1: QR scanner loads
- [ ] Camera permission requested
- [ ] File upload works
- [ ] UPI parsing works
- [ ] Step 2: Amount input displays
- [ ] INR to USDC conversion shows
- [ ] Step 3: Wallet connect works
- [ ] Step 4: Review screen shows all details
- [ ] Step 5: Transaction sends
- [ ] Loading spinner shows
- [ ] Step 6: Success screen displays
- [ ] Block explorer link works

### Admin Dashboard (/admin)
- [ ] Current batch card displays
- [ ] Statistics cards show data
- [ ] LP providers table loads
- [ ] Auto-refresh toggle works
- [ ] Manual refresh button works
- [ ] No console errors

---

## 🎯 Performance Tests

### Frontend Load Time
```bash
# Open DevTools Network tab
# Reload page
# Check metrics:
# - First Contentful Paint: <1s
# - Time to Interactive: <2s
# - Total bundle size: ~500KB
```

### API Response Time
```bash
# Install httpstat
brew install httpstat

# Test health endpoint
httpstat http://localhost:4021/health

# Expected: <50ms response time
```

### Transaction Speed
```
Typical Base Sepolia transaction:
- Sign: ~2s (user approval)
- Submit: <1s
- Confirm: ~2s (block time)
Total: ~5s end-to-end
```

---

## 📝 Test Results Template

```
Date: [DATE]
Tester: [NAME]
Version: Phase 4

✅ PASS / ❌ FAIL

Frontend:
- [ ] Homepage loads
- [ ] Payment flow completes
- [ ] Admin dashboard shows data
- [ ] Wallet connects
- [ ] QR scanner works

Backend:
- [ ] Health endpoint responds
- [ ] Payment recorded in DB
- [ ] Batch accumulates
- [ ] LP providers initialized
- [ ] Logs show correct data

Blockchain:
- [ ] Transaction confirmed
- [ ] Correct amount transferred
- [ ] Block explorer shows TX
- [ ] Watcher detects payment

Notes:
[Add any issues or observations]
```

---

## 🔗 Quick Links

### Documentation
- [Phase 4 Complete](/PHASE4_COMPLETE.md)
- [Project Status](/PROJECT_STATUS.md)
- [LP Batch Settlement](/LP_BATCH_SETTLEMENT_COMPLETE.md)

### Blockchain
- [Base Sepolia Explorer](https://sepolia.basescan.org/)
- [USDC Contract](https://sepolia.basescan.org/token/0x036CbD53842c5426634e7929541eC2318f3dCF7e)
- [Base Sepolia Faucet](https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet)

### APIs
- Health: http://localhost:4021/health
- Batch Stats: http://localhost:4021/api/v1/admin/batch/stats
- LP Providers: http://localhost:4021/api/v1/admin/lp/providers

---

**Happy Testing! 🎉**
