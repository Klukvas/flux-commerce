interface CategoryNode {
  readonly slug: string;
  readonly id: string;
  readonly parentId: string | null;
}

/**
 * Given a flat list of all categories and a root slug, returns all slugs
 * in the subtree (inclusive) via BFS traversal.
 * Loads everything in memory — avoids N+1 DB queries.
 */
export function collectDescendantSlugs(
  categories: readonly CategoryNode[],
  rootSlug: string,
): string[] {
  const childrenMap = new Map<string, string[]>();
  const slugToId = new Map<string, string>();

  for (const cat of categories) {
    slugToId.set(cat.slug, cat.id);
    if (cat.parentId) {
      const siblings = childrenMap.get(cat.parentId) ?? [];
      siblings.push(cat.slug);
      childrenMap.set(cat.parentId, siblings);
    }
  }

  const result: string[] = [];
  const queue: string[] = [rootSlug];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);
    result.push(current);

    const id = slugToId.get(current);
    if (id) {
      const children = childrenMap.get(id) ?? [];
      queue.push(...children);
    }
  }

  return result;
}
