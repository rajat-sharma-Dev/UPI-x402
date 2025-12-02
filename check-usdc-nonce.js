/**
 * Check if a nonce has been used in the USDC contract
 * This could explain why the signature is rejected during settlement
 */

const { createPublicClient, http } = require('viem');
const { baseSepolia } = require('viem/chains');

const USDC_ADDRESS = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';
const PAYER_ADDRESS = '0xfc23834846a42eD1edC70f253CF1919c93EAbA16';
const NONCE = '0x5c7c6235402ff6fe29100ee312e1bedc5345c88a1b631bdb5ae6a2229fbf525f';

// USDC ABI for authorizationState
const usdcABI = [
  {
    inputs: [
      { name: 'authorizer', type: 'address' },
      { name: 'nonce', type: 'bytes32' }
    ],
    name: 'authorizationState',
    outputs: [
      { name: '', type: 'bool' }
    ],
    stateMutability: 'view',
    type: 'function'
  }
];

async function checkNonceUsage() {
  console.log('🔍 Checking USDC nonce usage\n');
  
  const client = createPublicClient({
    chain: baseSepolia,
    transport: http(),
  });

  try {
    // Check if nonce has been used
    const isUsed = await client.readContract({
      address: USDC_ADDRESS,
      abi: usdcABI,
      functionName: 'authorizationState',
      args: [PAYER_ADDRESS, NONCE],
    });

    console.log('USDC Contract:', USDC_ADDRESS);
    console.log('Payer:', PAYER_ADDRESS);
    console.log('Nonce:', NONCE);
    console.log('\n🔐 Nonce status:', isUsed ? '❌ ALREADY USED' : '✅ Available');
    
    if (isUsed) {
      console.log('\n⚠️  This nonce has already been used!');
      console.log('This is why settlement is failing.');
      console.log('\nSolution: The frontend must generate a NEW random nonce for each payment.');
      console.log('The nonce should never be reused.');
    } else {
      console.log('\n✅ Nonce is available - the issue is something else.');
    }

  } catch (error) {
    console.error('❌ Error checking nonce:', error.message);
  }
}

checkNonceUsage();
