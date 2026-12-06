import type * as React from "react";
import type { Dialog as BaseDialog } from "@base-ui/react/dialog";

type Children = { children?: React.ReactNode };
type DivProps = React.ComponentPropsWithoutRef<"div">;

export type LoadingProps = Children &
  DivProps & {
    /** Estimated progress of loading asynchronous options. */
    progress?: number;
    /**
     * Accessible label for this loading progressbar. Not shown visibly.
     */
    label?: string;
  };

export type EmptyProps = DivProps;
export type SeparatorProps = DivProps & {
  /** Whether this separator should always be rendered. Useful if you disable automatic filtering. */
  alwaysRender?: boolean;
};
export type DialogProps = Omit<BaseDialog.Root.Props, "children"> &
  CommandProps & {
    /** Provide a className to the Dialog overlay. */
    overlayClassName?: string;
    /** Provide a className to the Dialog content. */
    contentClassName?: string;
    /** Provide a custom element the Dialog should portal into. */
    container?: HTMLElement | null;
  };
export type ListProps = Children &
  DivProps & {
    /**
     * Accessible label for this List of suggestions. Not shown visibly.
     */
    label?: string;
  };
export type ItemProps = Children &
  Omit<DivProps, "disabled" | "onSelect" | "value"> & {
    /** Whether this item is currently disabled. */
    disabled?: boolean;
    /** Event handler for when this item is selected, either via click or keyboard selection. */
    onSelect?: (value: string) => void;
    /**
     * A unique value for this item.
     * If no value is provided, it will be inferred from `children` or the rendered `textContent`. If your `textContent` changes between renders, you _must_ provide a stable, unique `value`.
     */
    value?: string;
    /** Optional keywords to match against when filtering. */
    keywords?: string[];
    /** Whether this item is forcibly rendered regardless of filtering. */
    forceMount?: boolean;
  };
export type GroupProps = Children &
  Omit<DivProps, "heading" | "value"> & {
    /** Optional heading to render for this group. */
    heading?: React.ReactNode;
    /** If no heading is provided, you must provide a value that is unique for this group. */
    value?: string;
    /** Whether this group is forcibly rendered regardless of filtering. */
    forceMount?: boolean;
  };
export type InputProps = Omit<
  React.ComponentPropsWithoutRef<"input">,
  "value" | "onChange" | "type"
> & {
  /**
   * Optional controlled state for the value of the search input.
   */
  value?: string;
  /**
   * Event handler called when the search value changes.
   */
  onValueChange?: (search: string) => void;
};
export type CommandFilter = (value: string, search: string, keywords?: string[]) => number;
export type CommandProps = Children &
  DivProps & {
    /**
     * Accessible label for this command menu. Not shown visibly.
     */
    label?: string;
    /**
     * Optionally set to `false` to turn off the automatic filtering and sorting.
     * If `false`, you must conditionally render valid items based on the search query yourself.
     */
    shouldFilter?: boolean;
    /** Initial input query for SSR when the input is rendered by another component. */
    defaultSearch?: string;
    /**
     * Custom filter function for whether each command menu item should matches the given search query.
     * It should return a number between 0 and 1, with 1 being the best match and 0 being hidden entirely.
     * By default, uses the `command-score` library.
     */
    filter?: CommandFilter;
    /**
     * Optional default item value when it is initially rendered.
     */
    defaultValue?: string;
    /**
     * Optional controlled state of the selected command menu item.
     */
    value?: string;
    /**
     * Event handler called when the selected item of the menu changes.
     */
    onValueChange?: (value: string) => void;
    /**
     * Optionally set to `true` to turn on looping around when using the arrow keys.
     */
    loop?: boolean;
    /** Cycle between groups with Tab and Shift+Tab in single-input palettes. */
    tabToGroup?: boolean;
    /**
     * Optionally set to `true` to disable selection via pointer events.
     */
    disablePointerSelection?: boolean;
    /**
     * Set to `false` to disable ctrl+n/j/p/k shortcuts. Defaults to `true`.
     */
    vimBindings?: boolean;
  };

export type ItemData = {
  value: string;
  keywords: string[];
  groupId?: string;
  parent: Element | null;
  forced: boolean;
  disabled: boolean;
  hidden: boolean;
};

export type Context = {
  updateItem: (id: string, item: ItemData) => void;
  removeItem: (id: string) => void;
  markDirty: () => void;
  updateGroup: (id: string, forced: boolean, hidden: boolean, parentId?: string) => void;
  removeGroup: (id: string) => void;
  disablePointerSelection?: boolean;
  initialScore: (value: string, keywords?: string[]) => number;
  setInputId: (id?: string) => void;
  setListId: (id?: string) => void;
  labelledBy?: string;
  listId: string;
  labelId: string;
  inputId: string;
  listInnerRef: React.RefObject<HTMLDivElement | null>;
};
export type State = {
  readonly search: string;
  readonly value: string;
  readonly selectedItemId?: string;
  readonly ready: boolean;
  readonly filtered: {
    readonly ranked: boolean;
    readonly count: number;
    readonly items: ReadonlyMap<string, number>;
    readonly groups: ReadonlySet<string>;
  };
};
export type Store = {
  initialSnapshot: State;
  subscribe: (callback: () => void) => () => void;
  snapshot: () => State;
  setState: (key: "value" | "search", value: string, skipScroll?: boolean) => void;
};
export type Group = {
  id: string;
  forceMount?: boolean;
};
