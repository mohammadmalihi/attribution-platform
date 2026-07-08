import { describe, expect, it } from 'vitest';
import { partitionSuffix } from '../src/partition.js';

describe('partitionSuffix', () => {
  it('formats year and zero-padded month in UTC', () => {
    expect(partitionSuffix(new Date('2026-07-01T00:00:00.000Z'))).toBe('202607');
    expect(partitionSuffix(new Date('2026-01-15T23:59:59.000Z'))).toBe('202601');
    expect(partitionSuffix(new Date('2026-12-31T12:00:00.000Z'))).toBe('202612');
  });
});
