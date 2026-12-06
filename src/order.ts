import type { State } from "./types.js";

// React inserts keyed children relative to their next authored sibling. Replay
// those insertions in source order, independently of the current search ranking.
export function trackOrder(list: HTMLElement, onChange: () => void) {
  const movable = new WeakSet<Node>();
  const authored = new Map<Element, Node[]>();

  function record(changes: MutationRecord[]) {
    for (const change of changes) {
      const siblings = authored.get(change.target as Element);
      if (!siblings) continue;
      for (const node of [...change.removedNodes, ...change.addedNodes]) {
        const index = siblings.indexOf(node);
        if (index !== -1) siblings.splice(index, 1);
      }
      const before = change.nextSibling ? siblings.indexOf(change.nextSibling) : -1;
      siblings.splice(before < 0 ? siblings.length : before, 0, ...change.addedNodes);
    }
  }

  const observer = new MutationObserver((changes) => {
    record(changes);
    onChange();
  });
  observer.observe(list, { childList: true, subtree: true });

  function arrange(filtered?: State["filtered"]) {
    record(observer.takeRecords());
    const scores = new Map<Node, number>();
    for (const item of list.querySelectorAll("[cmdk-item], [cmdk-group]")) {
      if (item.closest("[cmdk-list-sizer]") !== list) continue;
      const score = filtered?.items.get(item.id) ?? 0;
      let node: Element | null = item;
      while (node && node !== list) {
        movable.add(node);
        scores.set(node, Math.max(scores.get(node) ?? 0, score));
        const parent: Element | null = node.parentElement;
        if (parent && !authored.has(parent)) authored.set(parent, Array.from(parent.childNodes));
        node = parent;
      }
    }
    for (const [parent, siblings] of authored) {
      if (!list.contains(parent)) {
        authored.delete(parent);
        continue;
      }
      const results = siblings.filter((node) => movable.has(node));
      if (filtered) results.sort((a, b) => (scores.get(b) ?? 0) - (scores.get(a) ?? 0));
      let i = results.length;
      let anchor: Node | null = null;
      for (let j = siblings.length - 1; j >= 0; j--) {
        let node = siblings[j];
        if (movable.has(node)) {
          node = results[--i];
          if (node.nextSibling !== anchor) parent.insertBefore(node, anchor);
        }
        anchor = node;
      }
    }
    // Our own moves are presentation changes, never new source positions.
    observer.takeRecords();
  }
  return { list, arrange, disconnect: () => observer.disconnect() };
}
