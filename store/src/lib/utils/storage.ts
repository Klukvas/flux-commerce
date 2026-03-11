const STORAGE_URL =
  process.env.NEXT_PUBLIC_STORAGE_URL ?? 'http://localhost:9000/efluxcom-media';

/** Resolve a media asset URL — returns absolute URLs as-is, prefixes S3 keys with storage base. */
export function resolveMediaUrl(url: string): string {
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${STORAGE_URL}/${url}`;
}
