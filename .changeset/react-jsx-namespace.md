---
"@paypal/react-paypal-js": patch
---

Use `React.JSX.Element` instead of the global `JSX.Element` for component return types. `@types/react` 19 removed the global `JSX` namespace, so the published types failed with "Namespace 'global.JSX' has no exported member 'Element'" for projects type checking with `skipLibCheck: false`.
