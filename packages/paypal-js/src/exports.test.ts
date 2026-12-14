import { readFileSync } from "fs";

import { describe, test, expect } from "vitest";

// Read + parse instead of importing package.json so this stays valid under
// the tsconfig (no resolveJsonModule) and matches the bundle tests' use of fs.
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
  exports: Record<string, Record<string, string>>;
};
const sdkV5Proxy = JSON.parse(
  readFileSync("sdk-v5/package.json", "utf8"),
) as Record<string, string>;

describe("package.json exports", () => {
  // The "./sdk-v6" subpath must declare a "default" condition as a terminal
  // fallback. Without it, tracers/bundlers (e.g. @vercel/nft) can mis-resolve
  // the subpath and fall back to the v5 entry. See issue #979.
  test('"./sdk-v6" declares a default condition', () => {
    expect(pkg.exports["./sdk-v6"]).toHaveProperty("default");
  });

  test('"./sdk-v5" resolves to the v5 ESM and CJS builds', () => {
    expect(pkg.exports["./sdk-v5"]).toEqual({
      types: "./types/index.d.ts",
      import: "./dist/esm/paypal-js.js",
      require: "./dist/cjs/paypal-js.js",
    });
  });

  // The sdk-v5/ folder lets toolchains that ignore `exports` (TypeScript
  // moduleResolution "node", webpack 4, Jest 27) resolve `/sdk-v5`.
  test("sdk-v5 proxy folder points at the v5 builds", () => {
    expect(sdkV5Proxy).toMatchObject({
      main: "./index.js",
      module: "../dist/esm/paypal-js.js",
      types: "../types/index.d.ts",
    });
  });
});
