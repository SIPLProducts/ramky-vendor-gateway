import { expect, test } from 'bun:test';
import { dmsFileName } from './filename.ts';
test('SAP gets original filename, not the UUID-prefixed storage name', () => {
  expect(dmsFileName('JJMA _ Cheque.pdf', 'record/5fb48481-d43f-4f8b-bcb0-709fa0aa6a2a-JJMA _ Cheque.pdf')).toBe('JJMA _ Cheque.pdf');
});
test('legacy UUID-prefixed names and fallback storage basenames are cleaned', () => {
  expect(dmsFileName('5fb48481-d43f-4f8b-bcb0-709fa0aa6a2a-JJMA _ Cheque.pdf')).toBe('JJMA _ Cheque.pdf');
  expect(dmsFileName(null, 'record/5fb48481-d43f-4f8b-bcb0-709fa0aa6a2a-JJMA _ GST.PDF')).toBe('JJMA _ GST.PDF');
});
test('ordinary names, spaces, extensions and unicode are preserved', () => {
  for (const name of ['2026-12-GST.pdf', 'JJMA _ MSME Dec.JPG', 'Company-5fb-check.pdf', '企業 PAN.pdf']) expect(dmsFileName(name)).toBe(name);
  expect(dmsFileName('C:\\uploads\\JJMA _ PAN.pdf')).toBe('JJMA _ PAN.pdf');
});
test('missing filename fails closed instead of inventing a name', () => {
  expect(() => dmsFileName('', '')).toThrow('no valid filename');
});