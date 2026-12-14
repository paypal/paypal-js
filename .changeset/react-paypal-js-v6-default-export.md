---
"@paypal/react-paypal-js": major
---

Make the V6 API the default export.

- `@paypal/react-paypal-js` now exports the V6 components and hooks (`PayPalProvider`, `PayPalOneTimePaymentButton`, ...). The root entry is ESM-only.
- The V6 server utilities (`fetchEligibleMethods`) move to `@paypal/react-paypal-js/server`.
- The V5 components (`PayPalScriptProvider`, `PayPalButtons`, ...) move to `@paypal/react-paypal-js/sdk-v5`, which still ships both ESM and CommonJS builds. It also resolves in toolchains that ignore package.json `exports` (TypeScript `moduleResolution: "node"`, webpack 4, Jest 27).
- `@paypal/react-paypal-js/sdk-v6` and `@paypal/react-paypal-js/sdk-v6/server` are deprecated but keep working. They resolve to the same files as the root and `/server`, so mixing old and new paths during migration shares one set of React contexts. They will be removed in a future major version.
- Now depends on `@paypal/paypal-js` v12, which makes the same change to its entry points.

See "Migrating to v11" in the README for details.
