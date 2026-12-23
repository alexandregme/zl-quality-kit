# zl-quality-kit

Shared **ESLint 9**, **Prettier 3** and **Stylelint 16** configs for React / Next.js projects (with Tailwind CSS), plus a `zl-lint init` command that wires them into a project.

Published on npm as [`@alexandregme/zl-quality-kit`](https://www.npmjs.com/package/@alexandregme/zl-quality-kit).

## Requirements

- Node.js 20.6+
- `eslint@9`, `prettier@3`, `stylelint@16` (peer dependencies)
- TypeScript projects: `typescript` below 6.1 (current `typescript-eslint` limit)

## Quick start

```bash
pnpm add -D @alexandregme/zl-quality-kit eslint@9 prettier@3 stylelint@16
pnpm exec zl-lint init
pnpm lint
```

`zl-lint init` writes these files to the current directory, **skipping any that already exist** (use `--force` to overwrite):

| File                                   | Content                                                                                                                                                |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `eslint.config.mjs`                    | `export { default } from "@alexandregme/zl-quality-kit/eslint"`                                                                                        |
| `prettier.config.mjs`                  | `export { default } from "@alexandregme/zl-quality-kit/prettier"`                                                                                      |
| `stylelint.config.mjs`                 | `export { default } from "@alexandregme/zl-quality-kit/stylelint"`                                                                                     |
| `.editorconfig`                        | UTF-8, LF, 2-space indent                                                                                                                              |
| `.prettierignore`                      | lockfiles                                                                                                                                              |
| `.github/workflows/zl-quality-kit.yml` | weekly GitHub Actions workflow that keeps the kit wired; owned by the kit and rewritten on every `init` (see below)                                    |
| `.github/workflows/zl-hub-kit.yml`     | weekly GitHub Actions workflow that updates `@alexandregme/zl-hub-kit`, the private library of the zl-hub apps; in every app; owned by the kit as well |
| `.github/workflows/zljs-update.yml`    | weekly GitHub Actions workflow that updates zljs; only in apps with `@alexandregme/zljs`; owned by the kit as well                                     |
| `.github/workflows/zl-ai-toolkit.yml`  | weekly GitHub Actions workflow that keeps `.claude/settings.json` ready for the zl plugin; in every app; owned by the kit as well                      |
| `.github/workflows/zl-pages.yml`       | weekly GitHub Actions workflow that follows the app's pages through labels; only in Next.js apps with `@alexandregme/zljs`; owned by the kit as well   |

It also adds two scripts to `package.json` when they don't exist yet:

```json
{
  "lint": "eslint . && prettier --check . && stylelint \"**/*.{css,scss}\" --allow-empty-input",
  "lint:fix": "eslint . --fix && prettier --write . && stylelint \"**/*.{css,scss}\" --fix --allow-empty-input"
}
```

If it finds legacy files (`.eslintrc*`, `.prettierrc*`, `.stylelintrc*`) it warns you to remove them: ESLint 9 ignores them, and Prettier/Stylelint would use them instead of the generated configs.

## Keeping the kit and zljs wired

The generated workflows call the reusable workflows in [`alexandregme/zl-workflows`](https://github.com/alexandregme/zl-workflows), on a schedule and on demand from the Actions tab. The first three each open a pull request with whatever changed, requesting a review from the repository owner. Nothing is pushed to the base branch.

| Workflow                               | When                                  | Does                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/zl-hub-kit.yml`     | Monday, 09:00 Brasília (12:00 UTC)    | updates `@alexandregme/zl-hub-kit` to its latest release, the newest `v<version>` tag of its private repo, applies `lint:fix`, runs `pnpm lint`, `pnpm test` and `pnpm build`, and opens a pull request. An app without the kit has nothing to update, and the run ends with no pull request. Written in every app.                                            |
| `.github/workflows/zljs-update.yml`    | Tuesday, 09:00 Brasília (12:00 UTC)   | updates `@alexandregme/zljs` to the latest version, applies `lint:fix`, runs `pnpm lint`, `pnpm test` and `pnpm build`. A failing check does **not** hold the PR: it opens anyway saying what broke, and the run ends red, so an update that breaks the app gets looked at. Only written in apps with zljs.                                                    |
| `.github/workflows/zl-quality-kit.yml` | Wednesday, 09:00 Brasília (12:00 UTC) | installs the kit if it is missing or updates it to the latest version, re-runs `zl-lint init` (which also refreshes the workflow files), applies `lint:fix`, checks `pnpm lint`, `pnpm test` and `pnpm build`. A failing check holds the PR. A repository with no `test` script skips the test with a notice.                                                  |
| `.github/workflows/zl-ai-toolkit.yml`  | Thursday, 09:00 Brasília (12:00 UTC)  | writes into `.claude/settings.json` what the `zl` plugin of [zl-ai-toolkit](https://github.com/alexandregme/zl-ai-toolkit) needs: its marketplace with auto-update, the plugin enabled and the permissions of its runner agents, keeping everything else in the file. Written in every app.                                                                    |
| `.github/workflows/zl-pages.yml`       | Friday, 09:00 Brasília (12:00 UTC)    | lists the pages of the app from its Next.js route files and syncs the repository's labels: one `page: <route>` per page and one `area: <name>` per thing the pages are validated for (`components`, `state-management`, `nextjs-config`, `zljs-improvement`). It opens no pull request and never touches other labels. Only written in Next.js apps with zljs. |

The week runs the hub kit on Monday, zljs on Tuesday, the kit on Wednesday, the toolkit settings on Thursday and the pages on Friday, so each release reaches an app in its own pull request.

The workflow files are **owned by the kit**: `init` rewrites them on every run, so a new kit version updates them through the next pull request. Don't edit them. Per-repository settings go in `package.json`, where the first two reusable workflows read them:

```json
{
  "zlQualityKit": {
    "prettierPaths": ["src/app/api/[...path]"],
    "reviewers": ["login1", "login2"],
    "build": false,
    "test": false
  }
}
```

All keys are optional: `prettierPaths` are extra folders passed to Prettier, `reviewers` defaults to the repository owner, `build: false` skips `pnpm build` and `test: false` skips `pnpm test`, in both. If a repository doesn't want a schedule, disable that workflow in the Actions tab: deleting the file doesn't last, because `init` writes it again.

No repository stores a secret. The workflows use `ZL_GH_TOKEN`, a fine-grained personal access token, and `ANTHROPIC_API_KEY`, a Claude Console API key, and fetch both from one Infisical project on every run, signing in with the run's GitHub OIDC token. That is why each caller grants `id-token: write`. A new repository only has to be added to the token's repository access.

The token needs these repository permissions, all **Read and write**: Contents, Pull requests and Workflows, plus Issues for `zl-pages`. The default `GITHUB_TOKEN` can't do it, because GitHub never lets it create or change files in `.github/workflows/`, which `init` rewrites. The commit and the pull request are made as you.

The first steps of each workflow fetch and check both secrets before the checkout, and stop the run in seconds, with the reason and how to fix it in the log, when the caller doesn't grant `id-token: write`, a secret is missing in Infisical, GitHub or Anthropic rejects it, or the token can't reach the repository. A fine-grained token exposes no write permissions through the API, so those are only enforced at the push. See the [`zl-workflows` README](https://github.com/alexandregme/zl-workflows#secrets).

## Using the configs directly

Each config is exported, so you can extend it instead of running `init`:

```js
// eslint.config.mjs
import zl from "@alexandregme/zl-quality-kit/eslint";

export default [...zl, { rules: { "no-console": "warn" } }];
```

```js
// prettier.config.mjs
import zl from "@alexandregme/zl-quality-kit/prettier";

export default { ...zl, semi: false };
```

```js
// stylelint.config.mjs
export { default } from "@alexandregme/zl-quality-kit/stylelint";
```

### HTTP calls only in thunks

The ESLint config includes the `zl/no-http-outside-thunks` rule, as an error. It allows an HTTP call only inside the feature's thunks, at `features/<feature>/store/<feature>.thunks.ts`, next to its slice (`<feature>.slice.ts`), so components and hooks stay clean and only dispatch the thunk.

While an app still has HTTP calls outside thunks, the rule stays a warning so lint keeps passing. `zl-lint init`, which the zl-quality-kit workflow runs, lowers it: when the app has such calls and its `eslint.config.mjs` is the kit's template, it writes the version below (a custom config gets the line to add). The `zl:features-check` skill of zl-ai-toolkit opens one `check: thunks` issue per file and, once the last one is fixed, removes the line, so the rule is an error again:

```js
// eslint.config.mjs
import zl from "@alexandregme/zl-quality-kit/eslint";

export default [
  ...zl,
  // zl:features-check: warning while the `check: thunks` issues are open
  { rules: { "zl/no-http-outside-thunks": "warn" } },
];
```

It reports `fetch`, `XMLHttpRequest` (also as `window.fetch` and `globalThis.fetch`) and imports of HTTP clients (`axios`, `ky`, `ofetch`, `got`, `superagent`, `node-fetch`, `cross-fetch`). A local variable named `fetch` and type positions such as `typeof fetch` are not reported.

Allowed outside thunks, matched against the path relative to where ESLint runs:

- Next.js route handlers in `app/api/`
- any `server/` folder, for code that runs only on the server
- tests (`*.test.*`, `*.spec.*`)

## What's included

**ESLint** (flat config):

- `@eslint/js` recommended
- TypeScript (`.ts`, `.tsx`): `@typescript-eslint` recommended, `no-explicit-any` as a warning
- React (`.jsx`, `.tsx`): `eslint-plugin-react`, `react-hooks` and `jsx-a11y` recommended rules; no React import needed
- Next.js: a subset of `@next/eslint-plugin-next` rules (`no-img-element`, `no-sync-scripts`, `no-css-tags`, `no-head-element`, font and GA rules)
- `eslint-config-prettier` last, so formatting is left to Prettier
- Ignores `node_modules`, `.next`, `dist`, `build`, `coverage`

**Prettier**:

- `@trivago/prettier-plugin-sort-imports`: React first, then Node built-ins, packages, `@/` aliases and relative imports, separated by blank lines
- `prettier-plugin-tailwindcss`: sorts Tailwind classes

**Stylelint**:

- `stylelint-config-standard` and `stylelint-config-tailwindcss`
- Tailwind CSS v3 and v4 at-rules allowed (`@tailwind`, `@apply`, `@layer`, `@theme`, `@source`, `@utility`, `@variant`, `@custom-variant`, `@plugin`, `@config`, `@reference`)
- `postcss-scss` for `.scss`, `postcss-html` for `.html`

Plugins are resolved from this package, so you don't need to install them yourself.

## Changes in 2.0

Version 1.x used a `postinstall` script to copy configs and overwrite `package.json` scripts. That script was removed: package managers like pnpm block dependency install scripts by default, and it overwrote existing scripts without asking. Run `zl-lint init` instead.

`eslint-plugin-tailwindcss` was dropped because it doesn't support Tailwind CSS v4; class ordering is handled by `prettier-plugin-tailwindcss`.

## Releases

Versioning is driven by the PR title (Conventional Commits, squash-merged): `feat:` → minor, `type!:` or `BREAKING CHANGE:` → major, anything else → patch. On merge to `main`, `.github/workflows/release.yml` bumps the version, tags it, creates the GitHub Release and publishes to npm with provenance (Trusted Publishing).

## License

[MIT](./LICENSE)
