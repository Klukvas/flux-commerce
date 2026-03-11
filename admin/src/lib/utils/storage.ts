export function getPublicUrl(key: string): string {
  const base = process.env.NEXT_PUBLIC_STORAGE_URL;

  if (!base) {
    throw new Error(
      'NEXT_PUBLIC_STORAGE_URL environment variable is not set. ' +
        'Check admin/.env.local or your deployment config.',
    );
  }

  return `${base}/${key}`;
}

/** Resolve a media asset URL — returns absolute URLs as-is, prefixes S3 keys with storage base. */
export function resolveMediaUrl(url: string): string {
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = process.env.NEXT_PUBLIC_STORAGE_URL ?? '';
  return `${base}/${url}`;
}
