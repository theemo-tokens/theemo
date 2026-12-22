# @theemo-playground/ember

Ember playground app for `@theemo/ember` and `@theemo/vite`. Built with Vite and
Embroider (no ember-cli), resolved through `ember-strict-application-resolver`.

## Prerequisites

- [Node.js](https://nodejs.org/) (>= 20.19)
- [pnpm](https://pnpm.io/)
- [Google Chrome](https://google.com/chrome/)

## Installation

- `git clone <repository-url>` this repository
- `pnpm install` at the repo root

## Running / Development

- `pnpm start` (from this directory)
- Visit your app at [http://localhost:5173](http://localhost:5173).

The app registers its modules explicitly in `app/app.ts`. Add templates under
`app/templates/` (picked up by `import.meta.glob`) and services to the `modules`
map when new addons need them.

### Building

- `pnpm build`

### Linting

- `pnpm lint`
- `pnpm lint:fix`
