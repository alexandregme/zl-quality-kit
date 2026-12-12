import path from "node:path";

/** Globals that make an HTTP call. */
const HTTP_GLOBALS = new Set(["fetch", "XMLHttpRequest"]);

/** Objects that expose those globals as properties (`window.fetch`). */
const GLOBAL_OBJECTS = new Set(["window", "globalThis", "self"]);

/** HTTP client packages, matched by name or subpath (`axios/unsafe`). */
const HTTP_PACKAGES = [
  "axios",
  "ky",
  "ofetch",
  "got",
  "superagent",
  "node-fetch",
  "cross-fetch",
];

/**
 * Files where an HTTP call is allowed, matched against the path relative to
 * the ESLint working directory:
 * - feature thunks: `features/<feature>/store/<feature>.thunks.ts`, next to
 *   the feature's slice
 * - server code: Next.js route handlers in `app/api/`, and any `server/` folder
 * - tests, which stub the calls
 */
const ALLOWED_FILES = [
  /(^|\/)features\/[^/]+\/store\/[^/]+\.thunks\.[cm]?[jt]sx?$/,
  /(^|\/)app\/api\//,
  /(^|\/)server\//,
  /\.(test|spec)\.[cm]?[jt]sx?$/,
];

const isHttpPackage = (source) =>
  typeof source === "string" &&
  HTTP_PACKAGES.some((pkg) => source === pkg || source.startsWith(`${pkg}/`));

const WATCHED_NAMES = new Set([...HTTP_GLOBALS, ...GLOBAL_OBJECTS]);

/**
 * Value references to the watched names that resolve to the global, so a
 * local `fetch` variable or parameter is left alone. Globals declared in the
 * config (`globals.browser`) become variables without a definition; the rest
 * stay unresolved in `through`. Type positions (`typeof fetch`) are skipped.
 */
function globalReferences(globalScope) {
  const declared = [...WATCHED_NAMES].flatMap((name) => {
    const variable = globalScope.set.get(name);
    return variable && variable.defs.length === 0 ? variable.references : [];
  });
  const unresolved = globalScope.through.filter((reference) =>
    WATCHED_NAMES.has(reference.identifier.name),
  );

  return [...declared, ...unresolved].filter(
    (reference) =>
      reference.isValueReference !== false &&
      reference.identifier.parent?.type !== "TSTypeQuery",
  );
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow HTTP calls only inside feature thunks (features/<feature>/store/<feature>.thunks.ts), so components stay clean",
    },
    schema: [],
    messages: {
      global:
        "Move this `{{name}}` call into the thunks at features/<feature>/store/<feature>.thunks.ts; components and hooks only dispatch it.",
      package:
        "Import `{{name}}` only in the thunks at features/<feature>/store/<feature>.thunks.ts; components and hooks only dispatch it.",
    },
  },

  create(context) {
    const relative = path
      .relative(context.cwd, context.filename)
      .split(path.sep)
      .join("/");

    if (ALLOWED_FILES.some((pattern) => pattern.test(relative))) {
      return {};
    }

    const reportPackage = (node, source) => {
      if (isHttpPackage(source)) {
        context.report({ node, messageId: "package", data: { name: source } });
      }
    };

    return {
      ImportDeclaration(node) {
        reportPackage(node.source, node.source.value);
      },

      ImportExpression(node) {
        if (node.source.type === "Literal") {
          reportPackage(node.source, node.source.value);
        }
      },

      CallExpression(node) {
        const [first] = node.arguments;

        if (
          node.callee.type === "Identifier" &&
          node.callee.name === "require" &&
          first?.type === "Literal"
        ) {
          reportPackage(first, first.value);
        }
      },

      "Program:exit"(program) {
        for (const reference of globalReferences(
          context.sourceCode.getScope(program),
        )) {
          const { identifier } = reference;
          const { parent } = identifier;

          if (HTTP_GLOBALS.has(identifier.name)) {
            context.report({
              node: identifier,
              messageId: "global",
              data: { name: identifier.name },
            });
            continue;
          }

          const property =
            GLOBAL_OBJECTS.has(identifier.name) &&
            parent.type === "MemberExpression" &&
            parent.object === identifier &&
            !parent.computed &&
            parent.property.type === "Identifier"
              ? parent.property.name
              : null;

          if (property && HTTP_GLOBALS.has(property)) {
            context.report({
              node: parent,
              messageId: "global",
              data: { name: property },
            });
          }
        }
      },
    };
  },
};
