export type TreeNode<T> = { person: T; children: TreeNode<T>[] };

type Linked = { id: string; name: string; reportsTo: string | null };

export function buildTree<T extends Linked>(people: T[]): TreeNode<T>[] {
  const ids = new Set(people.map((p) => p.id));
  const byParent = new Map<string | null, T[]>();
  for (const p of people) {
    const key = p.reportsTo && ids.has(p.reportsTo) && p.reportsTo !== p.id ? p.reportsTo : null;
    byParent.set(key, [...(byParent.get(key) ?? []), p]);
  }
  const seen = new Set<string>();
  const build = (parent: string | null): TreeNode<T>[] =>
    (byParent.get(parent) ?? [])
      .sort((a, b) => a.name.localeCompare(b.name, "de"))
      .filter((p) => !seen.has(p.id) && (seen.add(p.id), true))
      .map((p) => ({ person: p, children: build(p.id) }));
  return build(null);
}

export function isDescendant(people: Linked[], ancestorId: string, candidateId: string): boolean {
  const parent = new Map(people.map((p) => [p.id, p.reportsTo]));
  const guard = new Set<string>();
  let cur = parent.get(candidateId) ?? null;
  while (cur && !guard.has(cur)) {
    if (cur === ancestorId) return true;
    guard.add(cur);
    cur = parent.get(cur) ?? null;
  }
  return false;
}

export function wouldCycle(people: Linked[], userId: string, newParentId: string | null): boolean {
  if (!newParentId) return false;
  return newParentId === userId || isDescendant(people, userId, newParentId);
}

export function descendantCount<T>(node: TreeNode<T>): number {
  return node.children.reduce((n, c) => n + 1 + descendantCount(c), 0);
}
