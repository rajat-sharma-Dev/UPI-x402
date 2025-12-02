const { verifyTypedData } = require('viem');

// Data from the backend logs
const domain = {
  name: 'USD Coin',
  version: '2',
  chainId: 84532,
  verifyingContract: '0x036CbD53842c5426634e7929541eC2318f3dCF7e'
};

const types = {
  TransferWithAuthorization: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' },
  ]
};

const message = {
  from: '0xfc23834846a42eD1edC70f253CF1919c93EAbA16',
  to: '0x7ce3d5aF5Cf3b9Bf753E10141A8D1eb98e129CE5',
  value: '59172',
  validAfter: '1764580028',
  validBefore: '1764580688',
  nonce: '0x212dec8ebdef98c3a9b757a007ef26fb30c01accb166b48ae777fc1c52c56464'
};

const signature = '0xbbef0888e6c8abe3e2f7e02d715d3484644311d2a8fee881c06dfb52d7d47e0b11c3a9540438b3a476eca1eb4d735dab54dce8c147d5b4fe4e86c4c6b0d082e91b';

const expectedSigner = '0xfc23834846a42eD1edC70f253CF1919c93EAbA16';

async function main() {
  try {
    const valid = await verifyTypedData({
      address: expectedSigner,
      domain,
      types,
      primaryType: 'TransferWithAuthorization',
      message,
      signature
    });

    console.log('Signature verification:', {
      expectedSigner,
      signature,
      valid: valid ? '✅ VALID' : '❌ INVALID',
      domain,
      message
    });

    if (!valid) {
      console.log('\n❌ Signature does NOT match the expected signer!');
      console.log('This means either:');
      console.log('1. Wrong domain parameters');
      console.log('2. Wrong message parameters');
      console.log('3. Signature was created by different address');
    } else {
      console.log('\n✅ Signature is VALID - issue must be elsewhere');
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

main().catch(console.error);
