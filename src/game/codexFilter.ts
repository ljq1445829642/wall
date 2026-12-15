export function matchesCodexQuery(query: string, ...fields: Array<string | undefined>): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return fields.some((field) => Boolean(field && field.toLowerCase().includes(q)));
}

export function computeCodexMastery(opts: {
  unlockedAchievements: number;
  totalAchievements: number;
  heroesPlayed: number;
  totalHeroes: number;
}): { completed: number; total: number; pct: number } {
  const total = Math.max(1, opts.totalAchievements + opts.totalHeroes);
  const completed = Math.max(
    0,
    Math.min(total, opts.unlockedAchievements + opts.heroesPlayed)
  );
  return {
    completed,
    total,
    pct: Math.round((completed / total) * 100),
  };
}
