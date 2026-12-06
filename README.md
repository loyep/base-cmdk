# base-cmdk

Fast, composable, unstyled command menu for **React 19** built on **Base UI** — drop-in `cmdk` ergonomics with rock-solid SSR/hydration, source-order preservation, and zero Radix dependencies.

[![npm version](https://img.shields.io/npm/v/base-cmdk)](https://www.npmjs.com/package/base-cmdk)
[![npm downloads](https://img.shields.io/npm/dm/base-cmdk)](https://www.npmjs.com/package/base-cmdk)
[![CI](https://github.com/loyep/base-cmdk/actions/workflows/ci.yml/badge.svg)](https://github.com/loyep/base-cmdk/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/base-cmdk)](./LICENSE)

---

## Why `base-cmdk`?

`base-cmdk` builds on the ideas of [`cmdk`](https://github.com/pacocoursey/cmdk) and [`cmdk-base`](https://github.com/borabaloglu/cmdk-base), hardening the core engine for modern React 19 & Base UI applications:

| Capability | `cmdk` | `cmdk-base` | `base-cmdk` |
| --- | --- | --- | --- |
| Dialog primitive | Radix UI | Base UI | **Base UI (`@base-ui/react`)** |
| Zero Radix dependencies | No | Yes | **Yes** |
| React 19 SSR & `StrictMode` hydration safe | Partial | Partial | **Verified across 24 SSR/hydration modes** |
| Prefilled query filtering during SSR (`defaultValue` / `value` / `defaultSearch`) | No | No | **Yes (zero `Empty` flash)** |
| Restores authored DOM order when clearing search or toggling `shouldFilter` | Fragile | Fragile | **Yes (`MutationObserver` order tracker)** |
| Works with arbitrary custom wrappers around `Command.Item` | Fragile | Fragile | **Yes** |
| Respects nested hidden groups, `[hidden]`, and `[inert]` ancestors | Partial | Partial | **Yes** |
| Dynamic `keywords`, item renames, dynamic `filter`, and dynamic `disabled` | Partial | Partial | **Yes** |
| Bundle format | CJS/ESM | ESM | **Pure ESM (Rolldown / `tsdown`) + `.d.ts`** |

---

## Install

```bash
npm install base-cmdk
# or
pnpm add base-cmdk
# or
bun add base-cmdk
```

Peer dependencies: `react >= 19` and `react-dom >= 19`.

---

## Quick Start

```tsx
import { Command } from "base-cmdk";

export function ProjectCommands({ openSettings }: { openSettings: () => void }) {
  return (
    <Command label="Project commands">
      <Command.Input placeholder="Find a command…" />
      <Command.List>
        <Command.Empty>No results found.</Command.Empty>
        <Command.Group heading="Project">
          <Command.Item value="settings" keywords={["preferences"]} onSelect={openSettings}>
            Settings
          </Command.Item>
        </Command.Group>
      </Command.List>
    </Command>
  );
}
```

### Modal Dialog (`Command.Dialog`)

Use `Command.Dialog` in place of `Command` for a modal command palette backed by `@base-ui/react/dialog`:

```tsx
import { useState } from "react";
import { Command } from "base-cmdk";

export function CommandPalette() {
  const [open, setOpen] = useState(false);

  return (
    <Command.Dialog open={open} onOpenChange={setOpen} label="Global command menu">
      <Command.Input placeholder="Type a command or search…" />
      <Command.List>
        <Command.Empty>No results.</Command.Empty>
        <Command.Group heading="Actions">
          <Command.Item onSelect={() => setOpen(false)}>Create project</Command.Item>
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
```

---

## Migrating from `cmdk` or `cmdk-base`

`base-cmdk` is a drop-in replacement for the standard `Command.*` API and `[cmdk-*]` CSS selectors:

```diff
- import { Command, useCommandState } from "cmdk";
+ import { Command, useCommandState } from "base-cmdk";
```

Key notes when migrating from `cmdk`:
- `Command.Dialog` uses Base UI's `Dialog.Root` props (`open`, `defaultOpen`, `onOpenChange`, `modal`, etc.) instead of Radix Dialog props, plus `overlayClassName`, `contentClassName`, and `container` for portal scoping.
- If a custom wrapper component renders `Command.Input` internally with an initial value, pass `defaultSearch` on `Command` so sibling items filter during SSR.

---

## API Reference

All primitives are exported both on `Command.*` and as named exports (`CommandRoot`, `CommandDialog`, `CommandInput`, `CommandList`, `CommandGroup`, `CommandItem`, `CommandSeparator`, `CommandEmpty`, `CommandLoading`), alongside `useCommandState` and `defaultFilter`.

### `Command` (`CommandRoot`)

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | — | Accessible name for the menu (visually hidden). |
| `value` | `string` | — | Controlled active item value. |
| `defaultValue` | `string` | — | Uncontrolled initial active item value. |
| `onValueChange` | `(value: string) => void` | — | Called when the active item changes. |
| `defaultSearch` | `string` | — | Initial query for SSR when `Command.Input` is rendered inside a wrapper component. |
| `shouldFilter` | `boolean` | `true` | Set `false` for application/server-owned filtering and ordering. |
| `filter` | `(value: string, search: string, keywords?: string[]) => number` | `defaultFilter` | Custom scoring function returning `0` (hidden) to `1` (best match). |
| `loop` | `boolean` | `false` | Wrap arrow-key navigation from end to start and vice versa. |
| `tabToGroup` | `boolean` | `false` | Cycle between groups with `Tab` / `Shift+Tab` in single-input palettes. |
| `disablePointerSelection` | `boolean` | `false` | Disable changing active selection on pointer move. |
| `vimBindings` | `boolean` | `true` | Enable `Ctrl+N`/`J` (next) and `Ctrl+P`/`K` (previous). |

### `Command.Dialog`

Accepts all `Command` props and `@base-ui/react/dialog` `Dialog.Root` props (except `children`), plus:

| Prop | Type | Description |
| --- | --- | --- |
| `overlayClassName` | `string` | Class name applied to `[cmdk-overlay]`. |
| `contentClassName` | `string` | Class name applied to `[cmdk-dialog]`. |
| `container` | `HTMLElement \| null` | Custom portal mount container (useful for scoped themes). |

### Subcomponents

- **`Command.Input`**: Accepts standard `<input>` props (except `type`/`onChange`) plus controlled `value` and `onValueChange?: (search: string) => void`.
- **`Command.List`**: Accepts `label?: string` for accessible listbox labeling. Exposes `--cmdk-list-height` CSS variable.
- **`Command.Group`**: `heading?: ReactNode`, `value?: string` (required if `heading` is omitted), `forceMount?: boolean`.
- **`Command.Item`**: `value?: string` (inferred from text content when omitted), `keywords?: string[]`, `disabled?: boolean`, `forceMount?: boolean`, `onSelect?: (value: string) => void`.
- **`Command.Separator`**: `alwaysRender?: boolean` (keep rendered during active filtering).
- **`Command.Empty`**: Rendered when `filtered.count === 0` after client registration.
- **`Command.Loading`**: `progress?: number`, `label?: string` (renders `role="progressbar"`).

### `useCommandState(selector)`

Subscribe to reactive command state inside `<Command>`:

```tsx
import { useCommandState } from "base-cmdk";

function ResultCount() {
  const count = useCommandState((state) => state.filtered.count);
  return <span>{count} results</span>;
}
```

`CommandState` fields: `search`, `value`, `selectedItemId`, `ready`, and `filtered` (`ranked`, `count`, `items`, `groups`).

### Styling Selectors

`base-cmdk` is completely unstyled and exposes semantic data/custom attributes:

- `[cmdk-root]`, `[cmdk-input]`, `[cmdk-list]`, `[cmdk-list-sizer]`
- `[cmdk-group]`, `[cmdk-group-heading]`, `[cmdk-group-items]`
- `[cmdk-item]` (with `data-selected="true"` / `data-disabled="true"` / `aria-selected`)
- `[cmdk-separator]`, `[cmdk-empty]`, `[cmdk-loading]`
- `[cmdk-overlay]`, `[cmdk-dialog]`
- CSS variable `--cmdk-list-height` on `[cmdk-list]` for smooth height transitions

---

## Development & Preview

```bash
bun install
bun run dev
```

Open `http://127.0.0.1:5173` to launch the local Vite playground with both inline and `⌘K` dialog examples.

To build with `tsdown` (Rolldown) and run the full verification suite:

```bash
bunx playwright install chromium
bun run check
```

`bun run check` type-checks, builds `dist/` with `tsdown`, builds the Vite playground, packs the npm tarball, installs it into an isolated consumer directory, and runs Node ESM, TypeScript `NodeNext`, SSR, React 19 `StrictMode` hydration, and 24 Playwright interaction scenarios.

### Releasing

```bash
bun run release patch   # or minor / major / x.y.z
```

This runs `bun run check`, bumps `package.json`, commits and pushes the `vX.Y.Z` tag, and triggers GitHub Actions (`publish.yml`) to publish via npm Trusted Publishing (OIDC) with provenance and create the GitHub Release.

---

## Credits & License

Built with appreciation on the TypeScript core of [`cmdk`](https://github.com/pacocoursey/cmdk) by Paco Coursey and [`cmdk-base`](https://github.com/borabaloglu/cmdk-base) by Bora Baloğlu.

[MIT License](./LICENSE)
