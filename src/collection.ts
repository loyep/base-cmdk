import { commandScore } from "./command-score.js";
import type { CommandFilter, ItemData, State } from "./types.js";

export const defaultFilter: CommandFilter = (value, search, keywords = []) =>
  commandScore(value, search, keywords);

export function createCollection(invalidate: () => void) {
  const items = new Map<string, ItemData>();
  const groups = new Map<string, { forced: boolean; hidden: boolean; parentId?: string }>();
  let dirty = true;
  let filter = defaultFilter;
  let automatic = true;

  function markDirty() {
    if (!dirty) {
      dirty = true;
      invalidate();
    }
  }

  function filterItems(search: string): State["filtered"] {
    const ranked = automatic && Boolean(search);
    const scores = new Map<string, number>();
    const visibleGroups = new Set<string>();
    const unavailable = new Set<string>();
    function groupHidden(groupId?: string) {
      while (groupId) {
        const group = groups.get(groupId);
        if (group?.hidden) return true;
        groupId = group?.parentId;
      }
      return false;
    }
    function showGroup(groupId?: string) {
      while (groupId && !visibleGroups.has(groupId)) {
        visibleGroups.add(groupId);
        groupId = groups.get(groupId)?.parentId;
      }
    }
    for (const [id, group] of groups) {
      if ((group.forced || !ranked) && !groupHidden(id)) showGroup(id);
    }
    for (const [id, item] of items) {
      const hidden =
        item.hidden ||
        groupHidden(item.groupId) ||
        item.parent?.closest("[hidden]:not([cmdk-group]), [inert]");
      if (hidden) unavailable.add(id);
      const rank = hidden ? 0 : ranked ? filter(item.value, search, item.keywords) : 1;
      scores.set(id, rank);
      if (rank > 0) showGroup(item.groupId);
    }
    let count = 0;
    for (const [id, item] of items) {
      if (unavailable.has(id) || (item.groupId && !visibleGroups.has(item.groupId))) continue;
      if (item.forced || (scores.get(id) ?? 0) > 0) count++;
    }
    return { ranked, count, items: scores, groups: visibleGroups };
  }

  return {
    refresh(nextFilter = defaultFilter, shouldFilter = true) {
      const changed = dirty || filter !== nextFilter || automatic !== shouldFilter;
      filter = nextFilter;
      automatic = shouldFilter;
      dirty = false;
      return changed;
    },
    filterItems,
    markDirty,
    updateItem(id: string, item: ItemData) {
      const last = items.get(id);
      if (
        last &&
        last.value === item.value &&
        last.groupId === item.groupId &&
        last.parent === item.parent &&
        last.forced === item.forced &&
        last.disabled === item.disabled &&
        last.hidden === item.hidden &&
        last.keywords.length === item.keywords.length &&
        last.keywords.every((word, index) => word === item.keywords[index])
      )
        return;
      items.set(id, item);
      markDirty();
    },
    removeItem(id: string) {
      if (items.delete(id)) markDirty();
    },
    updateGroup(id: string, forced: boolean, hidden: boolean, parentId?: string) {
      const last = groups.get(id);
      if (last && last.forced === forced && last.hidden === hidden && last.parentId === parentId)
        return;
      groups.set(id, { forced, hidden, parentId });
      markDirty();
    },
    removeGroup(id: string) {
      if (groups.delete(id)) markDirty();
    },
  };
}
