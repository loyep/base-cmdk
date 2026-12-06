"use client";
import * as React from "react";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { useMergedRefs } from "@base-ui/utils/useMergedRefs";
import { useValueAsRef } from "@base-ui/utils/useValueAsRef";
import { useIsoLayoutEffect as useLayoutEffect } from "@base-ui/utils/useIsoLayoutEffect";
import { CommandRoot } from "./root.js";
import {
  GroupContext,
  SELECT_EVENT,
  useCommand,
  useCommandState,
  useStore,
  wrapChildren,
} from "./context.js";
import type {
  ItemProps,
  GroupProps,
  InputProps,
  ListProps,
  DialogProps,
  SeparatorProps,
  EmptyProps,
  LoadingProps,
} from "./types.js";

function declaredText(children: React.ReactNode): string {
  return React.Children.toArray(children)
    .map((child) => {
      if (typeof child === "string" || typeof child === "number") return String(child);
      if (
        React.isValidElement<{ children?: React.ReactNode }>(child) &&
        (typeof child.type === "string" || child.type === React.Fragment)
      )
        return declaredText(child.props.children);
      return "";
    })
    .join("");
}

/**
 * Command menu item. Becomes active on pointer enter or through keyboard navigation.
 * Preferably pass a `value`, otherwise the value will be inferred from `children` or
 * the rendered item's `textContent`.
 */
export const CommandItem = React.forwardRef<HTMLDivElement, ItemProps>((props, forwardedRef) => {
  const generatedId = React.useId();
  const id = props.id ?? generatedId;
  const ref = React.useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(ref, forwardedRef);
  const groupContext = React.useContext(GroupContext);
  const parent = React.useRef<Element | null>(null);
  const context = useCommand();
  const propsRef = useValueAsRef(props);
  const forceMount = props.forceMount ?? groupContext?.forceMount;

  const value = React.useRef("");
  const initialValue = React.useMemo(
    () => props.value ?? declaredText(props.children),
    [props.value, props.children],
  );
  useLayoutEffect(() => {
    const text =
      props.value ??
      (typeof props.children === "string" ? props.children : ref.current?.textContent);
    value.current = (text ?? (value.current || initialValue)).trim();
    if (ref.current) parent.current = ref.current.parentElement;
    ref.current?.setAttribute("data-value", value.current);
    context.updateItem(id, {
      value: value.current,
      keywords: props.keywords?.map((word) => word.trim()) ?? [],
      groupId: groupContext?.id,
      parent: parent.current,
      forced: Boolean(forceMount),
      disabled: Boolean(props.disabled),
      hidden: Boolean(props.hidden || props.inert),
    });
  });
  const { removeItem } = context;
  useLayoutEffect(() => () => removeItem(id), [id, removeItem]);

  const store = useStore();
  const selected = useCommandState((state) => state.selectedItemId === id);
  const render = useCommandState(
    (state) =>
      !state.filtered.ranked ||
      forceMount ||
      (state.filtered.items.has(id)
        ? (state.filtered.items.get(id) ?? 0) > 0
        : state.ready ||
          !initialValue ||
          context.initialScore(initialValue.trim(), props.keywords) > 0),
  );

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || props.disabled) return;
    element.addEventListener(SELECT_EVENT, onSelect);
    return () => element.removeEventListener(SELECT_EVENT, onSelect);
  }, [render, props.onSelect, props.disabled]);

  function onSelect() {
    if (!ref.current || ref.current.closest("[hidden], [inert]") || propsRef.current.disabled)
      return;
    select();
    propsRef.current.onSelect?.(value.current);
  }

  function select() {
    store.setState("value", value.current, true);
  }

  const { disabled, value: _, onSelect: __, forceMount: ___, keywords: ____, ...etc } = props;

  if (!render) return null;
  return (
    <div
      ref={mergedRef}
      {...etc}
      id={id}
      cmdk-item=""
      role="option"
      aria-disabled={Boolean(disabled)}
      aria-selected={Boolean(selected)}
      data-disabled={Boolean(disabled)}
      data-selected={Boolean(selected)}
      onPointerMove={(event) => {
        etc.onPointerMove?.(event);
        if (!disabled && !context.disablePointerSelection && !event.defaultPrevented) select();
      }}
      onMouseDown={(event) => {
        etc.onMouseDown?.(event);
        const item = event.currentTarget;
        const active = (item.getRootNode() as Document | ShadowRoot).activeElement;
        const control = (event.target as Element).closest(
          "a[href], button, input, select, textarea, [contenteditable]:not([contenteditable=false]), [tabindex]",
        );
        if (
          !event.defaultPrevented &&
          event.button === 0 &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.altKey &&
          !event.shiftKey &&
          active?.matches("[cmdk-input]") &&
          active.closest("[cmdk-root]") === item.closest("[cmdk-root]") &&
          !(control && item.contains(control))
        )
          event.preventDefault();
      }}
      onClick={(event) => {
        etc.onClick?.(event);
        if (!disabled && !event.defaultPrevented) onSelect();
      }}
    >
      {props.children}
    </div>
  );
});

/**
 * Group command menu items together with a heading.
 * Grouped items are always shown together.
 */
export const CommandGroup = React.forwardRef<HTMLDivElement, GroupProps>((props, forwardedRef) => {
  const { heading, children: _children, forceMount, value, hidden, ...etc } = props;
  const id = React.useId();
  const ref = React.useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(ref, forwardedRef);
  const headingRef = React.useRef<HTMLDivElement>(null);
  const headingId = React.useId();
  const parentId = React.useContext(GroupContext)?.id;
  const context = useCommand();
  const render = useCommandState(
    (state) => !state.ready || !state.filtered.ranked || state.filtered.groups.has(id),
  );
  const { updateGroup, removeGroup } = context;
  useLayoutEffect(
    () => updateGroup(id, Boolean(forceMount), Boolean(hidden), parentId),
    [id, forceMount, hidden, parentId, updateGroup],
  );
  useLayoutEffect(() => () => removeGroup(id), [id, removeGroup]);
  useLayoutEffect(() => {
    const name = value ?? headingRef.current?.textContent;
    if (name != null) ref.current?.setAttribute("data-value", name.trim());
  });

  const contextValue = React.useMemo(() => ({ id, forceMount }), [id, forceMount]);

  return (
    <div
      ref={mergedRef}
      {...etc}
      cmdk-group=""
      data-cmdk-group-id={id}
      role="presentation"
      hidden={hidden || !render}
    >
      {heading && (
        <div ref={headingRef} cmdk-group-heading="" aria-hidden id={headingId}>
          {heading}
        </div>
      )}
      {wrapChildren(props, (child) => (
        <div cmdk-group-items="" role="group" aria-labelledby={heading ? headingId : undefined}>
          <GroupContext.Provider value={contextValue}>{child}</GroupContext.Provider>
        </div>
      ))}
    </div>
  );
});

/**
 * A visual and semantic separator between items or groups.
 * Visible when the search query is empty or `alwaysRender` is true, hidden otherwise.
 */
export const CommandSeparator = React.forwardRef<HTMLDivElement, SeparatorProps>(
  (props, forwardedRef) => {
    const { alwaysRender, ...etc } = props;
    const ref = React.useRef<HTMLDivElement>(null);
    const mergedRef = useMergedRefs(ref, forwardedRef);
    const render = useCommandState((state) => !state.search);

    if (!alwaysRender && !render) return null;
    return <div ref={mergedRef} {...etc} cmdk-separator="" role="separator" />;
  },
);

/**
 * Command menu input.
 * All props are forwarded to the underyling `input` element.
 */
export const CommandInput = React.forwardRef<HTMLInputElement, InputProps>(
  (props, forwardedRef) => {
    const { onValueChange, defaultValue, ...etc } = props;
    const isControlled = props.value != null;
    const store = useStore();
    const search = useCommandState((state) => state.search);
    const selectedItemId = useCommandState((state) => state.selectedItemId);
    const context = useCommand();

    const initialDefault = React.useRef(defaultValue);
    const { setInputId } = context;
    useLayoutEffect(() => {
      setInputId(props.id);
      return () => setInputId(undefined);
    }, [props.id, setInputId]);
    useLayoutEffect(() => {
      if (initialDefault.current != null) store.setState("search", String(initialDefault.current));
    }, [store]);
    useLayoutEffect(() => {
      if (props.value != null) {
        store.setState("search", props.value);
      }
    }, [props.value]);

    return (
      <input
        ref={forwardedRef}
        {...etc}
        cmdk-input=""
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-autocomplete="list"
        role="combobox"
        aria-expanded={true}
        aria-controls={context.listId}
        aria-labelledby={
          etc["aria-labelledby"] ?? (etc["aria-label"] ? undefined : context.labelledBy)
        }
        aria-activedescendant={selectedItemId}
        id={props.id ?? context.inputId}
        type="text"
        value={isControlled ? props.value : search}
        onChange={(e) => {
          if (!isControlled) {
            store.setState("search", e.target.value);
          }

          onValueChange?.(e.target.value);
        }}
      />
    );
  },
);

/**
 * Contains `Item`, `Group`, and `Separator`.
 * Use the `--cmdk-list-height` CSS variable to animate height based on the number of results.
 */
export const CommandList = React.forwardRef<HTMLDivElement, ListProps>((props, forwardedRef) => {
  const { children: _children, label = "Suggestions", ...etc } = props;
  const ref = React.useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(ref, forwardedRef);
  const height = React.useRef<HTMLDivElement>(null);
  const selectedItemId = useCommandState((state) => state.selectedItemId);
  const context = useCommand();
  const innerRef = useMergedRefs(height, context.listInnerRef);
  const { setListId, markDirty } = context;
  useLayoutEffect(() => {
    const list = height.current;
    if (!list) return;
    const observer = new MutationObserver((changes) => {
      if (
        changes.some(
          ({ target, attributeName }) =>
            attributeName === "inert" || !(target as Element).matches("[cmdk-group]"),
        )
      )
        markDirty();
    });
    const options = { attributes: true, attributeFilter: ["hidden", "inert"] };
    observer.observe(list, { ...options, subtree: true });
    for (let parent = list.parentElement; parent; parent = parent.parentElement)
      observer.observe(parent, options);
    return () => observer.disconnect();
  }, [markDirty]);
  useLayoutEffect(() => {
    setListId(props.id);
    return () => setListId(undefined);
  }, [props.id, setListId]);

  React.useEffect(() => {
    if (height.current && ref.current) {
      const el = height.current;
      const wrapper = ref.current;
      let animationFrame: number | undefined;
      const observer = new ResizeObserver(() => {
        animationFrame = requestAnimationFrame(() => {
          const height = el.offsetHeight;
          wrapper.style.setProperty(`--cmdk-list-height`, height.toFixed(1) + "px");
        });
      });
      observer.observe(el);
      return () => {
        if (animationFrame !== undefined) {
          cancelAnimationFrame(animationFrame);
        }
        observer.unobserve(el);
      };
    }
  }, []);

  return (
    <div
      ref={mergedRef}
      {...etc}
      cmdk-list=""
      role="listbox"
      tabIndex={-1}
      aria-activedescendant={selectedItemId}
      aria-label={etc["aria-label"] ?? label}
      id={props.id ?? context.listId}
    >
      {wrapChildren(props, (child) => (
        <div ref={innerRef} cmdk-list-sizer="">
          {child}
        </div>
      ))}
    </div>
  );
});

/**
 * Renders the command menu in a Base UI Dialog.
 */
export const CommandDialog = React.forwardRef<HTMLDivElement, DialogProps>(
  (props, forwardedRef) => {
    const {
      open,
      defaultOpen,
      modal,
      onOpenChange,
      onOpenChangeComplete,
      disablePointerDismissal,
      actionsRef,
      handle,
      triggerId,
      defaultTriggerId,
      overlayClassName,
      contentClassName,
      container,
      ...etc
    } = props;
    return (
      <BaseDialog.Root
        open={open}
        defaultOpen={defaultOpen}
        modal={modal}
        onOpenChange={onOpenChange}
        onOpenChangeComplete={onOpenChangeComplete}
        disablePointerDismissal={disablePointerDismissal}
        actionsRef={actionsRef}
        handle={handle}
        triggerId={triggerId}
        defaultTriggerId={defaultTriggerId}
      >
        <BaseDialog.Portal container={container}>
          <BaseDialog.Backdrop cmdk-overlay="" className={overlayClassName} />
          <BaseDialog.Popup
            aria-labelledby={props["aria-labelledby"]}
            aria-label={props.label ?? props["aria-label"]}
            cmdk-dialog=""
            className={contentClassName}
          >
            <CommandRoot ref={forwardedRef} {...etc} />
          </BaseDialog.Popup>
        </BaseDialog.Portal>
      </BaseDialog.Root>
    );
  },
);

/**
 * Automatically renders when there are no results for the search query.
 */
export const CommandEmpty = React.forwardRef<HTMLDivElement, EmptyProps>((props, forwardedRef) => {
  const render = useCommandState((state) => state.ready && state.filtered.count === 0);

  if (!render) return null;
  return <div ref={forwardedRef} {...props} cmdk-empty="" role="presentation" />;
});

/**
 * You should conditionally render this with `progress` while loading asynchronous items.
 */
export const CommandLoading = React.forwardRef<HTMLDivElement, LoadingProps>(
  (props, forwardedRef) => {
    const { progress, children: _children, label = "Loading...", ...etc } = props;

    return (
      <div
        ref={forwardedRef}
        {...etc}
        cmdk-loading=""
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        {wrapChildren(props, (child) => (
          <div aria-hidden>{child}</div>
        ))}
      </div>
    );
  },
);
