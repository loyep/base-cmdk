"use client";

import { CommandRoot } from "./root.js";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandLoading,
  CommandSeparator,
} from "./parts.js";

export const Command = Object.assign(CommandRoot, {
  Dialog: CommandDialog,
  Empty: CommandEmpty,
  Group: CommandGroup,
  Input: CommandInput,
  Item: CommandItem,
  List: CommandList,
  Loading: CommandLoading,
  Separator: CommandSeparator,
});
export { CommandRoot, defaultFilter } from "./root.js";
export {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandLoading,
  CommandSeparator,
} from "./parts.js";
export { useCommandState } from "./context.js";
export type {
  CommandFilter,
  CommandProps,
  DialogProps,
  EmptyProps,
  GroupProps,
  InputProps,
  ItemProps,
  ListProps,
  LoadingProps,
  SeparatorProps,
  State as CommandState,
} from "./types.js";
