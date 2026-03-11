import { describe, it, expect } from 'vitest';
import { formatDate, formatDateTime, formatRelative } from '../format-date';

describe('formatDate', () => {
  it('formats a date string to "MMM d, yyyy"', () => {
    expect(formatDate('2024-06-15T10:30:00Z')).toBe('Jun 15, 2024');
  });

  it('formats a Date object', () => {
    expect(formatDate(new Date('2024-01-01T00:00:00Z'))).toBe('Jan 1, 2024');
  });

  it('handles end-of-year dates', () => {
    expect(formatDate('2024-12-31T23:59:59Z')).toMatch(/Dec 31, 2024|Jan 1, 2025/);
  });
});

describe('formatDateTime', () => {
  it('formats a date string with time', () => {
    const result = formatDateTime('2024-06-15T10:30:00Z');
    expect(result).toMatch(/Jun 15, 2024/);
    expect(result).toMatch(/\d{2}:\d{2}/);
  });

  it('formats a Date object with time', () => {
    const result = formatDateTime(new Date('2024-03-01T14:00:00Z'));
    expect(result).toMatch(/Mar 1, 2024/);
  });
});

describe('formatRelative', () => {
  it('returns a relative time string with suffix', () => {
    const result = formatRelative(new Date());
    expect(result).toContain('ago');
  });

  it('returns relative time for past dates', () => {
    const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const result = formatRelative(pastDate);
    expect(result).toMatch(/day|hour|ago/);
  });
});
