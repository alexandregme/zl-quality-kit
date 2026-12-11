import noHttpOutsideThunks from "./rules/no-http-outside-thunks.mjs";

/**
 * Opt-in: HTTP calls (fetch, XMLHttpRequest, axios and other clients) only
 * inside feature thunks at features/<feature>/thunks/<name>.thunk.ts.
 * Components and hooks only dispatch the thunk. Server code (app/api/,
 * server/) and tests are allowed. Spread it after the base config.
 */
export const zlPlugin = {
  meta: { name: "zl" },
  rules: { "no-http-outside-thunks": noHttpOutsideThunks },
};

/** @type {import('eslint').Linter.Config[]} */
export default [
  {
    files: ["**/*.{js,jsx,ts,tsx,mjs,cjs}"],
    plugins: { zl: zlPlugin },
    rules: { "zl/no-http-outside-thunks": "error" },
  },
];
