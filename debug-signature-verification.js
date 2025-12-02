/**
 * Debug script to verify TransferWithAuthorization signature
 * This helps diagnose why the x402 facilitator is rejecting signatures
 */

const { createPublicClient, http, recoverTypedDataAddress, verifyTypedData } = require('viem');
const { baseSepolia } = require('viem/chains');

// Configuration
const NETWORK = 'base-sepolia';
const USDC_ADDRESS = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';

// Sample payment from logs
const payment = {
  signature: '0x4d7b6b9ead868b4629c337f84c766588615b746a056db91b13c922eaeb20854c6059508d5d5a1471c5fd3b466ef01e18794a5dbbec8192cc6729c7bea443286d1b',
  authorization: {
    from: '0xfc23834846a42eD1edC70f253CF1919c93EAbA16',
    to: '0x7ce3d5aF5Cf3b9Bf753E10141A8D1eb98e129CE5',
    value: '59172',
    validAfter: '1764573505',
    validBefore: '1764574165',
    nonce: '0x92b72cf359252ab2d8b0144a38f19ae099caa7e54fd1512b5b1265284aecea71'
  }
};

const authorizationTypes = {
  TransferWithAuthorization: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' }
  ]
};

async function debugSignature() {
  console.log('🔍 Debugging TransferWithAuthorization Signature\n');
  
  const client = createPublicClient({
    chain: baseSepolia,
    transport: http(),
  });
  
  // Try different domain configurations
  const domains = [
    // Configuration 1: Standard USD Coin
    {
      name: 'Configuration 1 (Standard)',
      domain: {
        name: 'USD Coin',
        version: '2',
        chainId: baseSepolia.id,
        verifyingContract: USDC_ADDRESS
      }
    },
    // Configuration 2: Without chainId type conversion
    {
      name: 'Configuration 2 (BigInt chainId)',
      domain: {
        name: 'USD Coin',
        version: '2',
        chainId: BigInt(baseSepolia.id),
        verifyingContract: USDC_ADDRESS
      }
    },
    // Configuration 3: Lowercase verifyingContract
    {
      name: 'Configuration 3 (Lowercase address)',
      domain: {
        name: 'USD Coin',
        version: '2',
        chainId: baseSepolia.id,
        verifyingContract: USDC_ADDRESS.toLowerCase()
      }
    }
  ];
  
  // Try different message formats
  const messages = [
    // Message 1: All strings
    {
      name: 'Message 1 (All strings)',
      message: {
        from: payment.authorization.from,
        to: payment.authorization.to,
        value: payment.authorization.value,
        validAfter: payment.authorization.validAfter,
        validBefore: payment.authorization.validBefore,
        nonce: payment.authorization.nonce
      }
    },
    // Message 2: BigInt for numeric values
    {
      name: 'Message 2 (BigInt values)',
      message: {
        from: payment.authorization.from,
        to: payment.authorization.to,
        value: BigInt(payment.authorization.value),
        validAfter: BigInt(payment.authorization.validAfter),
        validBefore: BigInt(payment.authorization.validBefore),
        nonce: payment.authorization.nonce
      }
    },
    // Message 3: Lowercase addresses
    {
      name: 'Message 3 (Lowercase addresses)',
      message: {
        from: payment.authorization.from.toLowerCase(),
        to: payment.authorization.to.toLowerCase(),
        value: payment.authorization.value,
        validAfter: payment.authorization.validAfter,
        validBefore: payment.authorization.validBefore,
        nonce: payment.authorization.nonce
      }
    }
  ];
  
  console.log('Testing signature recovery with different configurations...\n');
  
  for (const domainConfig of domains) {
    for (const messageConfig of messages) {
      try {
        console.log(`\n📋 ${domainConfig.name} + ${messageConfig.name}`);
        console.log('Domain:', JSON.stringify(domainConfig.domain, (k, v) => 
          typeof v === 'bigint' ? v.toString() : v, 2));
        
        const typedData = {
          types: authorizationTypes,
          primaryType: 'TransferWithAuthorization',
          domain: domainConfig.domain,
          message: messageConfig.message
        };
        
        // Recover address from signature
        const recoveredAddress = await recoverTypedDataAddress({
          ...typedData,
          signature: payment.signature
        });
        
        console.log('✅ Recovered address:', recoveredAddress);
        console.log('Expected address:', payment.authorization.from);
        console.log('Match:', recoveredAddress.toLowerCase() === payment.authorization.from.toLowerCase());
        
        // Try verifyTypedData (what x402 uses)
        try {
          const isValid = await client.verifyTypedData({
            address: payment.authorization.from,
            ...typedData,
            signature: payment.signature
          });
          
          console.log('🔐 verifyTypedData result:', isValid);
        } catch (verifyError) {
          console.log('❌ verifyTypedData failed:', verifyError.message);
        }
        
      } catch (error) {
        console.log('❌ Error:', error.message);
      }
    }
  }
  
  // Check if it's a smart wallet
  console.log('\n\n🔍 Checking if address is a smart wallet...');
  const code = await client.getCode({ address: payment.authorization.from });
  console.log('Contract code:', code);
  console.log('Is smart wallet:', code && code !== '0x');
}

debugSignature().catch(console.error);
