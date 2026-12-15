import { version } from "../index";
import type * as declared from "../index";
import type * as runtime from "../../../src/v6/index";

// `version` is a runtime export of the V6 entry, so it must be declared too.
export const declaredVersion: string = version;

// Every runtime export of src/v6/index.ts must also be declared in
// types/v6/index.d.ts. If one is missing, `MissingFromDeclarations` is no
// longer `never`, so assigning `true` below fails type checking.
type MissingFromDeclarations = Exclude<
  keyof typeof runtime,
  keyof typeof declared
>;
export const allRuntimeExportsDeclared: [MissingFromDeclarations] extends [
  never,
]
  ? true
  : false = true;
