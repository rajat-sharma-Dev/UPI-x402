# USDC → INR Instant QR Payments Platform

Production-grade web platform for instant USDC to INR payments using the **x402 Payment Request Protocol** (Coinbase model).

**Current Status:** ✅ **Phase 2 Complete** - Onchain Watcher + Vault Service Operational

## 📊 Development Progress

- ✅ **Phase 1:** Project Setup + Infrastructure (Complete)
- ✅ **Phase 2:** Onchain Watcher + Vault Service (Complete)
- ⏳ **Phase 3:** PSP Integration + Hedging (Next)
- ⏳ **Phase 4:** Frontend + QR Scanning (Pending)

## 🏗️ Architecture

- **Frontend**: React + Vite + TypeScript + Tailwind CSS
  - Wallet connection (Web3Modal + viem)
  - QR scanner (camera + file upload)
  - x402 payment client
  - KYC flow + PIN management

- **Backend**: Node.js + Express + TypeScript + Prisma
  - x402 Payment Service (custom implementation)
  - Onchain Watcher (Base Sepolia/Mainnet)
  - Vault & Ledger Service
  - PSP Adapter Layer (Razorpay/Stripe)
  - Hedging Engine (stubbed for Phase 2)
  - Compliance Service (KYC/KYT)

## 🚀 Quick Start

### Prerequisites

- Node.js >= 18
- npm >= 9 (using npm workspaces, not pnpm)
- Docker & Docker Compose
- Alchemy API key (for Base Sepolia RPC)

### 1. Install Dependencies

```bash
# Install all workspace dependencies
npm install --legacy-peer-deps
```

### 2. Start Infrastructure

```bash
# Start PostgreSQL and Redis
docker-compose up -d

# Verify containers are running
docker ps
```

### 3. Environment Setup

```bash
# Backend environment
cp apps/backend/.env.example apps/backend/.env

# Edit apps/backend/.env and configure:
# - NODE_PROVIDER_URL (get from Alchemy/Infura)
# - RECEIVER_WALLET_ADDRESS (your USDC receiver address)
# - USDC_CONTRACT_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e
```

### 4. Database Setup

```bash
# Run Prisma migrations
cd apps/backend
npx prisma migrate dev
npx prisma generate
```

### 5. Start Development Servers

```bash
# Terminal 1 - Backend (with onchain watcher)
npm run dev --workspace=apps/backend

# Terminal 2 - Frontend (when Phase 4 ready)
npm run dev --workspace=apps/frontend
```

### 6. Test Phase 2 Features

```bash
# Run automated tests
./test-phase2.sh

# Or manually test endpoints
curl http://localhost:4021/health | jq .
curl http://localhost:4021/api/v1/admin/watcher/status | jq .
curl http://localhost:4021/api/v1/admin/vault/stats | jq .
```

## 📁 Project Structure

```
├── apps/
│   ├── frontend/          # React app (Vite)
│   │   ├── src/
│   │   │   ├── components/  # UI components
│   │   │   ├── pages/       # Route pages
│   │   │   ├── services/    # API clients, x402 client
│   │   │   └── styles/      # Tailwind styles
│   │   └── package.json
│   │
│   └── backend/           # Express API
│       ├── src/
│       │   ├── routes/      # API routes
│       │   ├── services/    # Business logic
│       │   │   ├── x402/            # x402 payment service
│       │   │   ├── onchain-watcher/ # Chain monitoring
│       │   │   ├── vault/           # Ledger & vault
│       │   │   ├── psp-adapters/    # Razorpay/Stripe
│       │   │   ├── hedging/         # USDC→INR hedging (TODO)
│       │   │   └── compliance/      # KYC/KYT (TODO)
│       │   ├── middleware/  # Express middleware
│       │   └── config/      # Configuration
│       ├── prisma/
│       │   └── schema.prisma
│       └── package.json
│
└── packages/
    └── shared/            # Shared types & constants
        └── src/
            ├── types/       # TypeScript types
            └── constants/   # Network configs, tokens
```

## 🧪 Testing

### Test x402 Payment Flow

```bash
# 1. Start the backend
cd apps/backend
npm run dev --workspace=apps/backend

# 2. Test payment endpoint
curl http://localhost:4021/api/v1/payment/test

# Should return 402 Payment Required with x402 PaymentRequirements
```

### Test with Frontend

1. Start both servers: `npm run dev`
2. Open http://localhost:5173
3. Connect wallet (MetaMask with Base Sepolia)
4. Scan/upload QR code
5. Sign x402 payment payload
6. Transaction confirmed on-chain
7. Vault credits payee INR

## 🔐 Security Notes

- **No hot wallet custody**: Uses static receiver address (configurable per region)
- **Frontend key management**: Uses Web Crypto API + session storage
- **PII encryption**: All sensitive data encrypted at rest (KMS integration TODO)
- **Idempotency**: All payment endpoints are idempotent
- **Audit logs**: All state transitions logged to database

## 📚 x402 Implementation

This platform implements the **official x402 Payment Request Protocol** per Coinbase specification:

- Custom implementation (not middleware) for delayed settlement
- Supports Base Sepolia (testnet) and Base Mainnet
- Uses Coinbase facilitator for payment verification
- EIP-712 signature verification
- Canonical JSON payload generation

**Spec location**: `documentation of x402.txt` and `advancedx402.txt`

## 🛠️ Development Workflow

### Adding a New Feature

1. Create feature branch: `git checkout -b feat/your-feature`
2. Implement with tests
3. Commit with Conventional Commits: `feat: add feature description`
4. Create PR with:
   - Title: `<area>: <description>` (e.g., `backend: add PSP adapter`)
   - Test instructions
   - Required env vars
   - Security review notes

### Database Changes

```bash
# 1. Edit prisma/schema.prisma
# 2. Create migration
npx prisma migrate dev

# 3. Generate Prisma client
npx prisma generate
```

### Running Tests

```bash
# Unit tests
npm test

# Integration tests (requires running containers)
docker-compose up -d
npm run test:integration

# E2E tests (requires testnet RPC + PSP sandbox)
npm run test:e2e
```

## 🚨 Incident Runbook

### Payment Not Credited

1. Check onchain watcher logs: `docker logs backend`
2. Verify transaction on [BaseScan](https://sepolia.basescan.org)
3. Check vault ledger: `npx prisma studio` → `payments` table
4. If tx confirmed but not credited: manual reconciliation via admin API

### PSP Payout Failed

1. Check PSP adapter logs
2. Verify PSP dashboard (Razorpay/Stripe)
3. Retry via admin API: `POST /api/v1/admin/psp/retry/:paymentId`
4. If retry fails > 3x: escalate to ops + use fallback PSP

### Hedging Failed (TODO - Phase 2)

See hedging engine documentation when implemented.

## 🔗 Useful Links

- [x402 Protocol Docs](https://x402.org)
- [Coinbase CDP x402 Quickstart](https://docs.cdp.coinbase.com/x402)
- [Base Sepolia Faucet](https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet)
- [Razorpay Test Mode](https://razorpay.com/docs/payments/payments/test-card-details/)
- [Stripe Testing](https://stripe.com/docs/testing)

## 📝 TODO / Roadmap

- [ ] Phase 1: ✅ Scaffold + x402 service + test endpoint (Complete)
- [ ] Phase 2: ✅ Onchain watcher + vault ledger (Complete)
- [ ] Phase 3: PSP adapters (Razorpay/Stripe implementation)
- [ ] Phase 4: Frontend QR scanner + payment flow
- [ ] Phase 5: Hedging engine (AMM/CEX routing)
- [ ] Phase 6: Compliance (Coinbase KYC + KYT)
- [ ] Phase 7: Admin UI + reconciliation dashboard
- [ ] Phase 8: E2E tests + staging deployment

## 🤝 Support

For questions or issues:
1. Check this README and inline code comments
2. Review x402 spec documents
3. Check [Coinbase x402 Discord](https://discord.gg/cdp)

---

**Built with ❤️ for instant USDC→INR settlements**
