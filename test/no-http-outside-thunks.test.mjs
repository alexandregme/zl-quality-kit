import assert from "node:assert/strict";
import path from "node:path";
import { after, describe, it } from "node:test";

import tsParser from "@typescript-eslint/parser";
import { RuleTester } from "eslint";
import globals from "globals";

import rule from "../configs/rules/no-http-outside-thunks.mjs";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;
RuleTester.afterAll = after;

const file = (relative) => path.join(process.cwd(), relative);

const component = file("src/features/vendas/components/tela/tela.tsx");
const hook = file("src/features/vendas/hooks/use-vendas.ts");
const service = file("src/core/services/vendas-service.ts");
const thunk = file("src/features/vendas/store/vendas.thunks.ts");

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tsParser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

/** Same as the base config gives .tsx files: fetch is a declared global. */
const browser = { globals: { ...globals.browser } };

const callError = (name = "fetch") => ({
  messageId: "global",
  data: { name },
});
const importError = (name) => ({ messageId: "package", data: { name } });

ruleTester.run("no-http-outside-thunks", rule, {
  valid: [
    {
      name: "fetch in a feature thunk",
      filename: thunk,
      code: 'export const buscar = () => fetch("/api/vendas");',
    },
    {
      name: "axios in a feature thunk",
      filename: thunk,
      code: 'import axios from "axios"; export const buscar = () => axios.get("/api");',
    },
    {
      name: "fetch in a Next.js route handler",
      filename: file("src/app/api/vendas/route.ts"),
      code: 'export async function GET() { return fetch("https://core"); }',
    },
    {
      name: "fetch in a server folder",
      filename: file("src/core/server/colecoes-do-core.ts"),
      code: 'export const ler = () => fetch("https://core");',
    },
    {
      name: "fetch in a test",
      filename: file("src/features/vendas/components/tela/tela.test.tsx"),
      code: 'await fetch("/api/vendas");',
    },
    {
      name: "a local variable named fetch",
      filename: component,
      code: "function f(fetch: () => void) { fetch(); }",
    },
    {
      name: "fetch only as a type",
      filename: service,
      code: "type Fetcher = typeof fetch;",
    },
    {
      name: "a dispatch in a component",
      filename: component,
      languageOptions: browser,
      code: "export const Tela = () => <button onClick={() => dispatch(buscar())} />;",
    },
    {
      name: "a non-HTTP property of window",
      filename: component,
      languageOptions: browser,
      code: "window.scrollTo(0, 0);",
    },
    {
      name: "a thunk test",
      filename: file("src/features/vendas/store/vendas.thunks.test.ts"),
      code: 'fetch("/api/vendas");',
    },
  ],

  invalid: [
    {
      name: "fetch in a component, declared as a browser global",
      filename: component,
      languageOptions: browser,
      code: 'export const Tela = () => { fetch("/api/vendas"); return null; };',
      errors: [callError()],
    },
    {
      name: "fetch in a hook, unresolved",
      filename: hook,
      code: 'export const useVendas = () => fetch("/api/vendas");',
      errors: [callError()],
    },
    {
      name: "fetch in a service outside a thunk",
      filename: service,
      code: 'export async function buscar() { return fetch("/api/vendas"); }',
      errors: [callError()],
    },
    {
      name: "window.fetch and globalThis.fetch",
      filename: component,
      languageOptions: browser,
      code: 'window.fetch("/a"); globalThis.fetch("/b");',
      errors: [callError(), callError()],
    },
    {
      name: "fetch passed as a value",
      filename: hook,
      code: "const cliente = fetch;",
      errors: [callError()],
    },
    {
      name: "XMLHttpRequest",
      filename: component,
      languageOptions: browser,
      code: "new XMLHttpRequest();",
      errors: [callError("XMLHttpRequest")],
    },
    {
      name: "axios import",
      filename: component,
      code: 'import axios from "axios";',
      errors: [importError("axios")],
    },
    {
      name: "axios subpath, require and dynamic import",
      filename: hook,
      code: 'import "axios/unsafe"; const ky = require("ky"); await import("ofetch");',
      errors: [
        importError("axios/unsafe"),
        importError("ky"),
        importError("ofetch"),
      ],
    },
    {
      name: "a thunks file outside the store folder",
      filename: file("src/features/vendas/vendas.thunks.ts"),
      code: 'fetch("/api/vendas");',
      errors: [callError()],
    },
    {
      name: "the store folder without the .thunks suffix",
      filename: file("src/features/vendas/store/vendas.slice.ts"),
      code: 'fetch("/api/vendas");',
      errors: [callError()],
    },
    {
      name: "the old thunks folder",
      filename: file("src/features/vendas/thunks/buscar-vendas.thunk.ts"),
      code: 'fetch("/api/vendas");',
      errors: [callError()],
    },
  ],
});

describe("default config", () => {
  it("turns the rule on as an error for every source file", async () => {
    const { ESLint } = await import("eslint");
    const { default: config } = await import("../configs/eslint.config.mjs");
    const eslint = new ESLint({
      overrideConfigFile: true,
      overrideConfig: config,
    });
    for (const name of ["tela.tsx", "use-vendas.ts", "script.mjs"]) {
      const computed = await eslint.calculateConfigForFile(file(`src/${name}`));
      assert.deepEqual(computed.rules["zl/no-http-outside-thunks"], [2]);
    }
  });
});
