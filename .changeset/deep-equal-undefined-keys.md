---
"@paypal/react-paypal-js": patch
---

Fix `useEligibleMethods` reusing eligibility from a different payload when one payload has a field set to `undefined` and the other has a different field.
