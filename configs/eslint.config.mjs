import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import tsPlugin from "@typescript-eslint/eslint-plugin";
import tsParser from "@typescript-eslint/parser";
import prettier from "eslint-config-prettier";
import a11y from "eslint-plugin-jsx-a11y";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

import noHttpOutsideThunks from "./rules/no-http-outside-thunks.mjs";

/** The kit's own rules, under the `zl/` prefix. */
export const zlPlugin = {
  meta: { name: "zl" },
  rules: { "no-http-outside-thunks": noHttpOutsideThunks },
};

/** @type {import('eslint').Linter.Config[]} */
export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
    ],
  },

  // JS base
  js.configs.recommended,

  // Node scripts and config files
  {
    files: ["**/*.{js,mjs,cjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.node },
    },
  },

  // Arquivos TS/TSX
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        sourceType: "module",
        ecmaVersion: "latest",
      },
    },
    plugins: { "@typescript-eslint": tsPlugin },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      "@typescript-eslint/no-explicit-any": "warn",
      // TypeScript already checks identifiers; no-undef only flags DOM and
      // Node globals here (window, HTMLElement, process)
      "no-undef": "off",
    },
  },

  // React + Hooks + A11y
  {
    files: ["**/*.{jsx,tsx}"],
    plugins: { react, "react-hooks": reactHooks, "jsx-a11y": a11y },
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, React: "readonly" },
    },
    settings: { react: { version: "detect" } },
    rules: {
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      ...a11y.configs.recommended.rules,
      // React 17+ / Next: não precisa importar React
      "react/react-in-jsx-scope": "off",
      "react/jsx-uses-react": "off",
    },
  },

  // Regras Next (equivalentes ao core‑web‑vitals mais usadas)
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    plugins: { "@next/next": nextPlugin },
    rules: {
      "@next/next/no-img-element": "warn",
      "@next/next/no-sync-scripts": "error",
      "@next/next/no-css-tags": "error",
      "@next/next/no-head-element": "error",
      "@next/next/google-font-display": "warn",
      "@next/next/google-font-preconnect": "warn",
      "@next/next/next-script-for-ga": "warn",
      // Observação: '@next/next/no-html-link-for-pages' é obsoleta no App Router.
    },
  },

  // HTTP calls only inside feature thunks at
  // features/<feature>/store/<feature>.thunks.ts, next to the slice; components and hooks only
  // dispatch them. Server code (app/api/, server/) and tests are allowed.
  {
    files: ["**/*.{js,jsx,ts,tsx,mjs,cjs}"],
    plugins: { zl: zlPlugin },
    rules: { "zl/no-http-outside-thunks": "error" },
  },

  // Desliga conflitos com Prettier
  prettier,
];
