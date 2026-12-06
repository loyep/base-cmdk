import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
  fixedExtension: false,
  platform: "browser",
  target: "es2022",
});
