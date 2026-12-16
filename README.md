## PayPal JS Monorepo

This is a collection of libraries intended to help developers more easily integrate with PayPal's JS SDK

### Packages Available

Below is a list of available packages to install.

Each package has its own documentation in its respective README.

- [@paypal/paypal-js](./packages/paypal-js/README.md): PayPal's Vanilla JS loader and TypeScript types
- [@paypal/react-paypal-js](./packages/react-paypal-js/README.md): PayPal's React library
- [@paypal/react-paypal-js-storybook](./packages/react-paypal-js-storybook/v6/README.md): Storybook documentation for PayPal's React library

### Contributing

See the [contributing guide](./.github/CONTRIBUTING.md) to set up the repo, run tests and open a pull request. Every pull request needs a changeset (`npm run changeset:add`), or CI will fail.

### Releasing

#### Releasing a new latest

To release a new version please leverage Github Actions. There is a release action that can be run to create a new release.

#### Release a new alpha

There is no Github Action for alpha release at this time. Because this repo utilizes changesets we can follow their process locally in the meantime. This document can be seen [here](https://github.com/changesets/changesets/blob/main/docs/prereleases.md).
