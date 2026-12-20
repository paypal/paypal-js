---
"@paypal/paypal-js": patch
---

Reject the v6 script loader with an `Error` when the window namespace is missing after the load event, instead of rejecting with a plain string, so `catch (error)` receives a value with a `message` and a stack, as the v5 loader and the other failure paths in the same function already do.
