/**
 * Decode the transferWithAuthorization call data
 * to see what parameters are being sent to USDC contract
 */

const { decodeAbiParameters, parseAbiParameters } = require('viem');

// Transaction data from the error log
const data = '0xe3ee160e000000000000000000000000fc23834846a42ed1edc70f253cf1919c93eaba160000000000000000000000007ce3d5af5cf3b9bf753e10141a8d1eb98e129ce5000000000000000000000000000000000000000000000000000000000001ce4700000000000000000000000000000000000000000000000000000000692d472000000000000000000000000000000000000000000000000000000000692d49b45c7c6235402ff6fe29100ee312e1bedc5345c88a1b631bdb5ae6a2229fbf525f000000000000000000000000000000000000000000000000000000000000001cca9da543f5d70fd9dc3b4d72288d436d7e6814ed7ab6531883a24cb2d49bb7a94f813b789b04a2c64cf6ec2c58bfab5e0bccc652cdd0097b4c20accca5e46a22';

// Function signature for transferWithAuthorization
// transferWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s)
const functionSelector = data.slice(0, 10);
const params = '0x' + data.slice(10);

console.log('🔍 Decoding transferWithAuthorization call\n');
console.log('Function selector:', functionSelector);
console.log('Expected: 0xe3ee160e (transferWithAuthorization)\n');

try {
  const decoded = decodeAbiParameters(
    parseAbiParameters('address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s'),
    params
  );

  console.log('📋 Decoded parameters:\n');
  console.log('from (payer):', decoded[0]);
  console.log('to (payee):', decoded[1]);
  console.log('value (amount):', decoded[2].toString());
  console.log('validAfter:', decoded[3].toString(), '(', new Date(Number(decoded[3]) * 1000).toISOString(), ')');
  console.log('validBefore:', decoded[4].toString(), '(', new Date(Number(decoded[4]) * 1000).toISOString(), ')');
  console.log('nonce:', decoded[5]);
  console.log('\n🔐 Signature components:');
  console.log('v:', decoded[6]);
  console.log('r:', decoded[7]);
  console.log('s:', decoded[8]);

  // Reconstruct the full signature
  const signature = '0x' + 
    decoded[7].slice(2) + // r (without 0x)
    decoded[8].slice(2) + // s (without 0x)
    decoded[6].toString(16).padStart(2, '0'); // v as hex

  console.log('\n🔐 Full signature (reconstructed):', signature);
  console.log('Signature length:', signature.length - 2, 'bytes (', (signature.length - 2) / 2, ')');

  // Expected signature from logs
  const expectedSignature = '0xca9da543f5d70fd9dc3b4d72288d436d7e6814ed7ab6531883a24cb2d49bb7a94f813b789b04a2c64cf6ec2c58bfab5e0bccc652cdd0097b4c20accca5e46a221c';
  console.log('\n📊 Comparison:');
  console.log('Expected signature:', expectedSignature);
  console.log('Actual signature:  ', signature);
  console.log('Match:', signature.toLowerCase() === expectedSignature.toLowerCase());

} catch (error) {
  console.error('❌ Error decoding:', error.message);
}

// Also check the authorization message that should have been signed
console.log('\n\n📝 EIP-712 Message that should have been signed:\n');
console.log(JSON.stringify({
  domain: {
    name: 'USD Coin',
    version: '2',
    chainId: 84532,
    verifyingContract: '0x036CbD53842c5426634e7929541eC2318f3dCF7e'
  },
  types: {
    TransferWithAuthorization: [
      { name: 'from', type: 'address' },
      { name: 'to', type: 'address' },
      { name: 'value', type: 'uint256' },
      { name: 'validAfter', type: 'uint256' },
      { name: 'validBefore', type: 'uint256' },
      { name: 'nonce', type: 'bytes32' }
    ]
  },
  primaryType: 'TransferWithAuthorization',
  message: {
    from: '0xfc23834846a42eD1edC70f253CF1919c93EAbA16',
    to: '0x7ce3d5aF5Cf3b9Bf753E10141A8D1eb98e129CE5',
    value: '118343',
    validAfter: '1764575008',
    validBefore: '1764575668',
    nonce: '0x5c7c6235402ff6fe29100ee312e1bedc5345c88a1b631bdb5ae6a2229fbf525f'
  }
}, null, 2));
