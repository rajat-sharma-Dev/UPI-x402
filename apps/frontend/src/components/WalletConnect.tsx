/**
 * Wallet Connect Component
 * 
 * Web3 wallet connection and account display
 */

import { useAccount, useConnect, useDisconnect, useBalance } from 'wagmi';
import { baseSepolia } from 'wagmi/chains';
import { USDC_CONTRACT_ADDRESS } from '../config/web3';

export function WalletConnect() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();

  // Get USDC balance
  const { data: usdcBalance } = useBalance({
    address,
    token: USDC_CONTRACT_ADDRESS as `0x${string}`,
    chainId: baseSepolia.id,
  });

  // Get native ETH balance
  const { data: ethBalance } = useBalance({
    address,
    chainId: baseSepolia.id,
  });

  const formatAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  if (isConnected && address) {
    return (
      <div className="bg-white rounded-lg shadow-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-800">Connected Wallet</h3>
          <button
            onClick={() => disconnect()}
            className="text-sm text-red-600 hover:text-red-700 font-medium"
          >
            Disconnect
          </button>
        </div>

        {/* Address */}
        <div className="mb-4">
          <p className="text-sm text-gray-600 mb-1">Address</p>
          <p className="font-mono text-gray-800 bg-gray-100 px-3 py-2 rounded">
            {formatAddress(address)}
          </p>
        </div>

        {/* Balances */}
        <div className="grid grid-cols-2 gap-4">
          {/* USDC Balance */}
          <div className="bg-blue-50 rounded-lg p-4">
            <p className="text-xs text-gray-600 mb-1">USDC Balance</p>
            <p className="text-2xl font-bold text-blue-600">
              {usdcBalance ? parseFloat(usdcBalance.formatted).toFixed(2) : '0.00'}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {usdcBalance?.symbol || 'USDC'}
            </p>
          </div>

          {/* ETH Balance (for gas) */}
          <div className="bg-purple-50 rounded-lg p-4">
            <p className="text-xs text-gray-600 mb-1">ETH (Gas)</p>
            <p className="text-2xl font-bold text-purple-600">
              {ethBalance ? parseFloat(ethBalance.formatted).toFixed(4) : '0.0000'}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {ethBalance?.symbol || 'ETH'}
            </p>
          </div>
        </div>

        {/* Network Info */}
        <div className="mt-4 p-3 bg-green-50 rounded-lg">
          <p className="text-xs text-green-700">
            ✅ Connected to <strong>Base Sepolia</strong> testnet
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">Connect Your Wallet</h3>
      
      <p className="text-sm text-gray-600 mb-6">
        Connect your Web3 wallet to send USDC payments on Base Sepolia testnet.
      </p>

      <div className="space-y-3">
        {connectors.map((connector) => (
          <button
            key={connector.id}
            onClick={() => connect({ connector, chainId: baseSepolia.id })}
            disabled={isPending}
            className="w-full py-3 px-4 rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {isPending ? 'Connecting...' : `Connect with ${connector.name}`}
          </button>
        ))}
      </div>

      {/* Instructions */}
      <div className="mt-6 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
        <p className="text-sm text-gray-700">
          <strong>First time?</strong> You'll need:
        </p>
        <ul className="text-sm text-gray-600 mt-2 space-y-1 list-disc list-inside">
          <li>A Web3 wallet (MetaMask, Coinbase Wallet, etc.)</li>
          <li>Base Sepolia ETH for gas fees</li>
          <li>USDC on Base Sepolia testnet</li>
        </ul>
      </div>
    </div>
  );
}
