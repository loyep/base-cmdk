import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const root = resolve(import.meta.dir, "..");
const temp = mkdtempSync(join(tmpdir(), "base-cmdk-consumer-"));
const run = (command, args, cwd = temp) =>
  execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
try {
  const [packed] = JSON.parse(
    run("npm", ["pack", "--ignore-scripts", "--json", "--pack-destination", temp], root),
  );
  const files = packed.files.map((file) => file.path);
  for (const file of ["dist/index.js", "dist/index.d.ts", "LICENSE", "README.md"])
    assert.ok(files.includes(file), file);
  assert.ok(
    files.every((file) => /^(dist\/.*\.(js|d\.ts)|LICENSE|README\.md|package\.json)$/.test(file)),
  );
  const versions = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).devDependencies;
  const deps = Object.fromEntries(
    ["react", "react-dom", "@types/react", "@types/react-dom"].map((name) => [
      name,
      versions[name],
    ]),
  );
  writeFileSync(
    join(temp, "package.json"),
    JSON.stringify({
      private: true,
      type: "module",
      dependencies: { ...deps, [packed.name]: "file:./" + packed.filename },
    }),
  );
  run("bun", ["install", "--prefer-offline", "--ignore-scripts"]);
  const tree = run("bun", ["pm", "ls", "--all"]);
  assert.doesNotMatch(tree, /@radix-ui\/|tailwindcss|ui-kit@/);
  copyFileSync(join(import.meta.dir, "consumer.tsx"), join(temp, "consumer.tsx"));
  writeFileSync(
    join(temp, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        module: "NodeNext",
        target: "ES2022",
        jsx: "react-jsx",
        strict: true,
        types: ["react", "react-dom"],
      },
      include: ["consumer.tsx"],
    }),
  );
  run("node", [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.json"]);

  const modes = [
    "empty",
    "deferred",
    "forced",
    "onlyForced",
    "keywords",
    "rename",
    "async",
    "order",
    "wrappers",
    "hidden",
    "nested",
    "ids",
    "prefilled",
    "prefilledDefault",
    "wrappedInput",
    "prefilledCustom",
    "prefilledManual",
    "filter",
    "disable",
    "controlled",
    "inputName",
    "inputLabel",
    "rootLabel",
    "dialog",
  ];
  const html = JSON.parse(
    run("node", [
      "--input-type=module",
      "-e",
      `
    import { renderToString } from "react-dom/server";
    import { createElement } from "react";
    import { Fixture } from "./consumer.js";
    const modes = JSON.parse(process.argv[1]);
    console.log(JSON.stringify(Object.fromEntries(modes.map(mode => [mode, renderToString(createElement(Fixture, {mode}))]))));
  `,
      JSON.stringify(modes),
    ]),
  );
  for (const mode of ["wrappedInput", "prefilled", "prefilledDefault"]) {
    assert.match(html[mode], /value="Beta"/);
    assert.match(html[mode], />Beta<\/div>/);
    assert.doesNotMatch(html[mode], />Alpha<\/div>/);
  }
  assert.match(html.prefilledCustom, />Alpha<\/div>/);
  assert.doesNotMatch(html.prefilledCustom, />Beta<\/div>/);
  assert.match(html.prefilledManual, />Alpha<\/div>/);
  assert.match(html.prefilledManual, />Beta<\/div>/);
  assert.match(html.ids, /aria-controls="my-results"/);
  assert.match(html.forced, /cmdk-item=""/);
  for (const markup of Object.values(html)) assert.doesNotMatch(markup, /cmdk-empty=""/);
  writeFileSync(
    join(temp, "hydrate.js"),
    `
    import { hydrateRoot } from "react-dom/client";
    import { StrictMode, createElement } from "react";
    import { Fixture } from "./consumer.js";
    hydrateRoot(document.getElementById("app"), createElement(StrictMode, null, createElement(Fixture, { mode: location.pathname.slice(1) })),
      { onRecoverableError(error) { window.dispatchEvent(new ErrorEvent("error", { message: error.message, error })); } });
  `,
  );
  const bundle = await Bun.build({
    entrypoints: [join(temp, "hydrate.js")],
    target: "browser",
    define: { "process.env.NODE_ENV": '"development"' },
  });
  if (!bundle.success) throw new AggregateError(bundle.logs, "Could not bundle installed package");
  const script = await bundle.outputs[0].text();
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      const path = new URL(req.url).pathname.slice(1);
      if (path === "hydrate.js")
        return new Response(script, { headers: { "Content-Type": "text/javascript" } });
      return new Response(
        '<!doctype html><div id="app">' +
          (html[path] ?? "") +
          '</div><script type="module" src="/hydrate.js"></script>',
        { headers: { "Content-Type": "text/html" } },
      );
    },
  });
  try {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      page.setDefaultTimeout(4000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      const go = (mode) => page.goto(new URL(mode, server.url).href);
      const input = page.getByRole("combobox");
      const button = (name) => page.getByRole("button", { name, exact: true });
      const update = () => button("Update").click();
      const visible = () => page.getByRole("option").allTextContents();
      const active = () =>
        input.evaluate((el) => {
          const id = el.getAttribute("aria-activedescendant");
          if (!id) return null;
          const option = document.getElementById(id);
          if (
            !option ||
            option.closest("[hidden], [inert]") ||
            option.getAttribute("aria-disabled") === "true"
          )
            throw new Error("Invalid active descendant: " + id);
          return option.textContent;
        });
      const state = async (search, count) => {
        const expected = search + "/" + count;
        await page.waitForFunction(
          (value) => document.querySelector("#state")?.textContent === value,
          expected,
        );
        assert.equal(await page.locator("#object").textContent(), expected);
      };

      for (const mode of ["wrappedInput", "prefilled", "prefilledDefault"]) {
        await go(mode);
        await state("Beta", 1);
        assert.deepEqual(await visible(), ["Beta"]);
      }
      await input.fill("Alpha");
      await state("Alpha", 1);
      assert.equal(await active(), "Alpha");

      await go("hidden");
      await input.fill("Beta");
      await state("Beta", 0);
      await page.getByText("No results").waitFor();
      await update();
      await state("Beta", 1);
      assert.equal(await active(), "Beta");
      await update();
      await state("Beta", 0);
      assert.equal(await active(), null);

      await go("nested");
      await input.fill("Beta");
      await state("Beta", 1);
      assert.equal(await active(), "Beta");
      await update();
      await state("Beta", 0);

      await go("ids");
      await page.getByRole("combobox", { name: "Find a command" }).waitFor();
      await page.getByRole("listbox", { name: "Commands" }).waitFor();
      await input.focus();
      await page.getByRole("option", { name: "Beta" }).click();
      assert.equal(await page.locator("#last").textContent(), "Beta");
      assert.equal(await input.evaluate((el) => document.activeElement === el), true);
      await page.keyboard.type("A");
      await state("A", 2);
      await input.press("End");
      await input.press("Enter");
      assert.equal(await page.locator("#last").textContent(), await active());

      await go("forced");
      await input.fill("visible");
      await state("visible", 1);
      assert.equal(await active(), "Visible");
      await input.press("Enter");
      assert.equal(await page.locator("#last").textContent(), "Visible");
      await input.fill("missing");
      await state("missing", 0);
      assert.equal(await active(), null);
      await input.press("Enter");
      assert.equal(await page.locator("#last").textContent(), "Visible");
      assert.equal(await page.locator("#initial").textContent(), "/3/3");

      await go("onlyForced");
      await input.fill("missing");
      await state("missing", 1);
      assert.equal(await active(), "Pinned");
      assert.equal(await page.locator("[cmdk-empty]").count(), 0);
      await button("Manage").press("Enter");
      assert.equal(await page.locator("#clicks").textContent(), "1");
      assert.equal(await page.locator("#last").textContent(), "");

      await go("keywords");
      await input.fill("oldkey");
      await update();
      await state("oldkey", 0);
      await input.fill("newkey");
      await state("newkey", 1);
      assert.equal(await active(), "Action");

      await go("rename");
      await input.fill("alpha");
      await update();
      await state("alpha", 0);
      await page.getByText("No results").waitFor();
      assert.equal(await active(), null);
      await input.fill("delta");
      assert.equal(await active(), "Delta");

      await go("filter");
      await input.fill("nomatch");
      await state("nomatch", 0);
      await update();
      await state("nomatch", 2);
      assert.equal(await active(), "Alpha");

      await go("async");
      await input.fill("alpha");
      await update();
      await state("alpha", 1);
      await input.press("Enter");
      assert.equal(await page.locator("#last").textContent(), "Alpha");

      await go("disable");
      await update();
      assert.equal(await active(), "Beta");
      await input.press("Enter");
      assert.equal(await page.locator("#last").textContent(), "Beta");

      await go("controlled");
      await input.fill("beta");
      await state("beta", 1);
      assert.equal(await active(), null);
      await input.press("Enter");
      assert.equal(await page.locator("#last").textContent(), "");

      await go("order");
      await input.fill("rank");
      assert.deepEqual(await visible(), ["Beta", "Alpha", "Aster"]);
      assert.equal(
        await page
          .locator("[cmdk-list-sizer] > [cmdk-group]:first-child [cmdk-item]:first-child")
          .textContent(),
        "Beta",
      );
      assert.equal(
        await page
          .locator("[cmdk-list-sizer] > [cmdk-group]:nth-child(2) [cmdk-item]:nth-child(2)")
          .textContent(),
        "Aster",
      );
      await input.fill("");
      assert.deepEqual(await visible(), ["Alpha", "Aster", "Beta"]);
      assert.equal(await active(), "Alpha");
      await input.fill("rank");
      await update();
      assert.deepEqual(await visible(), ["Zebra", "Beta", "Alpha", "Aster"]);
      await button("Toggle filtering").click();
      assert.deepEqual(await visible(), ["Beta", "Zebra", "Aster", "Alpha"]);
      await button("Toggle filtering").click();
      await input.fill("");
      assert.deepEqual(await visible(), ["Beta", "Zebra", "Aster", "Alpha"]);
      assert.equal(await active(), "Beta");

      await go("wrappers");
      await input.fill("rank");
      assert.deepEqual(await visible(), ["Beta", "Alpha"]);
      await input.fill("missing");
      await state("missing", 0);
      await input.fill("");
      assert.deepEqual(await visible(), ["Alpha", "Beta"]);
      await input.fill("rank");
      await update();
      assert.deepEqual(await visible(), ["Zebra", "Beta", "Alpha"]);
      await input.fill("");
      assert.deepEqual(await visible(), ["Zebra", "Alpha", "Beta"]);

      await go("deferred");
      await button("Manage").press("Enter");
      assert.equal(await page.locator("#clicks").textContent(), "1");
      await page.evaluate(() => window.dispatchEvent(new Event("resume-hydration")));
      await page.getByText("Deferred results are empty").waitFor();

      await go("empty");
      await page.getByRole("combobox", { name: "Palette name" }).waitFor();
      await page.getByText("No results").waitFor();
      for (const [mode, name] of [
        ["inputName", "Input name"],
        ["inputLabel", "External input name"],
        ["rootLabel", "External palette name"],
        ["dialog", "Dialog name"],
      ]) {
        await go(mode);
        await page.getByRole("combobox", { name }).waitFor();
      }
      await page.getByRole("dialog", { name: "Dialog name" }).waitFor();
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  } finally {
    server.stop(true);
  }
  console.log(
    packed.name +
      "@" +
      packed.version +
      " passed tarball install, Node ESM, TypeScript, SSR, hydration and command interaction checks (" +
      packed.size +
      " bytes).",
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
