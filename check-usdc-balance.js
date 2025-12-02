const { createPublicClient, http, formatUnits } = require('viem');
const { baseSepolia } = require('viem/chains');

const USDC_ADDRESS = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';
const PAYER = '0xfc23834846a42eD1edC70f253CF1919c93EAbA16';
const REQUIRED_AMOUNT = '59172'; // 6 decimals

const ABI = [{
  inputs: [{ name: 'account', type: 'address' }],
  name: 'balanceOf',
  outputs: [{ name: '', type: 'uint256' }],
  stateMutability: 'view',
  type: 'function'
}];

async function main() {
  const client = createPublicClient({
    chain: baseSepolia,
    transport: http()
  });

  const balance = await client.readContract({
    address: USDC_ADDRESS,
    abi: ABI,
    functionName: 'balanceOf',
    args: [PAYER]
  });

  const balanceFormatted = formatUnits(balance, 6);
  const requiredFormatted = formatUnits(BigInt(REQUIRED_AMOUNT), 6);

  console.log('USDC Balance Check:');
  console.log('Payer:', PAYER);
  console.log('Balance:', balanceFormatted, 'USDC');
  console.log('Required:', requiredFormatted, 'USDC');
  console.log('Sufficient:', balance >= BigInt(REQUIRED_AMOUNT) ? '✅ YES' : '❌ NO');
  
  if (balance < BigInt(REQUIRED_AMOUNT)) {
    console.log('\n❌ INSUFFICIENT BALANCE - This is the problem!');
    console.log('Shortfall:', formatUnits(BigInt(REQUIRED_AMOUNT) - balance, 6), 'USDC');
  }
}

main().catch(console.error);
