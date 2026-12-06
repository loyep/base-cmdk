"use client";
import * as React from "react";
import { useRefWithInit } from "@base-ui/utils/useRefWithInit";
import { useValueAsRef } from "@base-ui/utils/useValueAsRef";
import { useIsoLayoutEffect as useLayoutEffect } from "@base-ui/utils/useIsoLayoutEffect";
import {
  CommandContext,
  GroupContext,
  StoreContext,
  GROUP_SELECTOR,
  GROUP_HEADING_SELECTOR,
  VALID_ITEM_SELECTOR,
  SELECT_EVENT,
  VALUE_ATTR,
  wrapChildren,
} from "./context.js";
import { createCollection, defaultFilter } from "./collection.js";
import { trackOrder } from "./order.js";
import { CommandInput, CommandList } from "./parts.js";
import type { Context, State, Store, CommandProps, InputProps, ListProps } from "./types.js";
export { defaultFilter } from "./collection.js";

// Resolve declarative input/list props before SSR renders either sibling.
function readParts(children: React.ReactNode) {
  let input: InputProps | undefined;
  let list: ListProps | undefined;
  function visit(nodes: React.ReactNode) {
    React.Children.forEach(nodes, (node) => {
      if ((input && list) || !React.isValidElement<{ children?: React.ReactNode }>(node)) return;
      if (node.type === CommandInput) input ??= node.props as InputProps;
      else if (node.type === CommandList) list ??= node.props as ListProps;
      else if (
        typeof node.type === "string" ||
        node.type === React.Fragment ||
        node.type === React.Suspense
      )
        visit(node.props.children);
    });
  }
  visit(children);
  return { input, list };
}

export const CommandRoot = React.forwardRef<HTMLDivElement, CommandProps>((props, forwardedRef) => {
  const {
    label,
    children: _children,
    value,
    defaultValue,
    defaultSearch,
    onValueChange: _onValueChange,
    filter,
    shouldFilter,
    loop: _loop,
    tabToGroup = false,
    disablePointerSelection,
    vimBindings = true,
    ...etc
  } = props;
  const propsRef = useValueAsRef(props);
  const declared = React.useMemo(() => readParts(props.children), [props.children]);
  const generatedListId = React.useId();
  const [mountedListId, setListId] = React.useState<string>();
  const listId = declared.list?.id ?? mountedListId ?? generatedListId;
  const labelId = React.useId();
  const generatedInputId = React.useId();
  const [mountedInputId, setInputId] = React.useState<string>();
  const inputId = declared.input?.id ?? mountedInputId ?? generatedInputId;
  const listInnerRef = React.useRef<HTMLDivElement>(null);
  const [, invalidate] = React.useReducer((n: number) => n + 1, 0);
  const collection = useRefWithInit(() => createCollection(invalidate)).current;
  const listeners = useRefWithInit(() => new Set<() => void>()).current;
  const state = useRefWithInit<State>(() => {
    const search = String(
      declared.input?.value ?? declared.input?.defaultValue ?? defaultSearch ?? "",
    );
    return {
      search,
      value: (value ?? defaultValue ?? "").trim(),
      ready: false,
      filtered: {
        ...collection.filterItems(search),
        ranked: shouldFilter !== false && Boolean(search),
      },
    };
  });
  const ordering = React.useRef<ReturnType<typeof trackOrder> | null>(null);
  const resetSelection = React.useRef(false);
  const accessibleName = label ?? props["aria-label"];
  const labelledBy = props["aria-labelledby"] ?? (accessibleName ? labelId : undefined);

  function publish(change: Partial<State>) {
    state.current = { ...state.current, ...change };
    listeners.forEach((listener) => listener());
  }

  function restoreOrder() {
    ordering.current?.arrange();
    ordering.current?.disconnect();
    ordering.current = null;
  }

  const store: Store = useRefWithInit<Store>(() => ({
    initialSnapshot: state.current,
    snapshot: () => state.current,
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    setState(key, next, skipScroll) {
      if (state.current[key] === next) return;
      if (key === "search") {
        if (!next) restoreOrder();
        resetSelection.current = true;
        publish({ search: next, filtered: collection.filterItems(next) });
        invalidate();
        return;
      }
      if (propsRef.current.value === undefined) {
        publish({ value: next, selectedItemId: getItemByValue(next)?.id });
        const focused = focusedMenuElement();
        if (focused?.matches("[cmdk-root]"))
          focused.querySelector<HTMLElement>("[cmdk-input]")?.focus();
      }
      propsRef.current.onValueChange?.(next);
      if (!skipScroll) scrollSelectedIntoView();
    },
  })).current;

  const context: Context = React.useMemo(
    () => ({
      ...collection,
      disablePointerSelection,
      initialScore: (item, keywords) =>
        (filter ?? defaultFilter)(
          item,
          store.initialSnapshot.search,
          keywords?.map((word) => word.trim()),
        ),
      setInputId,
      setListId,
      labelledBy,
      listId,
      labelId,
      inputId,
      listInnerRef,
    }),
    [collection, disablePointerSelection, labelledBy, listId, labelId, inputId, filter, store],
  );

  useLayoutEffect(() => {
    if (collection.refresh(filter, shouldFilter)) {
      if (shouldFilter === false) restoreOrder();
      publish({ filtered: collection.filterItems(state.current.search), ready: true });
      // The rows must commit their visibility before resolving the active option.
      invalidate();
      return;
    }

    const list = listInnerRef.current;
    if (list && state.current.filtered.ranked) {
      if (ordering.current?.list !== list) {
        ordering.current?.disconnect();
        ordering.current = trackOrder(list, () =>
          ordering.current?.arrange(state.current.filtered),
        );
      }
      ordering.current.arrange(state.current.filtered);
    } else if (ordering.current) restoreOrder();
    const selectedValue = value?.trim() ?? state.current.value;
    let selected = getItemByValue(selectedValue);
    if (value !== undefined && state.current.value !== selectedValue) {
      publish({ value: selectedValue, selectedItemId: selected?.id });
    }
    const selectFirst = value === undefined && (resetSelection.current || !selected);
    resetSelection.current = false;
    if (selectFirst) {
      const first = getValidItems()[0];
      store.setState("value", first?.getAttribute(VALUE_ATTR) ?? "");
      selected = first;
    }
    if (state.current.selectedItemId !== selected?.id) publish({ selectedItemId: selected?.id });
  });

  useLayoutEffect(
    () => () => {
      ordering.current?.disconnect();
      ordering.current = null;
    },
    [],
  );
  function focusedMenuElement() {
    const list = listInnerRef.current;
    const tree = list?.getRootNode() as Document | ShadowRoot | undefined;
    const focused = tree?.activeElement;
    return focused && focused.closest("[cmdk-root]") === list?.closest("[cmdk-root]")
      ? focused
      : null;
  }
  function isAvailable(item: Element) {
    return (
      !item.closest("[hidden], [inert]") &&
      item.closest("[cmdk-list-sizer]") === listInnerRef.current
    );
  }

  function getValidItems() {
    return Array.from(
      listInnerRef.current?.querySelectorAll<HTMLElement>(VALID_ITEM_SELECTOR) ?? [],
    ).filter(isAvailable);
  }

  function getItemByValue(value: string) {
    if (!value) return;
    const query = VALID_ITEM_SELECTOR + `[${VALUE_ATTR}="${CSS.escape(value)}"]`;
    return Array.from(listInnerRef.current?.querySelectorAll<HTMLElement>(query) ?? []).find(
      isAvailable,
    );
  }
  function getSelectedItem() {
    return getItemByValue(state.current.value);
  }
  function scrollSelectedIntoView() {
    // Wait for popover positioning to complete before scrolling
    requestAnimationFrame(() => {
      if (!focusedMenuElement()?.matches("[cmdk-input], [cmdk-root], [cmdk-list]")) return;
      const item = getSelectedItem();

      if (item) {
        if (item.parentElement?.firstElementChild === item) {
          // First item in Group, ensure heading is in view
          item
            .closest(GROUP_SELECTOR)
            ?.querySelector(GROUP_HEADING_SELECTOR)
            ?.scrollIntoView({ block: "nearest" });
        }

        // Ensure the item is always in view
        item.scrollIntoView({ block: "nearest" });
      }
    });
  }

  /** Setters */

  function updateSelectedToIndex(index: number) {
    const items = getValidItems();
    const item = items[index];
    if (item) store.setState("value", item.getAttribute(VALUE_ATTR) ?? "");
  }

  function updateSelectedByItem(change: 1 | -1) {
    const selected = getSelectedItem();
    const items = getValidItems();
    const index = items.findIndex((item) => item === selected);

    // Get item at this index
    let newSelected = items[index + change];

    if (propsRef.current?.loop) {
      newSelected =
        index + change < 0
          ? items[items.length - 1]
          : index + change === items.length
            ? items[0]
            : items[index + change];
    }

    if (newSelected) store.setState("value", newSelected.getAttribute(VALUE_ATTR) ?? "");
  }

  function updateSelectedByGroup(change: 1 | -1, cycle = false) {
    const currentGroup = getSelectedItem()?.closest(GROUP_SELECTOR);
    const groups = new Map<Element, HTMLElement>();
    for (const option of getValidItems()) {
      const group = option.closest(GROUP_SELECTOR);
      if (group && !groups.has(group)) groups.set(group, option);
    }
    const index = currentGroup ? [...groups.keys()].indexOf(currentGroup) : -1;
    const items = [...groups.values()];
    if (cycle && items.length < 2) return;
    const nextIndex = cycle ? (index + change + items.length) % items.length : index + change;
    const item = index < 0 ? undefined : items[nextIndex];
    if (item) {
      store.setState("value", item.getAttribute(VALUE_ATTR) ?? "");
    } else {
      updateSelectedByItem(change);
    }
  }

  const last = () => updateSelectedToIndex(getValidItems().length - 1);

  const next = (e: React.KeyboardEvent) => {
    e.preventDefault();

    if (e.metaKey) {
      // Last item
      last();
    } else if (e.altKey) {
      // Next group
      updateSelectedByGroup(1);
    } else {
      // Next item
      updateSelectedByItem(1);
    }
  };

  const prev = (e: React.KeyboardEvent) => {
    e.preventDefault();

    if (e.metaKey) {
      // First item
      updateSelectedToIndex(0);
    } else if (e.altKey) {
      // Previous group
      updateSelectedByGroup(-1);
    } else {
      // Previous item
      updateSelectedByItem(-1);
    }
  };

  return (
    <div
      ref={forwardedRef}
      tabIndex={-1}
      {...etc}
      cmdk-root=""
      onKeyDown={(e) => {
        etc.onKeyDown?.(e);

        // Check if IME composition is finished before triggering key binds
        // This prevents unwanted triggering while user is still inputting text with IME
        // e.keyCode === 229 is for the CJK IME with Legacy Browser [https://w3c.github.io/uievents/#determine-keydown-keyup-keyCode]
        // isComposing is for the CJK IME with Modern Browser [https://developer.mozilla.org/en-US/docs/Web/API/CompositionEvent/isComposing]
        const isComposing = e.nativeEvent.isComposing || e.keyCode === 229;

        if (
          e.defaultPrevented ||
          isComposing ||
          (e.target !== e.currentTarget &&
            (!(e.target instanceof Element) ||
              !e.target.matches("[cmdk-input], [cmdk-list]") ||
              e.target.closest("[cmdk-root]") !== e.currentTarget))
        ) {
          return;
        }

        switch (e.key) {
          case "Tab": {
            if (tabToGroup && !e.ctrlKey && !e.metaKey && !e.altKey) {
              e.preventDefault();
              updateSelectedByGroup(e.shiftKey ? -1 : 1, true);
            }
            break;
          }
          case "n":
          case "j": {
            // vim keybind down
            if (vimBindings && e.ctrlKey) {
              next(e);
            }
            break;
          }
          case "ArrowDown": {
            next(e);
            break;
          }
          case "p":
          case "k": {
            // vim keybind up
            if (vimBindings && e.ctrlKey) {
              prev(e);
            }
            break;
          }
          case "ArrowUp": {
            prev(e);
            break;
          }
          case "Home": {
            // First item
            e.preventDefault();
            updateSelectedToIndex(0);
            break;
          }
          case "End": {
            // Last item
            e.preventDefault();
            last();
            break;
          }
          case "Enter": {
            // Trigger item onSelect
            e.preventDefault();
            const item = getSelectedItem();
            if (item) {
              const event = new Event(SELECT_EVENT);
              item.dispatchEvent(event);
            }
          }
        }
      }}
    >
      {accessibleName && (
        <label
          cmdk-label=""
          htmlFor={context.inputId}
          id={context.labelId}
          // Screen reader only
          style={srOnlyStyles}
        >
          {accessibleName}
        </label>
      )}
      {wrapChildren(props, (child) => (
        <StoreContext.Provider value={store}>
          <CommandContext.Provider value={context}>
            <GroupContext.Provider value={null}>{child}</GroupContext.Provider>
          </CommandContext.Provider>
        </StoreContext.Provider>
      ))}
    </div>
  );
});

const srOnlyStyles = {
  position: "absolute",
  width: "1px",
  height: "1px",
  padding: "0",
  margin: "-1px",
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  borderWidth: "0",
} as const;
