import * as React from "react";
import type { Context, Group, State, Store } from "./types.js";

export const GROUP_SELECTOR = `[cmdk-group=""]`;
export const GROUP_HEADING_SELECTOR = `[cmdk-group-heading=""]`;
export const ITEM_SELECTOR = `[cmdk-item=""]`;
export const VALID_ITEM_SELECTOR = `${ITEM_SELECTOR}:not([aria-disabled="true"])`;
export const SELECT_EVENT = `cmdk-item-select`;
export const VALUE_ATTR = `data-value`;

export const CommandContext = React.createContext<Context | null>(null);
export const StoreContext = React.createContext<Store | null>(null);
export const GroupContext = React.createContext<Group | null>(null);

export function useCommand() {
  const context = React.useContext(CommandContext);
  if (!context) throw new Error("Command parts must be rendered inside a Command.");
  return context;
}

export function useStore() {
  const store = React.useContext(StoreContext);
  if (!store) throw new Error("Command state must be read inside a Command.");
  return store;
}

/** Run a selector against the store state. */
export function useCommandState<T>(selector: (state: State) => T): T {
  const store = useStore();
  const [read, readServer] = React.useMemo(() => {
    function memoize(getSnapshot: () => State) {
      let previous: State;
      let selection: T;
      return () => {
        const snapshot = getSnapshot();
        if (previous !== snapshot) {
          selection = selector(snapshot);
          previous = snapshot;
        }
        return selection;
      };
    }
    return [memoize(store.snapshot), memoize(() => store.initialSnapshot)] as const;
  }, [store, selector]);
  return React.useSyncExternalStore(store.subscribe, read, readServer);
}

export function wrapChildren(
  { asChild, children }: { asChild?: boolean; children?: React.ReactNode },
  render: (children: React.ReactNode) => React.ReactElement,
) {
  if (asChild && React.isValidElement<{ children?: React.ReactNode }>(children)) {
    return React.cloneElement(children, undefined, render(children.props.children));
  }
  return render(children);
}
