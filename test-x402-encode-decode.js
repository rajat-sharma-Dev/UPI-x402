const { exact } = require('x402/schemes');

// Test what format x402 expects
const testPayload = {
  x402Version: 1,
  scheme: 'exact',
  network: 'base-sepolia',
  payload: {
    signature: '0x4e2812b462358c0b0339ab84419f28cbf0fe3c54f018b121160bbe42e0482dd67f040669895b4c65e74279bbe822e3e519e46e275f67b44ee11aa9bed1661af71b',
    authorization: {
      from: '0xfc23834846a42eD1edC70f253CF1919c93EAbA16',
      to: '0x7ce3d5aF5Cf3b9Bf753E10141A8D1eb98e129CE5',
      value: '130177',
      validAfter: '1764580939',
      validBefore: '1764581539',
      nonce: '0x0d5c64deb8de08cc8ad1561f3677b07bfc601af19ef6afefa492099f3c860ac4'
    }
  }
};

console.log('Testing x402 encode/decode...\n');

// Encode
const encoded = exact.evm.encodePayment(testPayload);
console.log('Encoded:', encoded.substring(0, 100) + '...\n');

// Decode it back
const decoded = exact.evm.decodePayment(encoded);
console.log('Decoded payload:', JSON.stringify(decoded, null, 2));

// Check what the facilitator needs
console.log('\n--- What facilitator.settle expects ---');
console.log('Check x402 source code for settle function signature');
