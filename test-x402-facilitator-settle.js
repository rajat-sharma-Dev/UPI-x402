const { exact } = require('x402/schemes');
const { settle } = require('x402/facilitator');
const { createWalletClient, http, createPublicClient } = require('viem');
const { baseSepolia } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');

// Get settlement key from env
const SETTLEMENT_KEY = process.env.SETTLEMENT_PRIVATE_KEY;

async function main() {
  if (!SETTLEMENT_KEY) {
    console.error('SETTLEMENT_PRIVATE_KEY not set');
    return;
  }

  const account = privateKeyToAccount(SETTLEMENT_KEY);
  
  const walletClient = createWalletClient({
    account,
    chain: baseSepolia,
    transport: http()
  });

  const publicClient = createPublicClient({
    chain: baseSepolia,
    transport: http()
  });

  // Add public actions to wallet client
  const client = Object.assign(walletClient, {
    getChainId: () => publicClient.getChainId(),
    readContract: (...args) => publicClient.readContract(...args),
    waitForTransactionReceipt: (...args) => publicClient.waitForTransactionReceipt(...args),
  });

  // Example payment payload (from logs)
  const encodedPayment = 'eyJ4NDAyVmVyc2lvbiI6MSwic2NoZW1lIjoiZXhhY3QiLCJuZXR3b3JrIjoiYmFzZS1zZXBvbGlhIiwicGF5bG9hZCI6eyJzaWduYXR1cmUiOiIweDRlMjgxMmI0NjIzNThjMGIwMzM5YWI4NDQxOWYyOGNiZjBmZTNjNTRmMDE4YjEyMTE2MGJiZTQyZTA0ODJkZDY3ZjA0MDY2OTg5NWI0YzY1ZTc0Mjc5YmJlODIyZTNlNTE5ZTQ2ZTI3NWY2N2I0NGVlMTFhYTliZWQxNjYxYWY3MWIiLCJhdXRob3JpemF0aW9uIjp7ImZyb20iOiIweGZjMjM4MzQ4NDZhNDJlRDFlZEM3MGYyNTNDRjE5MTljOTNFQWJBMTYiLCJ0byI6IjB4N2NlM2Q1YUY1Q2YzYjlCZjc1M0UxMDE0MUE4RDFlYjk4ZTEyOUNFNSIsInZhbHVlIjoiMTMwMTc3IiwidmFsaWRBZnRlciI6IjE3NjQ1ODA5MzkiLCJ2YWxpZEJlZm9yZSI6IjE3NjQ1ODE1MzkiLCJub25jZSI6IjB4MGQ1YzY0ZGViOGRlMDhjYzhhZDE1NjFmMzY3N2IwN2JmYzYwMWFmMTllZjZhZmVmYTQ5MjA5OWYzYzg2MGFjNCJ9fX0=';

  const requirements = {
    scheme: 'exact',
    network: 'base-sepolia',
    maxAmountRequired: '130177',
    resource: 'http://localhost:4021/api/v1/payment/initiate',
    description: 'USDC payment for 11 INR',
    mimeType: '',
    payTo: '0x7ce3d5aF5Cf3b9Bf753E10141A8D1eb98e129CE5',
    maxTimeoutSeconds: 60,
    asset: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
    outputSchema: undefined,
    extra: {
      name: 'USD Coin',
      version: '2'
    }
  };

  console.log('Decoding payment...');
  const decodedPayment = exact.evm.decodePayment(encodedPayment);
  console.log('Decoded payment:', JSON.stringify(decodedPayment, null, 2));

  console.log('\nCalling x402 facilitator settle...');
  try {
    const settleResponse = await settle(
      client,
      decodedPayment,
      requirements
    );

    console.log('\n✅ Settlement response:', JSON.stringify(settleResponse, null, 2));
  } catch (error) {
    console.error('\n❌ Settlement error:', error.message);
    console.error('Full error:', error);
  }
}

main().catch(console.error);
