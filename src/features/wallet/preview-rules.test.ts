import { describe, expect, it } from 'vitest';
import { financialEffect, parseAmount, validatePreview, type TransactionDraft } from './preview-rules';
const draft: TransactionDraft = { type: 'transfer', description: 'انتقال پس‌انداز', amount: '۳۵۰٬۰۰۰', account: 'saman-behnam', destination: 'saman-mahdieh', category: '', date: '۱۴۰۵/۰۹/۱۶', asset: '', quantity: '', counterparty: '' };
describe('Family Wallet financial preview rules', () => {
  it('does not classify internal transfers as income or expenses', () => {
    expect(financialEffect('transfer')).toMatchObject({ income: false, expense: false });
  });
  it('does not classify an asset purchase as a consumption expense', () => {
    expect(financialEffect('purchase').expense).toBe(false);
  });
  it('does not treat all asset sale proceeds as income', () => {
    expect(financialEffect('sale').income).toBe(false);
  });
  it('requires distinct family accounts for a transfer', () => {
    expect(validatePreview({ ...draft, destination: draft.account })).not.toBeNull();
    expect(validatePreview(draft)).toBeNull();
  });
  it('reads the Persian Toman amount without changing its unit', () => {
    expect(parseAmount('۳۵۰٬۰۰۰')).toBe(350_000);
  });
  it('rejects missing critical amount and account rather than guessing', () => {
    expect(validatePreview({ ...draft, amount: '' })).not.toBeNull();
    expect(validatePreview({ ...draft, account: '' })).not.toBeNull();
  });
});
