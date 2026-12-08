---
"@paypal/paypal-js": patch
---

Remove default-value initializers from optional `start()` parameters in the v6 type declarations. Initializers are not allowed in `.d.ts` files and caused TS1015/TS2371 errors for projects type checking with `skipLibCheck: false`. The published types are now type checked with `skipLibCheck` disabled.
