# 🎨 Phase 4: Frontend Development Plan

## Goal
Build a React frontend that allows users to:
1. Scan Indian UPI QR codes
2. Enter payment amount in INR
3. Connect their Web3 wallet
4. Send USDC on Base Sepolia
5. Track payment status

## Components to Build

### 1. QR Scanner Component
- **File:** `src/components/QRScanner.tsx`
- **Features:**
  - Camera-based scanning
  - File upload option
  - Parse UPI QR codes
  - Extract payee details

### 2. Payment Flow Pages
- **File:** `src/pages/PaymentFlow.tsx`
- **Steps:**
  1. Scan QR / Enter UPI ID
  2. Enter amount (INR)
  3. Connect wallet
  4. Review payment
  5. Send USDC transaction
  6. Confirmation

### 3. Wallet Connection
- **File:** `src/components/WalletConnect.tsx`
- **Features:**
  - Web3Modal integration
  - Base Sepolia network
  - Account display
  - USDC balance

### 4. Admin Dashboard
- **File:** `src/pages/AdminDashboard.tsx`
- **Features:**
  - Payment history
  - Batch statistics
  - LP provider status
  - Vault health

### 5. Payment Tracking
- **File:** `src/pages/PaymentStatus.tsx`
- **Features:**
  - Real-time status updates
  - Transaction explorer link
  - Settlement tracking

## Tech Stack

- **UI Framework:** React 18
- **Styling:** Tailwind CSS
- **Routing:** React Router v6
- **State:** React Query (TanStack)
- **Web3:** wagmi + viem
- **QR:** html5-qrcode
- **HTTP:** axios

## Let's Build! 🚀
