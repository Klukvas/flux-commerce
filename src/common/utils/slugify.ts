import { slugify as translitSlugify } from 'transliteration';

export function slugify(text: string): string {
  return translitSlugify(text, { lowercase: true, separator: '-' });
}
