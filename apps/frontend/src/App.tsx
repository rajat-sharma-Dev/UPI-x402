/**
 * Main App Component
 * 
 * USDC → INR Payment Platform Frontend
 * Phase 4: Full Payment Flow with Web3 Integration
 */

import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { config } from './config/web3';
import { PaymentFlow } from './pages/PaymentFlow';
import { AdminDashboard } from './pages/AdminDashboard';
import { WalletConnect } from './components/WalletConnect';

// Create query client
const queryClient = new QueryClient();

function HomePage() {
  return (
    <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="space-y-8">
        {/* Hero Section */}
        <div className="text-center">
          <h2 className="text-4xl font-bold mb-4 text-gray-800">
            Instant USDC to INR Payments
          </h2>
          <p className="text-xl text-gray-600 mb-8">
            Scan any UPI QR code and pay instantly with USDC
          </p>
          <Link
            to="/pay"
            className="inline-block px-8 py-4 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors text-lg"
          >
            🚀 Start Payment
          </Link>
          <Link
            to="/admin"
            className="inline-block ml-4 px-8 py-4 bg-gray-600 text-white font-semibold rounded-lg hover:bg-gray-700 transition-colors text-lg"
          >
            🔧 Admin Dashboard
          </Link>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-3 gap-6 mt-12">
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="text-3xl mb-3">📱</div>
            <h3 className="font-semibold mb-2 text-gray-800">Scan QR Code</h3>
            <p className="text-gray-600 text-sm">
              Use your camera or upload a UPI QR code image
            </p>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="text-3xl mb-3">💸</div>
            <h3 className="font-semibold mb-2 text-gray-800">Pay with USDC</h3>
            <p className="text-gray-600 text-sm">
              Send USDC from your wallet on Base Sepolia
            </p>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="text-3xl mb-3">⚡</div>
            <h3 className="font-semibold mb-2 text-gray-800">Instant Settlement</h3>
            <p className="text-gray-600 text-sm">
              Merchant receives INR via UPI/bank transfer
            </p>
          </div>
        </div>

        {/* How it Works */}
        <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200 mt-12">
          <h3 className="text-2xl font-bold text-gray-800 mb-6">How It Works</h3>
          <div className="space-y-4">
            <div className="flex items-start space-x-4">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="font-bold text-blue-600">1</span>
              </div>
              <div>
                <h4 className="font-semibold text-gray-800">Scan UPI QR Code</h4>
                <p className="text-gray-600 text-sm">Scan merchant's UPI QR code or enter UPI ID manually</p>
              </div>
            </div>
            <div className="flex items-start space-x-4">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="font-bold text-blue-600">2</span>
              </div>
              <div>
                <h4 className="font-semibold text-gray-800">Enter Amount in INR</h4>
                <p className="text-gray-600 text-sm">System shows equivalent USDC amount at current rates</p>
              </div>
            </div>
            <div className="flex items-start space-x-4">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="font-bold text-blue-600">3</span>
              </div>
              <div>
                <h4 className="font-semibold text-gray-800">Send USDC</h4>
                <p className="text-gray-600 text-sm">Sign transaction with your wallet (MetaMask, WalletConnect, etc.)</p>
              </div>
            </div>
            <div className="flex items-start space-x-4">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="font-bold text-blue-600">4</span>
              </div>
              <div>
                <h4 className="font-semibold text-gray-800">Merchant Gets INR</h4>
                <p className="text-gray-600 text-sm">Platform converts USDC → INR and pays merchant via PSP</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tech Stack */}
        <div className="bg-gradient-to-br from-blue-50 to-purple-50 p-8 rounded-lg border border-blue-200 mt-8">
          <h3 className="text-2xl font-bold text-gray-800 mb-4">✅ Production Features</h3>
          <div className="grid md:grid-cols-2 gap-4 text-sm">
            <div>
              <h4 className="font-semibold text-gray-800 mb-2">Backend</h4>
              <ul className="space-y-1 text-gray-700">
                <li>✅ x402 Payment Request Protocol</li>
                <li>✅ USDC Onchain Watcher (Base Sepolia)</li>
                <li>✅ Batch Settlement with LP Adapters</li>
                <li>✅ PSP Integration (Razorpay/Stripe)</li>
                <li>✅ Vault Ledger & Health Monitoring</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-800 mb-2">Frontend</h4>
              <ul className="space-y-1 text-gray-700">
                <li>✅ QR Code Scanner (Camera + Upload)</li>
                <li>✅ Web3 Wallet Integration (wagmi)</li>
                <li>✅ Multi-step Payment Flow</li>
                <li>✅ Real-time Transaction Tracking</li>
                <li>⏳ Admin Dashboard (Coming Soon)</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function App() {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <Router>
          <div className="min-h-screen flex flex-col bg-gray-50">
            {/* Header */}
            <header className="bg-white shadow-sm">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                <div className="flex justify-between items-center">
                  <Link to="/" className="flex items-center space-x-2 hover:opacity-80 transition-opacity">
                    <h1 className="text-2xl font-bold text-blue-600">
                      💸 USDC → INR
                    </h1>
                  </Link>
                  <WalletConnect />
                </div>
              </div>
            </header>

            {/* Routes */}
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/pay" element={<PaymentFlow />} />
              <Route path="/admin" element={<AdminDashboard />} />
            </Routes>

            {/* Footer */}
            <footer className="bg-white border-t mt-auto">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                <p className="text-center text-gray-600 text-sm">
                  Built with x402 Payment Request Protocol • Base Sepolia Testnet • {new Date().getFullYear()}
                </p>
              </div>
            </footer>
          </div>
        </Router>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

export default App;
