import { describe, it as test } from 'vitest';
import assert from 'node:assert/strict';
import { botEventOf, formatBotDate, formatBotMessage } from './finance-bot-format';

describe('finance bot messages', () => {
  test('deposit success matches the agreed format', () => {
    const text = formatBotMessage({
      kind: 'deposit', event: 'success', amount: 300, uid: '6114050',
      orderSn: '202610211792596007378051', createdAt: '2026-10-21T14:50:07Z',
    });
    assert.equal(text, [
      '✅ Deposit Successfully Completed',
      '💰 Amount: ৳300.00',
      '👤 UserId: 6114050',
      '📄 Order No: 202610211792596007378051',
      '📅 Date & Time: 21-10-2026 20:50:07',
      '----------------------------------',
      'Status: ✅ Successfully deposited',
    ].join('\n'));
  });
  test('withdrawal rejection includes withdraw type and rejected status', () => {
    const text = formatBotMessage({
      kind: 'withdrawal', event: 'failed', amount: 2050, uid: '6114030', withdrawType: 'USDT',
      orderSn: 'W2026100517911619761251', createdAt: '2026-10-05T00:59:36Z',
    });
    assert.ok(text.startsWith('❌ Withdrawal Rejected\n💰 Amount: ৳2,050.00'));
    assert.ok(text.includes('💳 Withdraw Type: USDT'));
    assert.ok(text.endsWith('Status: ❌ Rejected'));
  });
  test('pending deposit header and status', () => {
    const text = formatBotMessage({
      kind: 'deposit', event: 'pending', amount: 722.84, uid: '1687141',
      orderSn: 'X1', createdAt: '2026-10-17T07:04:24Z',
    });
    assert.ok(text.startsWith('🟡 New Deposit is on pending'));
    assert.ok(text.endsWith('Status: ⏳ Pending'));
  });
  test('dates are shown in Bangladesh time', () => {
    assert.equal(formatBotDate('2026-10-04T17:15:16Z'), '04-10-2026 23:15:16');
  });
  test('paid deposits and successful withdrawals both count as success', () => {
    assert.equal(botEventOf('deposit', 'paid'), 'success');
    assert.equal(botEventOf('withdrawal', 'success'), 'success');
    assert.equal(botEventOf('withdrawal', 'failed'), 'failed');
    assert.equal(botEventOf('deposit', 'failed'), null);
  });
});
