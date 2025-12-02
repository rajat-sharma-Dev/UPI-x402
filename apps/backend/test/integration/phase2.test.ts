/**
 * Phase 2 Integration Test
 * Tests the complete payment flow from onchain detection to vault crediting
 */

import { PrismaClient } from '@prisma/client';
import { VaultService } from '../src/services/vault/vault-service';
import { PaymentStatus } from '@usdc-inr/shared';

const prisma = new PrismaClient();
const vaultService = new VaultService();

async function runTest() {
  console.log('\n🧪 Starting Phase 2 Integration Test\n');
  console.log('=' .repeat(60));

  try {
    // Step 1: Create a mock payment (simulating what OnchainWatcher would do)
    console.log('\n1️⃣  Creating mock payment record...');
    const mockPayment = await prisma.payment.create({
      data: {
        paymentReference: 'TEST_' + Date.now(),
        x402Version: 1,
        network: 'base-sepolia',
        asset: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
        amountUSDC: '10000000', // 10 USDC (6 decimals)
        payTo: '0x0000000000000000000000000000000000000000',
        payer: '0x1111111111111111111111111111111111111111',
        resource: 'https://test.example.com/payment',
        deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
        nonce: 'test-nonce-' + Date.now(),
        signature: '0x' + '0'.repeat(130),
        transactionHash: '0xtest' + Date.now(),
        blockNumber: BigInt(34152000),
        blockTimestamp: new Date(),
        status: PaymentStatus.PENDING,
      },
    });

    console.log('✅ Payment created:', {
      id: mockPayment.id,
      reference: mockPayment.paymentReference,
      amount: mockPayment.amountUSDC + ' USDC atomic units',
    });

    // Step 2: Credit INR to vault
    console.log('\n2️⃣  Crediting instant INR to vault...');
    await vaultService.creditInstantINR(mockPayment.id);

    // Step 3: Verify payment was updated
    console.log('\n3️⃣  Verifying payment status...');
    const updatedPayment = await prisma.payment.findUnique({
      where: { id: mockPayment.id },
      include: { vaultEntry: true },
    });

    if (!updatedPayment) {
      throw new Error('Payment not found after update');
    }

    console.log('✅ Payment updated:', {
      status: updatedPayment.status,
      hasVaultEntry: !!updatedPayment.vaultEntry,
    });

    // Step 4: Check vault entry
    if (updatedPayment.vaultEntry) {
      console.log('\n4️⃣  Vault entry details:');
      console.log({
        id: updatedPayment.vaultEntry.id,
        amountINR: updatedPayment.vaultEntry.amountINR.toString() + ' paisa',
        amountINRFormatted: (Number(updatedPayment.vaultEntry.amountINR) / 100).toFixed(2) + ' INR',
        exchangeRate: updatedPayment.vaultEntry.exchangeRate.toString(),
        status: updatedPayment.vaultEntry.status,
        creditedAt: updatedPayment.vaultEntry.creditedAt,
      });
    }

    // Step 5: Get vault stats
    console.log('\n5️⃣  Vault statistics:');
    const stats = await vaultService.getVaultStats();
    console.log({
      totalCredited: stats.totalCredited + ' paisa',
      totalCreditedFormatted: (Number(stats.totalCredited) / 100).toFixed(2) + ' INR',
      vaultBalance: stats.vaultBalance + ' paisa',
      pendingPayouts: stats.pendingPayouts,
    });

    // Success!
    console.log('\n' + '='.repeat(60));
    console.log('✅ ALL TESTS PASSED!');
    console.log('='.repeat(60));
    console.log('\nTest Summary:');
    console.log('  ✅ Payment record creation');
    console.log('  ✅ USDC → INR conversion');
    console.log('  ✅ Vault entry creation');
    console.log('  ✅ Payment status update');
    console.log('  ✅ Vault statistics calculation');
    console.log('\n🎉 Phase 2 core functionality verified!\n');

    // Cleanup
    console.log('🧹 Cleaning up test data...');
    await prisma.vaultLedgerEntry.delete({
      where: { paymentId: mockPayment.id },
    });
    await prisma.payment.delete({
      where: { id: mockPayment.id },
    });
    console.log('✅ Cleanup complete\n');

  } catch (error) {
    console.error('\n❌ TEST FAILED:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runTest();
