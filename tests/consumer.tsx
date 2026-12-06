import { Suspense, useRef, useState } from "react";
import { Command, useCommandState, type CommandState, type CommandFilter } from "base-cmdk";

let hydrated = false;
const unblock =
  typeof window === "undefined"
    ? undefined
    : new Promise<void>((resolve) => {
        window.addEventListener(
          "resume-hydration",
          () => {
            hydrated = true;
            resolve();
          },
          { once: true },
        );
      });
function DeferredEmpty() {
  if (unblock && !hydrated) throw unblock;
  return <Command.Empty>Deferred results are empty</Command.Empty>;
}

function WrappedInput() {
  return <Command.Input defaultValue="Beta" />;
}

function StateSummary() {
  const state = useCommandState((snapshot) => snapshot);
  const selected = useCommandState((s) => ({ search: s.search, count: s.filtered.count }));
  const initial = useRef<CommandState | undefined>(undefined);
  if (state.ready && !initial.current) initial.current = state;
  return (
    <>
      <output id="state">
        {state.search}/{state.filtered.count}
      </output>
      <output id="object">
        {selected.search}/{selected.count}
      </output>
      <output id="initial">
        {initial.current?.search}/{initial.current?.filtered.count}/
        {initial.current?.filtered.items.size}
      </output>
    </>
  );
}

const ranks: Record<string, number> = { Zebra: 1, Beta: 0.9, Alpha: 0.6, Aster: 0.2 };
const rank = (value: string, query: string) => (query === "missing" ? 0 : (ranks[value] ?? 0));
const all = () => 1;
const none = () => 0;

export function Fixture({ mode }: { mode: string }) {
  const [changed, setChanged] = useState(false);
  const [automatic, setAutomatic] = useState(true);
  const [last, setLast] = useState("");
  const [clicks, setClicks] = useState(0);
  const row = (value: string, options: React.ComponentProps<typeof Command.Item> = {}) => (
    <Command.Item key={value} value={value} onSelect={setLast} {...options}>
      {value}
    </Command.Item>
  );
  function results() {
    switch (mode) {
      case "hidden":
        return <div hidden={!changed}>{row("Beta")}</div>;
      case "nested":
        return (
          <Command.Group heading="Outer" hidden={changed}>
            <Command.Group heading="Inner">{row("Beta")}</Command.Group>
          </Command.Group>
        );
      case "deferred":
      case "empty":
        return null;
      case "forced":
        return (
          <>
            <Command.Group heading="Extras">
              {row("Pinned", { forceMount: true })}
              {row("Regular")}
            </Command.Group>
            {row("Visible")}
          </>
        );
      case "onlyForced":
        return row("Pinned", { forceMount: true });
      case "keywords":
        return row("Action", { keywords: [changed ? "newkey" : "oldkey"] });
      case "rename": {
        const name = changed ? "Delta" : "Alpha";
        return <Command.Item value={name}>{name}</Command.Item>;
      }
      case "async":
        return changed && row("Alpha");
      case "wrappers": {
        const names = changed ? ["Zebra", "Alpha", "Beta"] : ["Alpha", "Beta"];
        return (
          <Command.Group heading="Wrapped">
            {names.map((name) => (
              <section key={name}>
                <div>{row(name)}</div>
              </section>
            ))}
          </Command.Group>
        );
      }
      case "order": {
        const groups = [
          <Command.Group key="a" heading="First">
            {(changed ? ["Aster", "Alpha"] : ["Alpha", "Aster"]).map((name) => row(name))}
          </Command.Group>,
          <Command.Group key="b" heading="Second">
            {row("Beta")}
            {changed && row("Zebra")}
          </Command.Group>,
        ];
        return changed ? groups.reverse() : groups;
      }
      default:
        return (
          <>
            {row("Alpha", { disabled: mode === "disable" && changed })}
            {row("Beta")}
          </>
        );
    }
  }

  let filter: CommandFilter | undefined;
  if (mode === "wrappers" || mode === "order") filter = rank;
  if (mode === "filter") filter = changed ? all : none;
  if (mode === "prefilledCustom") filter = (value) => Number(value === "Alpha");
  const body = (
    <>
      {mode === "wrappedInput" ? (
        <WrappedInput />
      ) : (
        <Command.Input
          id={mode === "ids" ? "find-command" : undefined}
          defaultValue={mode === "prefilledDefault" ? "Beta" : undefined}
          value={
            ["prefilled", "prefilledCustom", "prefilledManual"].includes(mode) ? "Beta" : undefined
          }
          aria-label={mode === "inputName" ? "Input name" : undefined}
          aria-labelledby={mode === "inputLabel" ? "input-heading" : undefined}
        />
      )}
      <Command.List
        id={mode === "ids" ? "my-results" : undefined}
        aria-label={mode === "ids" ? "Commands" : undefined}
      >
        {mode === "deferred" ? (
          <Suspense fallback={null}>
            <DeferredEmpty />
          </Suspense>
        ) : (
          <Command.Empty>No results</Command.Empty>
        )}
        {results()}
      </Command.List>
      <StateSummary />
      <button onClick={() => setClicks((n) => n + 1)}>Manage</button>
    </>
  );
  return (
    <>
      {mode === "ids" && <label htmlFor="find-command">Find a command</label>}
      <span id="input-heading">External input name</span>
      <span id="root-heading">External palette name</span>
      {mode === "dialog" ? (
        <Command.Dialog open aria-label="Dialog name">
          {body}
        </Command.Dialog>
      ) : (
        <Command
          aria-label={mode === "ids" ? undefined : "Palette name"}
          aria-labelledby={mode === "rootLabel" ? "root-heading" : undefined}
          value={mode === "controlled" ? "Alpha" : undefined}
          defaultSearch={mode === "wrappedInput" ? "Beta" : undefined}
          filter={filter}
          shouldFilter={automatic && mode !== "prefilledManual"}
        >
          {body}
        </Command>
      )}
      <button onClick={() => setChanged((v) => !v)}>Update</button>
      <button onClick={() => setAutomatic((v) => !v)}>Toggle filtering</button>
      <output id="last">{last}</output>
      <output id="clicks">{clicks}</output>
    </>
  );
}
