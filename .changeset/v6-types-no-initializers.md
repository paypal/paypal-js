---
"@paypal/paypal-js": patch
---

Remove default-value initializers from optional parameters in the v6 type declarations. They are not valid in `.d.ts` files (TS1015/TS2371) and broke type checking for projects with `skipLibCheck: false`.
