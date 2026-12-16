import { readFileSync } from "fs";

import { describe, test, expect } from "vitest";

// Read + parse instead of importing package.json so this stays valid under
// the tsconfig (no resolveJsonModule) and matches the bundle tests' use of fs.
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
  main: string;
  module: string;
  types: string;
  exports: Record<string, Record<string, string>>;
};
const sdkV5Proxy = JSON.parse(
  readFileSync("sdk-v5/package.json", "utf8"),
) as Record<string, string>;

describe("package.json exports", () => {
  // The v6 entries must declare a "default" condition as a terminal fallback.
  // Without it, tracers/bundlers (e.g. @vercel/nft) can mis-resolve the entry
  // and fall back to the v5 build. See issue #979.
  test.each([".", "./sdk-v6"])('"%s" declares a default condition', (entry) => {
    expect(pkg.exports[entry]).toHaveProperty("default");
  });

  test('"." resolves to the v6 build', () => {
    expect(pkg.exports["."]).toEqual({
      types: "./types/v6/index.d.ts",
      import: "./dist/v6/esm/paypal-js.js",
      default: "./dist/v6/esm/paypal-js.js",
    });
  });

  // "./sdk-v6" is a deprecated alias of "." and must resolve to the exact same
  // file, so both paths share one module instance (and one in-flight script
  // load cache) for consumers migrating file by file.
  test('"./sdk-v6" is an alias of "."', () => {
    expect(pkg.exports["./sdk-v6"]).toEqual(pkg.exports["."]);
  });

  test("legacy main/module/types fields point at the v6 build", () => {
    expect(pkg.main).toBe("dist/v6/esm/paypal-js.js");
    expect(pkg.module).toBe("dist/v6/esm/paypal-js.js");
    expect(pkg.types).toBe("types/v6/index.d.ts");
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
