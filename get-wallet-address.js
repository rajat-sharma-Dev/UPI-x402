#!/usr/bin/env node

/**
 * Helper script to get wallet address from private key
 * Usage: node get-wallet-address.js <private-key>
 */

const crypto = require('crypto');

// Simple function to derive address from private key
function getAddressFromPrivateKey(privateKey) {
  // Remove 0x prefix if present
  const key = privateKey.startsWith('0x') ? privateKey.slice(2) : privateKey;
  
  if (key.length !== 64) {
    console.error('❌ Invalid private key length. Must be 64 hex characters (32 bytes)');
    process.exit(1);
  }
  
  console.log('\n✅ Private Key Valid');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Private Key:', `0x${key}`);
  console.log('\n⚠️  To get the wallet address, use one of these methods:');
  console.log('\n1. Import to MetaMask:');
  console.log('   - Open MetaMask → Account menu → Import Account');
  console.log('   - Paste private key → Import');
  console.log('   - Copy the address shown');
  console.log('\n2. Use viem/ethers:');
  console.log('   npm install viem');
  console.log('   Then run:');
  console.log(`   node -e "const {privateKeyToAccount} = require('viem/accounts'); console.log(privateKeyToAccount('0x${key}').address)"`);
  console.log('\n3. Fund with Base Sepolia ETH:');
  console.log('   https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

// Generate new private key if no argument provided
if (process.argv.length < 3) {
  console.log('\n🔑 Generating new private key for settlement wallet...\n');
  const privateKey = '0x' + crypto.randomBytes(32).toString('hex');
  getAddressFromPrivateKey(privateKey);
  console.log('📝 Next steps:');
  console.log('1. Copy the private key above');
  console.log('2. Add to .env: SETTLEMENT_PRIVATE_KEY=<private-key>');
  console.log('3. Import to MetaMask to get the address');
  console.log('4. Fund with Base Sepolia ETH from faucet\n');
} else {
  const privateKey = process.argv[2];
  getAddressFromPrivateKey(privateKey);
}
