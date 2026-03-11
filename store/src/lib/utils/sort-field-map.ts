/** Maps UI sort field names (lowercase) to GraphQL enum values (uppercase). */
const SORT_FIELD_MAP: Record<string, string> = {
  createdAt: 'CREATED_AT',
  name: 'NAME',
};

export function mapSortField(field: string): string {
  return SORT_FIELD_MAP[field] ?? 'CREATED_AT';
}
