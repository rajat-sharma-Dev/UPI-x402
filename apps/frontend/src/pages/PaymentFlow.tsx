/**
 * Payment Flow Page
 * 
 * Main payment flow with x402 protocol:
 * Scan QR → Enter Amount → Connect Wallet → Sign x402 Payment → Complete
 */

import { useState } from 'react';
import { useAccount, useWalletClient } from 'wagmi';
import { QRScanner } from '../components/QRScanner';
import { WalletConnect } from '../components/WalletConnect';
import { makeX402Request } from '../services/x402-payment';

enum PaymentStep {
  SCAN_QR = 'SCAN_QR',
  ENTER_AMOUNT = 'ENTER_AMOUNT',
  CONNECT_WALLET = 'CONNECT_WALLET',
  REVIEW = 'REVIEW',
  SENDING = 'SENDING',
  COMPLETE = 'COMPLETE',
}

interface UPIData {
  upiId: string;
  payeeName?: string;
  amount?: number;
  transactionNote?: string;
}

// Mock exchange rate (will be fetched from backend in production)
const EXCHANGE_RATE = 84.5; // 1 USDC = 84.5 INR

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4021';

export function PaymentFlow() {
  const [step, setStep] = useState<PaymentStep>(PaymentStep.SCAN_QR);
  const [upiData, setUpiData] = useState<UPIData | null>(null);
  const [amountINR, setAmountINR] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [paymentReference, setPaymentReference] = useState<string>('');

  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();

  const handleQRScan = (data: UPIData) => {
    setUpiData(data);
    if (data.amount) {
      // QR had amount embedded
      setAmountINR((data.amount / 100).toString());
    }
    setStep(PaymentStep.ENTER_AMOUNT);
  };

  const handleAmountSubmit = () => {
    if (!amountINR || parseFloat(amountINR) <= 0) {
      setError('Please enter a valid amount');
      return;
    }
    setError('');
    if (isConnected) {
      setStep(PaymentStep.REVIEW);
    } else {
      setStep(PaymentStep.CONNECT_WALLET);
    }
  };

  const handleWalletConnected = () => {
    if (isConnected) {
      setStep(PaymentStep.REVIEW);
    }
  };

  const calculateUSDC = () => {
    const inr = parseFloat(amountINR);
    return (inr / EXCHANGE_RATE).toFixed(2);
  };

  const handleSendPayment = async () => {
    if (!upiData || !amountINR || !walletClient) return;

    try {
      setStep(PaymentStep.SENDING);
      setError('');
      
      // Make x402-protected request
      // This will:
      // 1. Get 402 Payment Required on first request
      // 2. Sign EIP-712 payment payload
      // 3. Retry with X-PAYMENT header
      // 4. Get 200 OK when payment is accepted
      const response = await makeX402Request(
        `${API_BASE_URL}/api/v1/payment/initiate`,
        walletClient as any, // Type assertion to handle viem version mismatch
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            qrData: JSON.stringify(upiData),
            amountINR: parseFloat(amountINR),
          }),
        }
      );

      if (response.ok) {
        const result = await response.json();
        setPaymentReference(result.paymentReference);
        setStep(PaymentStep.COMPLETE);
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Payment failed');
      }
    } catch (err: any) {
      console.error('Payment error:', err);
      setError(err.message || 'Failed to process payment');
      setStep(PaymentStep.REVIEW);
    }
  };

  // Remove the old transaction confirmation watcher
  // x402 settlement happens on backend via facilitator

  // Render appropriate step
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">
            USDC → INR Payment
          </h1>
          <p className="text-gray-600">
            Send USDC, merchant receives INR instantly
          </p>
        </div>

        {/* Progress Steps */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
          <div className="flex items-center justify-between">
            {[
              { key: PaymentStep.SCAN_QR, label: 'Scan' },
              { key: PaymentStep.ENTER_AMOUNT, label: 'Amount' },
              { key: PaymentStep.CONNECT_WALLET, label: 'Wallet' },
              { key: PaymentStep.REVIEW, label: 'Review' },
              { key: PaymentStep.COMPLETE, label: 'Done' },
            ].map((s, index) => (
              <div key={s.key} className="flex items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
                    step === s.key || (step === PaymentStep.SENDING && s.key === PaymentStep.REVIEW)
                      ? 'bg-blue-600 text-white'
                      : getStepOrder(step) > index
                      ? 'bg-green-500 text-white'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {getStepOrder(step) > index ? '✓' : index + 1}
                </div>
                {index < 4 && (
                  <div className={`w-12 h-1 mx-1 ${getStepOrder(step) > index ? 'bg-green-500' : 'bg-gray-200'}`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        {/* Step Content */}
        {step === PaymentStep.SCAN_QR && (
          <QRScanner onScan={handleQRScan} onError={setError} />
        )}

        {step === PaymentStep.ENTER_AMOUNT && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Enter Amount</h2>
            
            {upiData && (
              <div className="mb-6 p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-gray-600">Paying to:</p>
                <p className="font-semibold text-gray-800">{upiData.payeeName || upiData.upiId}</p>
                <p className="text-sm text-gray-600 font-mono">{upiData.upiId}</p>
              </div>
            )}

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Amount (INR)
              </label>
              <input
                type="number"
                value={amountINR}
                onChange={(e) => setAmountINR(e.target.value)}
                placeholder="0.00"
                className="w-full px-4 py-3 text-2xl font-semibold border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
              />
            </div>

            {amountINR && parseFloat(amountINR) > 0 && (
              <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">You will send approximately:</p>
                <p className="text-2xl font-bold text-blue-600">
                  {calculateUSDC()} USDC
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Exchange rate: 1 USDC = {EXCHANGE_RATE} INR
                </p>
              </div>
            )}

            <button
              onClick={handleAmountSubmit}
              className="w-full py-3 px-4 rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              Continue
            </button>
          </div>
        )}

        {step === PaymentStep.CONNECT_WALLET && (
          <div>
            <WalletConnect />
            {isConnected && (
              <button
                onClick={handleWalletConnected}
                className="w-full mt-4 py-3 px-4 rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              >
                Continue
              </button>
            )}
          </div>
        )}

        {step === PaymentStep.REVIEW && upiData && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-bold text-gray-800 mb-6">Review Payment</h2>

            <div className="space-y-4">
              <div className="flex justify-between pb-3 border-b">
                <span className="text-gray-600">Recipient</span>
                <span className="font-semibold">{upiData.payeeName || upiData.upiId}</span>
              </div>

              <div className="flex justify-between pb-3 border-b">
                <span className="text-gray-600">UPI ID</span>
                <span className="font-mono text-sm">{upiData.upiId}</span>
              </div>

              <div className="flex justify-between pb-3 border-b">
                <span className="text-gray-600">Amount (INR)</span>
                <span className="font-semibold text-lg">₹{amountINR}</span>
              </div>

              <div className="flex justify-between pb-3 border-b">
                <span className="text-gray-600">Amount (USDC)</span>
                <span className="font-semibold text-lg">{calculateUSDC()} USDC</span>
              </div>

              <div className="flex justify-between pb-3 border-b">
                <span className="text-gray-600">From</span>
                <span className="font-mono text-sm">{address?.slice(0, 10)}...</span>
              </div>
            </div>

            <div className="mt-6 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
              <p className="text-sm text-gray-700">
                ⚠️ <strong>Please verify:</strong> Make sure the recipient details are correct.
                Crypto transactions cannot be reversed.
              </p>
            </div>

            <button
              onClick={handleSendPayment}
              className="w-full mt-6 py-4 px-4 rounded-lg font-bold text-white bg-green-600 hover:bg-green-700 transition-colors text-lg"
            >
              Send Payment
            </button>
          </div>
        )}

        {step === PaymentStep.SENDING && (
          <div className="bg-white rounded-lg shadow-lg p-8 text-center">
            <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto mb-4"></div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">
              Signing x402 Payment...
            </h2>
            <p className="text-gray-600">
              Please sign the payment in your wallet
            </p>
          </div>
        )}

        {step === PaymentStep.COMPLETE && (
          <div className="bg-white rounded-lg shadow-lg p-8 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-4xl">✅</span>
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">
              Payment Accepted!
            </h2>
            <p className="text-gray-600 mb-6">
              Your USDC payment is being processed. The merchant will receive INR shortly.
            </p>

            <div className="bg-blue-50 rounded-lg p-4 mb-6">
              <p className="text-sm text-gray-600 mb-2">Payment Reference:</p>
              <p className="font-mono text-sm break-all">{paymentReference}</p>
            </div>

            <button
              onClick={() => {
                setStep(PaymentStep.SCAN_QR);
                setUpiData(null);
                setAmountINR('');
                setError('');
                setPaymentReference('');
              }}
              className="w-full py-3 px-4 rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              Make Another Payment
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Helper function to get step order
function getStepOrder(step: PaymentStep): number {
  const order = {
    [PaymentStep.SCAN_QR]: 0,
    [PaymentStep.ENTER_AMOUNT]: 1,
    [PaymentStep.CONNECT_WALLET]: 2,
    [PaymentStep.REVIEW]: 3,
    [PaymentStep.SENDING]: 3,
    [PaymentStep.COMPLETE]: 4,
  };
  return order[step];
}
