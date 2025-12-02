const { createWalletClient, http, createPublicClient } = require('viem');
const { baseSepolia } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');

const USDC_ADDRESS = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';

// Settlement wallet (from env)
const SETTLEMENT_KEY = process.env.SETTLEMENT_PRIVATE_KEY;

const ABI = [{
  inputs: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' },
    { name: 'v', type: 'uint8' },
    { name: 'r', type: 'bytes32' },
    { name: 's', type: 'bytes32' }
  ],
  name: 'transferWithAuthorization',
  outputs: [],
  stateMutability: 'nonpayable',
  type: 'function'
}];

async function main() {
  if (!SETTLEMENT_KEY) {
    console.error('SETTLEMENT_PRIVATE_KEY not set');
    return;
  }

  const account = privateKeyToAccount(SETTLEMENT_KEY);
  
  const publicClient = createPublicClient({
    chain: baseSepolia,
    transport: http()
  });

  const walletClient = createWalletClient({
    account,
    chain: baseSepolia,
    transport: http()
  });

  // Parameters from the failed transaction
  const from = '0xfc23834846a42eD1edC70f253CF1919c93EAbA16';
  const to = '0x7ce3d5aF5Cf3b9Bf753E10141A8D1eb98e129CE5';
  const value = BigInt('59172');
  const validAfter = BigInt('1764580028');
  const validBefore = BigInt('1764580688');
  const nonce = '0x212dec8ebdef98c3a9b757a007ef26fb30c01accb166b48ae777fc1c52c56464';
  const v = 27;
  const r = '0xbbef0888e6c8abe3e2f7e02d715d3484644311d2a8fee881c06dfb52d7d47e0b';
  const s = '0x11c3a9540438b3a476eca1eb4d735dab54dce8c147d5b4fe4e86c4c6b0d082e9';

  console.log('Testing direct call to transferWithAuthorization...');
  console.log('Settlement wallet:', account.address);
  console.log('Payer (from):', from);
  console.log('Payee (to):', to);

  try {
    // Try simulating first
    const { request } = await publicClient.simulateContract({
      address: USDC_ADDRESS,
      abi: ABI,
      functionName: 'transferWithAuthorization',
      args: [from, to, value, validAfter, validBefore, nonce, v, r, s],
      account
    });

    console.log('\n✅ Simulation successful!');
    console.log('This means the signature and parameters are valid.');
    console.log('\nThe issue must be with how the x402 facilitator is calling it.');
    
  } catch (error) {
    console.error('\n❌ Simulation failed:', error.shortMessage || error.message);
    console.error('\nFull error:', error);
  }
}

main().catch(console.error);
