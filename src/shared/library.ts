import { MAX_RECENTS } from './constants';
import type { RecentFileEntry } from './types';

export function upsertRecentEntry(
  recents: readonly RecentFileEntry[],
  entry: RecentFileEntry,
  maxItems: number = MAX_RECENTS,
): RecentFileEntry[] {
  const filtered = recents.filter((item) => item.path !== entry.path);
  return [entry, ...filtered]
    .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt)
    .slice(0, Math.max(1, maxItems));
}

export function updateRecentPosition(
  recents: readonly RecentFileEntry[],
  filePath: string,
  lastPositionMs: number,
): RecentFileEntry[] {
  const clamped = Math.max(0, Math.round(lastPositionMs));
  return recents.map((item) =>
    item.path === filePath ? { ...item, lastPositionMs: clamped } : item,
  );
}

export function removeRecentEntry(
  recents: readonly RecentFileEntry[],
  filePath: string,
): RecentFileEntry[] {
  return recents.filter((item) => item.path !== filePath);
}
