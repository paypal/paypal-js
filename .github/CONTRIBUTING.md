# Contributing to paypal-js

Thanks for helping improve PayPal's JS libraries. This guide covers how to set up the monorepo, make a change and open a pull request.

## Prerequisites

- [Node.js](https://nodejs.org/) at the version in [`.nvmrc`](../.nvmrc). With [nvm](https://github.com/nvm-sh/nvm), run `nvm use` from the repo root.
- npm, which ships with Node. The repo uses [npm workspaces](https://docs.npmjs.com/cli/using-npm/workspaces) to manage its packages, so use npm rather than yarn or pnpm.

## Setup

1. [Fork](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks/fork-a-repo) this repository.
2. Clone your fork and install dependencies from the repo root:

   ```bash
   git clone git@github.com:<your-username>/paypal-js.git
   cd paypal-js
   npm install
   ```

   `npm install` also sets up a [husky](https://typicode.github.io/husky/) pre-commit hook that runs Prettier on staged files.

## Packages

| Path                                    | Package                                                                                      | Description                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `packages/paypal-js`                    | [`@paypal/paypal-js`](../packages/paypal-js/README.md)                                       | Vanilla JS loader and TypeScript types      |
| `packages/react-paypal-js`              | [`@paypal/react-paypal-js`](../packages/react-paypal-js/README.md)                           | React components and hooks                  |
| `packages/react-paypal-js-storybook/v5` | `@paypal/react-paypal-js-storybook-v5`                                                       | Storybook docs for the v5 React integration |
| `packages/react-paypal-js-storybook/v6` | [`@paypal/react-paypal-js-storybook-v6`](../packages/react-paypal-js-storybook/v6/README.md) | Storybook docs for the v6 React integration |

## Local development

Run these from the repo root:

| Command                | What it does                                           |
| ---------------------- | ------------------------------------------------------ |
| `npm run dev`          | Builds `paypal-js` and `react-paypal-js` in watch mode |
| `npm run storybook:v5` | Starts the v5 Storybook                                |
| `npm run storybook:v6` | Starts the v6 Storybook                                |
| `npm run build`        | Builds every package                                   |
| `npm test`             | Runs lint, then each package's unit tests              |
| `npm run test:e2e`     | Runs the Playwright end-to-end tests in `paypal-js`    |
| `npm run format`       | Formats the repo with [Prettier](https://prettier.io)  |

To run a single package's scripts, use `--workspace`, for example `npm test --workspace=@paypal/react-paypal-js`.

## Before opening a pull request

CI runs these checks on every pull request (see [`.github/workflows/main.yml`](workflows/main.yml)). Run them locally first:

```bash
npm run build
npm run format
npm test
```

Also:

- Add or update tests for your change.
- Update the README or Storybook stories if you change a public API.

## Changesets

This repo uses [changesets](https://github.com/changesets/changesets) for versioning and changelogs. **CI blocks any pull request that doesn't include a changeset.** It checks with `npx changeset status --since=origin/main`.

To add one:

```bash
npm run changeset:add
```

Choose the packages you changed and the type of bump (patch, minor or major), then write a short summary. Your summary goes into the package's changelog. Commit the new file in `.changeset/` with the rest of your change.

## Opening a pull request

1. Push your branch to your fork and open a pull request against `main`.
2. Fill out the pull request template.
3. Link the issue your change fixes, for example `Closes #123`.

A maintainer will review your pull request. You might be asked to make changes before it's merged.

## Reporting bugs and requesting features

Use the issue templates:

- [Bug report](https://github.com/paypal/paypal-js/issues/new?template=1-bug-report.md)
- [Feature request](https://github.com/paypal/paypal-js/issues/new?template=2-feature-request.md)

Search [existing issues](https://github.com/paypal/paypal-js/issues) first to avoid duplicates.

## Security issues

**Don't open a public issue for a security vulnerability.** Report it through [PayPal's bug bounty program on HackerOne](https://hackerone.com/paypal) instead.

## Code of conduct

This project follows PayPal's [Code of Conduct](https://github.com/paypal/.github/blob/main/CODE_OF_CONDUCT.md).

## License

By contributing, you agree that your contributions will be licensed under the [Apache 2.0 license](../LICENSE).
