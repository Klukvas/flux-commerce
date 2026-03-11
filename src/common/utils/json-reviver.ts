const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

/**
 * JSON reviver that converts ISO 8601 date strings back to Date objects.
 * Use with JSON.parse to restore Date instances after Redis round-trips.
 */
export function dateReviver(_key: string, value: unknown): unknown {
  if (typeof value === 'string' && ISO_DATE_RE.test(value)) {
    return new Date(value);
  }
  return value;
}

/**
 * Parse a JSON string with Date revival.
 * Returns null if data is null/undefined or not valid JSON.
 */
export function parseWithDates(data: string | null): unknown | null {
  if (!data) return null;
  return JSON.parse(data, dateReviver);
}
