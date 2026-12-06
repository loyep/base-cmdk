import { useEffect, useState } from "react";
import { Command, useCommandState } from "base-cmdk";

const COMMANDS = [
  {
    group: "Workspace",
    items: [
      { value: "New Project", keywords: ["create", "repo", "init"], shortcut: "N" },
      { value: "Switch Branch", keywords: ["git", "checkout"], shortcut: "B" },
      { value: "Invite Teammates", keywords: ["members", "share"], shortcut: "I" },
    ],
  },
  {
    group: "Navigation",
    items: [
      { value: "Settings", keywords: ["preferences", "config"], shortcut: "," },
      { value: "Billing & Usage", keywords: ["invoice", "plan", "quota"] },
      { value: "API Keys", keywords: ["tokens", "secret"] },
    ],
  },
  {
    group: "Appearance",
    items: [
      { value: "Toggle Compact Mode", keywords: ["density", "layout"] },
      { value: "Keyboard Shortcuts", keywords: ["hotkeys", "help"], shortcut: "?" },
    ],
  },
];

function CommandFooter() {
  const count = useCommandState((state) => state.filtered.count);
  const search = useCommandState((state) => state.search);
  return (
    <div className="cmd-footer">
      <span>
        {count} {count === 1 ? "result" : "results"}
        {search ? ` for “${search}”` : ""}
      </span>
      <span>
        <kbd>↑</kbd> <kbd>↓</kbd> navigate · <kbd>↵</kbd> select
      </span>
    </div>
  );
}

function CommandItems({ onRun }: { onRun: (label: string) => void }) {
  return (
    <>
      <Command.Input placeholder="Type a command or search…" />
      <Command.List>
        <Command.Empty>No matching commands.</Command.Empty>
        {COMMANDS.map((section, idx) => (
          <div key={section.group}>
            {idx > 0 && <Command.Separator />}
            <Command.Group heading={section.group}>
              {section.items.map((item) => (
                <Command.Item
                  key={item.value}
                  value={item.value}
                  keywords={item.keywords}
                  onSelect={() => onRun(item.value)}
                >
                  <span>{item.value}</span>
                  {item.shortcut ? (
                    <kbd>{item.shortcut}</kbd>
                  ) : (
                    <span className="item-meta">{section.group}</span>
                  )}
                </Command.Item>
              ))}
            </Command.Group>
          </div>
        ))}
        <Command.Separator />
        <Command.Group heading="Quick action" forceMount>
          <Command.Item
            value="Ask Assistant"
            forceMount
            onSelect={() => onRun("Ask Assistant")}
          >
            <span>Ask Assistant</span>
            <span className="item-meta">Always visible</span>
          </Command.Item>
        </Command.Group>
      </Command.List>
      <CommandFooter />
    </>
  );
}

export function App() {
  const [open, setOpen] = useState(false);
  const [loop, setLoop] = useState(true);
  const [tabToGroup, setTabToGroup] = useState(false);
  const [lastAction, setLastAction] = useState("None yet");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const run = (label: string) => {
    setLastAction(label);
    setOpen(false);
  };

  return (
    <main className="page">
      <header className="hero">
        <div>
          <h1>base-cmdk</h1>
          <p>Unstyled React 19 command menu built on Base UI.</p>
        </div>
        <button type="button" className="trigger" onClick={() => setOpen(true)}>
          <span>Open Dialog</span>
          <kbd>⌘K</kbd>
        </button>
      </header>

      <div className="controls">
        <label className="toggle">
          <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
          Loop navigation
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={tabToGroup}
            onChange={(e) => setTabToGroup(e.target.checked)}
          />
          Tab between groups
        </label>
      </div>

      <Command label="Inline playground" loop={loop} tabToGroup={tabToGroup}>
        <CommandItems onRun={run} />
      </Command>

      <div className="status-bar">
        <span>Last selected: {lastAction}</span>
        <span>Press ⌘K / Ctrl+K for modal</span>
      </div>

      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        label="Modal command palette"
        loop={loop}
        tabToGroup={tabToGroup}
      >
        <CommandItems onRun={run} />
      </Command.Dialog>
    </main>
  );
}
