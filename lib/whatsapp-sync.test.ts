import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSuspensionReason,
  selectAccountsForSuspension,
} from './whatsapp-sync';

const sample = [
  { id: '1', email: 'a@test.com', name: 'Ana', phone: '61999990001' },
  { id: '2', email: 'b@test.com', name: 'Bia', phone: '61999990002' },
  { id: '3', email: 'c@test.com', name: 'Cris', phone: '61999990003' },
];

test('selectAccountsForSuspension suspends all when selectedIds is omitted', () => {
  const result = selectAccountsForSuspension(sample);
  assert.equal(result.aSuspender.length, 3);
  assert.equal(result.mantidasAtivasCount, 0);
});

test('selectAccountsForSuspension suspends only chosen accounts when selectedIds is provided', () => {
  const result = selectAccountsForSuspension(sample, ['2']);
  assert.deepEqual(result.aSuspender.map((x) => x.id), ['2']);
  assert.equal(result.mantidasAtivasCount, 2);
});

test('selectAccountsForSuspension keeps all active when selectedIds is empty array', () => {
  const result = selectAccountsForSuspension(sample, []);
  assert.equal(result.aSuspender.length, 0);
  assert.equal(result.mantidasAtivasCount, 3);
});

test('buildSuspensionReason explains why the account was flagged', () => {
  const reason = buildSuspensionReason('61999990001', 120);
  assert.match(reason, /61999990001/);
  assert.match(reason, /120/);
  assert.match(reason, /não encontrado/i);
});
