---
"@paypal/paypal-js": major
---

Make the V6 API the default export.

- `@paypal/paypal-js` now exports the V6 API (`loadCoreSdkScript` and the V6 types). The root entry is ESM-only.
- The V5 loader (`loadScript`, `loadCustomScript` and the V5 types, including the global `window.paypal` type) moves to `@paypal/paypal-js/sdk-v5`, which still ships both ESM and CommonJS builds. It also resolves in toolchains that ignore package.json `exports` (TypeScript `moduleResolution: "node"`, webpack 4, Jest 27).
- `@paypal/paypal-js/sdk-v6` is deprecated but keeps working. It resolves to the same file as the root, so mixing old and new paths during migration shares one module instance. It will be removed in a future major version.
- The CDN builds in `dist/iife/` are unchanged and still contain the V5 loader.

See "Migrating to v12" in the README for details.
