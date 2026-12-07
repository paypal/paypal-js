---
"@paypal/react-paypal-js": patch
---

Fix `usePayPalCreditSavePaymentSession` (and `PayPalCreditSavePaymentButton`) to call `sdkInstance.createPayPalCreditSavePaymentSession` instead of `createPayPalSavePaymentSession`.
