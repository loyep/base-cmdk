# base-cmdk

Fast, composable, unstyled command menu for **React 19** built on **Base UI** — drop-in `cmdk` ergonomics with rock-solid SSR/hydration, source-order preservation, and zero Radix dependencies.

[![npm version](https://img.shields.io/npm/v/base-cmdk)](https://www.npmjs.com/package/base-cmdk)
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
| Native ESM + TypeScript (`NodeNext`) declarations | CJS/ESM | ESM | **Pure ESM (Rolldown / `tsdown`) + `.d.ts`** |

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

## API Highlights

- **Selection & Query Control**: Use `value` / `defaultValue` / `onValueChange` on `Command` to control active item selection, and `value` / `defaultValue` / `onValueChange` on `Command.Input` for the search query.
- **SSR Prefilled Search**: Use `Command.Input defaultValue` for an uncontrolled initial query. If a custom wrapper component renders `Command.Input` internally, pass the same initial query as `defaultSearch` on `Command` so sibling items filter during SSR.
- **Custom Filtering & Ordering**: Automatic fuzzy ranking scores matches by `value` and `keywords`, and restores authored DOM order when the query is cleared. Pass a custom `filter` function or set `shouldFilter={false}` for server/application-owned filtering.
- **State Subscriptions**: Use `useCommandState((state) => state.filtered.count)` (or object selectors) to subscribe to search state and visible item counts.
- **Keyboard & Accessibility**: Full arrow/Home/End/Vim (`Ctrl+N`/`Ctrl+P`/`Ctrl+J`/`Ctrl+K`) navigation, optional `tabToGroup` for single-input dialogs, and strict `aria-controls` / `aria-activedescendant` management.
- **Force Mount**: Pass `forceMount` on `Command.Item` or `Command.Group` to keep pinned actions mounted regardless of query score.

### Styling Selectors

`base-cmdk` is completely unstyled and exposes semantic attributes:

- `[cmdk-root]`, `[cmdk-input]`, `[cmdk-list]`, `[cmdk-list-sizer]`
- `[cmdk-group]`, `[cmdk-group-heading]`, `[cmdk-group-items]`
- `[cmdk-item]` (with `data-selected="true"` / `data-disabled="true"` / `aria-selected`)
- `[cmdk-separator]`, `[cmdk-empty]`, `[cmdk-loading]`
- `[cmdk-overlay]`, `[cmdk-dialog]`
- CSS variable `--cmdk-list-height` on `[cmdk-list]` for smooth height animations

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
