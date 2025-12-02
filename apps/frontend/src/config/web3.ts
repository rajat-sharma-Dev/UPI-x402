/**
 * Web3 Configuration
 * 
 * Wagmi and Web3Modal setup for Base Sepolia
 */

import { createConfig, http } from 'wagmi';
import { baseSepolia } from 'wagmi/chains';
import { injected, walletConnect } from 'wagmi/connectors';

// WalletConnect Project ID (get from https://cloud.walletconnect.com)
const projectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || 'demo-project-id';

export const config = createConfig({
  chains: [baseSepolia],
  connectors: [
    injected(),
    walletConnect({ projectId }),
  ],
  transports: {
    [baseSepolia.id]: http(),
  },
});

// USDC Contract Address on Base Sepolia
export const USDC_CONTRACT_ADDRESS = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';

// Receiver Address (your platform's USDC receiver)
export const RECEIVER_ADDRESS = import.meta.env.VITE_RECEIVER_ADDRESS || '0x7ce3d5aF5Cf3b9Bf753E10141A8D1eb98e129CE5';

// Backend API URL
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4021/api/v1';
