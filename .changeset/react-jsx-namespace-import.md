---
"@paypal/react-paypal-js": patch
---

Import the `JSX` type from `react` in components that annotate their return type as `JSX.Element`. The emitted declarations relied on the global `JSX` namespace, which `@types/react` 19 no longer provides, so type checking failed with `skipLibCheck: false`.
