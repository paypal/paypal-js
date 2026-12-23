---
"@paypal/react-paypal-js": patch
---

Forward Braintree v6 session options that were silently dropped: `shippingCallbackUrl`, `shippingAddressOverride`, and `contactPreference` on `BraintreePayPalOneTimePaymentButton`, `shippingCallbackUrl` on `BraintreePayPalCheckoutWithVaultButton`, and `contactPreference` in `useBraintreePayPalOneTimePaymentSession`.
