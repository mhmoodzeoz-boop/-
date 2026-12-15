#!/usr/bin/env node
/**
 * Offline Activation Key Generator for TextilePro Desktop Lock
 * Usage: node scripts/keygen.cjs TXP-XXXX-XXXX-XXXX
 */
const crypto = require('crypto');

const LOCK_SECRET = 'TXP-FACTORY-ERP-HARDWARE-SALT-9F3A7C21';
const machineId = (process.argv[2] || '').trim().toUpperCase();

if (!machineId || !machineId.startsWith('TXP-')) {
  console.error('Usage: node scripts/keygen.cjs TXP-XXXX-XXXX-XXXX');
  process.exit(1);
}

const sig = crypto
  .createHmac('sha256', LOCK_SECRET)
  .update(`ACTIVATE::${machineId}`)
  .digest('hex')
  .toUpperCase();

const activationCode = `${sig.slice(0, 4)}-${sig.slice(4, 8)}-${sig.slice(8, 12)}`;
console.log('Machine ID     :', machineId);
console.log('Activation Code:', activationCode);
