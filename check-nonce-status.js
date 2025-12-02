const { createPublicClient, http } = require('viem');
const { baseSepolia } = require('viem/chains');

const USDC_ADDRESS = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';
const PAYER = '0xfc23834846a42eD1edC70f253CF1919c93EAbA16';
const NONCE = '0x212dec8ebdef98c3a9b757a007ef26fb30c01accb166b48ae777fc1c52c56464';

const ABI = [{
  inputs: [{ name: 'authorizer', type: 'address' }, { name: 'nonce', type: 'bytes32' }],
  name: 'authorizationState',
  outputs: [{ name: '', type: 'bool' }],
  stateMutability: 'view',
  type: 'function'
}];

async function main() {
  const client = createPublicClient({
    chain: baseSepolia,
    transport: http()
  });

  const isUsed = await client.readContract({
    address: USDC_ADDRESS,
    abi: ABI,
    functionName: 'authorizationState',
    args: [PAYER, NONCE]
  });

  console.log('Nonce status:', {
    payer: PAYER,
    nonce: NONCE,
    isUsed,
    status: isUsed ? '❌ ALREADY USED' : '✅ AVAILABLE'
  });
}

main().catch(console.error);
