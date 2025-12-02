const { decodeAbiParameters } = require('viem');

// Transaction data from the error (without the function selector)
const txData = '0xe3ee160e000000000000000000000000fc23834846a42ed1edc70f253cf1919c93eaba160000000000000000000000007ce3d5af5cf3b9bf753e10141a8d1eb98e129ce5000000000000000000000000000000000000000000000000000000000000e72400000000000000000000000000000000000000000000000000000000692d5abc00000000000000000000000000000000000000000000000000000000692d5d50212dec8ebdef98c3a9b757a007ef26fb30c01accb166b48ae777fc1c52c56464000000000000000000000000000000000000000000000000000000000000001bbbef0888e6c8abe3e2f7e02d715d3484644311d2a8fee881c06dfb52d7d47e0b11c3a9540438b3a476eca1eb4d735dab54dce8c147d5b4fe4e86c4c6b0d082e9';

// Function selector: 0xe3ee160e = transferWithAuthorization
const selector = txData.slice(0, 10);
const params = '0x' + txData.slice(10);

console.log('Function selector:', selector, '(transferWithAuthorization)');
console.log('\nRaw params length:', params.length - 2, 'chars =', (params.length - 2) / 2, 'bytes');

// Decode parameters
const decoded = decodeAbiParameters(
  [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' },
    { name: 'v', type: 'uint8' },
    { name: 'r', type: 'bytes32' },
    { name: 's', type: 'bytes32' },
  ],
  params
);

console.log('\nDecoded parameters:');
console.log('from:', decoded[0]);
console.log('to:', decoded[1]);
console.log('value:', decoded[2].toString());
console.log('validAfter:', decoded[3].toString());
console.log('validBefore:', decoded[4].toString());
console.log('nonce:', decoded[5]);
console.log('v:', decoded[6]);
console.log('r:', decoded[7]);
console.log('s:', decoded[8]);

// Reconstruct the signature
const v = decoded[6].toString(16).padStart(2, '0');
const r = decoded[7].slice(2);
const s = decoded[8].slice(2);
const reconstructedSig = `0x${r}${s}${v}`;

console.log('\nReconstructed signature:', reconstructedSig);
console.log('Expected signature:     0xbbef0888e6c8abe3e2f7e02d715d3484644311d2a8fee881c06dfb52d7d47e0b11c3a9540438b3a476eca1eb4d735dab54dce8c147d5b4fe4e86c4c6b0d082e91b');
console.log('Match:', reconstructedSig.toLowerCase() === '0xbbef0888e6c8abe3e2f7e02d715d3484644311d2a8fee881c06dfb52d7d47e0b11c3a9540438b3a476eca1eb4d735dab54dce8c147d5b4fe4e86c4c6b0d082e91b'.toLowerCase() ? '✅' : '❌');
