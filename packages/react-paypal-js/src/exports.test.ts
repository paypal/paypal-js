import { readFileSync } from "fs";
import { resolve } from "path";

// Read + parse instead of importing package.json so the assertions run
// against the file as published, independent of TS JSON module settings.
const readJson = (path: string) =>
  JSON.parse(readFileSync(resolve(__dirname, "..", path), "utf8"));

const pkg = readJson("package.json") as {
  main: string;
  module: string;
  types: string;
  sideEffects: string[];
  files: string[];
  exports: Record<string, Record<string, string>>;
};
const sdkV5Proxy = readJson("sdk-v5/package.json") as Record<string, unknown>;

describe("package.json exports", () => {
  // The v6 entries must declare a "default" condition as a terminal fallback
  // so tracers/bundlers (e.g. @vercel/nft) don't mis-resolve them. See the
  // equivalent paypal-js fix for issue #979.
  test.each([".", "./server", "./sdk-v6", "./sdk-v6/server"])(
    '"%s" declares a default condition',
    (entry) => {
      expect(pkg.exports[entry]).toHaveProperty("default");
    },
  );

  test('"." resolves to the v6 build', () => {
    expect(pkg.exports["."]).toEqual({
      types: "./dist/types/v6/index.d.ts",
      import: "./dist/v6/esm/react-paypal-js.js",
      default: "./dist/v6/esm/react-paypal-js.js",
    });
  });

  test('"./server" resolves to the v6 server build', () => {
    expect(pkg.exports["./server"]).toEqual({
      types: "./dist/types/v6/server.d.ts",
      import: "./dist/v6/esm/server.js",
      default: "./dist/v6/esm/server.js",
    });
  });

  // The deprecated "/sdk-v6" paths must resolve to the exact same files as
  // their replacements so mixed imports during migration share one module
  // instance, and therefore one set of React contexts.
  test('"./sdk-v6" is an alias of "."', () => {
    expect(pkg.exports["./sdk-v6"]).toEqual(pkg.exports["."]);
  });

  test('"./sdk-v6/server" is an alias of "./server"', () => {
    expect(pkg.exports["./sdk-v6/server"]).toEqual(pkg.exports["./server"]);
  });

  test("legacy main/module/types fields point at the v6 build", () => {
    expect(pkg.main).toBe("dist/v6/esm/react-paypal-js.js");
    expect(pkg.module).toBe("dist/v6/esm/react-paypal-js.js");
    expect(pkg.types).toBe("dist/types/v6/index.d.ts");
  });

  test('"./sdk-v5" resolves to the v5 ESM and CJS builds', () => {
    expect(pkg.exports["./sdk-v5"]).toEqual({
      types: "./dist/types/index.d.ts",
      import: "./dist/esm/react-paypal-js.js",
      require: "./dist/cjs/react-paypal-js.js",
    });
  });

  // The sdk-v5/ folder lets toolchains that ignore `exports` (TypeScript
  // moduleResolution "node", webpack 4, Jest 27) resolve `/sdk-v5`.
  test("sdk-v5 proxy folder points at the v5 builds and is published", () => {
    expect(sdkV5Proxy).toMatchObject({
      main: "./index.js",
      module: "../dist/esm/react-paypal-js.js",
      types: "../dist/types/index.d.ts",
    });
    expect(pkg.files).toContain("sdk-v5");
    expect(pkg.sideEffects).toContain("./sdk-v5/index.js");
  });
});
