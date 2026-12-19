import { describe, expect, test } from 'bun:test';
import { formatAadhaarLinked, formatAadhaarLinkedForPan } from './panComprehensive.ts';

describe('shared Aadhaar linkage display for uploads, drafts and existing tickets', () => {
  test('confirmed true remains linked', () => expect(formatAadhaarLinked(true)).toBe('Aadhaar Linked with PAN'));
  test('saved false displays Not verified without changing the record', () => expect(formatAadhaarLinked(false)).toBe('Not verified'));
  test('null displays Not verified', () => expect(formatAadhaarLinked(null)).toBe('Not verified'));
  test('missing result displays Not verified', () => expect(formatAadhaarLinked(undefined)).toBe('Not verified'));
});

describe('aadhaar link display by PAN 4th char', () => {
  test('P PAN shows existing status', () => expect(formatAadhaarLinkedForPan('BRXPM1752N', true)).toBe('Aadhaar Linked with PAN'));
  test('C PAN shows N/A', () => expect(formatAadhaarLinkedForPan('AALCV5456F', true)).toBe('N/A'));
  test('P PAN with saved false shows Not verified', () => expect(formatAadhaarLinkedForPan('BRXPM1752N', false)).toBe('Not verified'));
  test('P PAN with null shows Not verified', () => expect(formatAadhaarLinkedForPan('BRXPM1752N', null)).toBe('Not verified'));
  test('P PAN with missing result shows Not verified', () => expect(formatAadhaarLinkedForPan('BRXPM1752N', undefined)).toBe('Not verified'));
  test('non-P PAN with false shows N/A', () => expect(formatAadhaarLinkedForPan('AAUFN8390A', false)).toBe('N/A'));
  test('non-P PAN with null shows N/A', () => expect(formatAadhaarLinkedForPan('AALCV5456F', null)).toBe('N/A'));
  test('PAN casing and whitespace do not change applicability', () => expect(formatAadhaarLinkedForPan(' aalcv5456f ', undefined)).toBe('N/A'));
});
