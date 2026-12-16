// Legacy entry for `@paypal/react-paypal-js/sdk-v5`, used only by tools that
// ignore package.json `exports` (webpack 4, Jest 27 and earlier). Tools that
// read `exports` resolve `./sdk-v5` from the root package.json instead.
if (process.env.NODE_ENV === "production") {
  module.exports = require("../dist/cjs/react-paypal-js.min.js");
} else {
  module.exports = require("../dist/cjs/react-paypal-js.js");
}
