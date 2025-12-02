# 🚀 Quick Reference - Current System

## ✅ What's Working NOW

### Payment Flow (USDC → Vault)
```
User sends USDC on Base Sepolia
    ↓
OnchainWatcher detects (5-10s)
    ↓
Payment created (PENDING)
    ↓
VaultService credits INR
    ↓
Payment verified + Vault entry (CREDITED)
```

**Status:** ✅ **FULLY OPERATIONAL**

---

## 🔧 Quick Commands

### Check System Status
```bash
# All-in-one test
./test-phase2.sh

# Individual checks
curl http://localhost:4021/health | jq .
curl http://localhost:4021/api/v1/admin/watcher/status | jq .
curl http://localhost:4021/api/v1/admin/vault/stats | jq .
```

### Database Queries
```bash
# Check payments
docker exec usdcinr-postgres psql -U postgres -d usdcinr -c \
  "SELECT \"paymentReference\", status, \"amountUSDC\" FROM \"Payment\";"

# Check vault entries  
docker exec usdcinr-postgres psql -U postgres -d usdcinr -c \
  "SELECT \"amountINR\", \"exchangeRate\", status FROM \"VaultLedgerEntry\";"

# Vault balance in INR
docker exec usdcinr-postgres psql -U postgres -d usdcinr -c \
  "SELECT SUM(\"amountINR\")/100.0 as total_inr FROM \"VaultLedgerEntry\";"
```

### Server Control
```bash
# Restart backend
cd apps/backend && npm run dev

# View logs
tail -f apps/backend/logs/combined.log
tail -f apps/backend/logs/error.log

# Stop all
docker-compose down
```

---

## 📊 Current Data

**Live Payment Processed:**
- Amount: 10 USDC
- INR: ₹845.00
- Status: VERIFIED
- Vault: CREDITED (pending payout)

**Watcher State:**
- Block: 34152400+
- Polling: Every 5s
- Status: ACTIVE

**Vault Balance:**
- Total: ₹845.00
- Pending: 1 payout

---

## ⏳ What's Next (Needs Your Approval)

### Phase 3 - PSP Integration
1. Get Razorpay credentials
2. Get Stripe credentials  
3. Implement payout adapters
4. Add hedging engine

### Phase 4 - Frontend
1. Research UPI QR formats
2. Build QR scanner
3. Create payment UI
4. Add wallet connection

---

**All documentation in:** `PROJECT_STATUS.md` and `PHASE2_VERIFIED_COMPLETE.md`
