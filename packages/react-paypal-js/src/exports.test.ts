import { readFileSync } from "fs";
import { resolve } from "path";

// Read + parse instead of importing package.json so the assertions run
// against the file as published, independent of TS JSON module settings.
const readJson = (path: string) =>
  JSON.parse(readFileSync(resolve(__dirname, "..", path), "utf8"));

const pkg = readJson("package.json") as {
  sideEffects: string[];
  files: string[];
  exports: Record<string, Record<string, string>>;
};
const sdkV5Proxy = readJson("sdk-v5/package.json") as Record<string, unknown>;

describe("package.json exports", () => {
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
