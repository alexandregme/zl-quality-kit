#!/usr/bin/env node
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const templatesDir = fileURLToPath(new URL("../templates/", import.meta.url));

const FILES = [
  { template: "eslint.config.mjs", target: "eslint.config.mjs" },
  { template: "prettier.config.mjs", target: "prettier.config.mjs" },
  { template: "stylelint.config.mjs", target: "stylelint.config.mjs" },
  { template: "editorconfig", target: ".editorconfig" },
  { template: "prettierignore", target: ".prettierignore" },
  // Managed: owned by the kit and rewritten on every init, so a new kit
  // version updates them. Per-repo settings live in package.json, not here.
  {
    template: "zl-quality-kit.yml",
    target: ".github/workflows/zl-quality-kit.yml",
    managed: true,
  },
  // Every app: it keeps .claude/settings.json ready for the zl plugin.
  {
    template: "zl-ai-toolkit.yml",
    target: ".github/workflows/zl-ai-toolkit.yml",
    managed: true,
  },
  // Every app: it updates the private kit of the zl-hub apps, and ends with
  // nothing to do in an app that does not have it yet.
  {
    template: "zl-hub-kit.yml",
    target: ".github/workflows/zl-hub-kit.yml",
    managed: true,
  },
  // Only for apps that consume zljs: there is nothing to update elsewhere.
  {
    template: "zljs-update.yml",
    target: ".github/workflows/zljs-update.yml",
    managed: true,
    when: (pkg) => hasDependency(pkg, "@alexandregme/zljs"),
    skipReason: "no @alexandregme/zljs in package.json",
  },
  // Only for Next.js apps with zljs: the pages come from the route files.
  {
    template: "zl-pages.yml",
    target: ".github/workflows/zl-pages.yml",
    managed: true,
    when: (pkg) =>
      hasDependency(pkg, "@alexandregme/zljs") && hasDependency(pkg, "next"),
    skipReason: "no @alexandregme/zljs with next in package.json",
  },
];

const hasDependency = (pkg, name) =>
  Boolean(pkg?.dependencies?.[name] || pkg?.devDependencies?.[name]);

const readPackage = (cwd) => {
  const pkgPath = path.join(cwd, "package.json");
  return fs.existsSync(pkgPath)
    ? JSON.parse(fs.readFileSync(pkgPath, "utf8"))
    : null;
};

const STYLE_GLOB = '"**/*.{css,scss}"';
const SCRIPTS = {
  lint: `eslint . && prettier --check . && stylelint ${STYLE_GLOB} --allow-empty-input`,
  "lint:fix": `eslint . --fix && prettier --write . && stylelint ${STYLE_GLOB} --fix --allow-empty-input`,
};

// Legacy files that ESLint 9 ignores or that take precedence over the generated configs
const LEGACY = [
  ".eslintrc",
  ".eslintrc.js",
  ".eslintrc.cjs",
  ".eslintrc.json",
  ".prettierrc",
  ".prettierrc.js",
  ".prettierrc.json",
  ".stylelintrc",
  ".stylelintrc.js",
  ".stylelintrc.json",
];

const USAGE = `Usage: zl-lint init [--force]

Writes eslint.config.mjs, prettier.config.mjs, stylelint.config.mjs,
.editorconfig and .prettierignore to the current directory, and adds
"lint" / "lint:fix" scripts to package.json. Existing files and scripts
are kept unless --force is given.

Also writes .github/workflows/zl-quality-kit.yml,
.github/workflows/zl-ai-toolkit.yml and .github/workflows/zl-hub-kit.yml, in
an app with @alexandregme/zljs, .github/workflows/zljs-update.yml and, when
that app uses Next.js, .github/workflows/zl-pages.yml. All are owned by the kit and
rewritten on every init. Configure them in package.json ("zlQualityKit").

The ESLint config has zl/no-http-outside-thunks as an error. When the app
still has HTTP calls outside thunks, init lowers it to a warning in
eslint.config.mjs, and zl:features-check of zl-ai-toolkit removes that line
once they are fixed.`;

export function init(cwd, { force = false, log = console.log } = {}) {
  const pkgBefore = readPackage(cwd);
  for (const { template, target, managed = false, when, skipReason } of FILES) {
    if (when && !when(pkgBefore)) {
      log(`skip   ${target} (${skipReason})`);
      continue;
    }
    const targetPath = path.join(cwd, target);
    const exists = fs.existsSync(targetPath);
    if (exists && !force && !managed) {
      log(`skip   ${target} (already exists, use --force to overwrite)`);
      continue;
    }
    const content = fs.readFileSync(path.join(templatesDir, template));
    if (exists && content.equals(fs.readFileSync(targetPath))) {
      log(`ok     ${target} (up to date)`);
      continue;
    }
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, content);
    log(`${exists ? "update" : "write "} ${target}`);
  }

  const pkgPath = path.join(cwd, "package.json");
  if (!fs.existsSync(pkgPath)) {
    log("skip   package.json scripts (no package.json found)");
  } else {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    pkg.scripts ??= {};
    for (const [name, command] of Object.entries(SCRIPTS)) {
      if (pkg.scripts[name] && !force) {
        log(`skip   script "${name}" (already exists)`);
        continue;
      }
      pkg.scripts[name] = command;
      log(`script ${name}`);
    }
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
  }

  const legacy = LEGACY.filter((file) => fs.existsSync(path.join(cwd, file)));
  if (legacy.length > 0) {
    log(
      `\nwarning: remove ${legacy.join(", ")} — they are ignored by ESLint 9 or override the generated configs.`,
    );
  }

  log(
    "\nNext: install the tools as dev dependencies (TypeScript projects need typescript < 6.1):\n  pnpm add -D eslint@9 prettier@3 stylelint@16",
  );
}

const THUNKS_RULE = "zl/no-http-outside-thunks";
const ESLINT_TEMPLATE = fs.readFileSync(
  path.join(templatesDir, "eslint.config.mjs"),
  "utf8",
);
const ESLINT_THUNKS_WARN = `import zl from "@alexandregme/zl-quality-kit/eslint";

export default [
  ...zl,
  // zl:features-check: warning while the \`check: thunks\` issues are open
  { rules: { "${THUNKS_RULE}": "warn" } },
];
`;

/** The app's own ESLint, or the kit's when the app has none installed. */
async function loadESLint(cwd) {
  try {
    const require = createRequire(path.join(cwd, "package.json"));
    return await import(pathToFileURL(require.resolve("eslint")).href);
  } catch {
    return import("eslint");
  }
}

/**
 * The kit's ESLint config has ${THUNKS_RULE} as an error. When the app
 * still has HTTP calls outside thunks, lowers the rule to a warning in
 * eslint.config.mjs so lint keeps passing; zl:features-check opens the issues
 * and removes the line once the last one is fixed. Only rewrites the kit's own
 * template; a custom config gets the line to add.
 */
export async function lowerThunksRule(cwd, { log = console.log } = {}) {
  const configPath = path.join(cwd, "eslint.config.mjs");
  if (!fs.existsSync(configPath)) return;
  const config = fs.readFileSync(configPath, "utf8");
  if (config.includes(THUNKS_RULE)) {
    log(`ok     ${THUNKS_RULE} (set in eslint.config.mjs)`);
    return;
  }
  let files;
  try {
    const { ESLint } = await loadESLint(cwd);
    const eslint = new ESLint({
      cwd,
      ruleFilter: ({ ruleId }) => ruleId === THUNKS_RULE,
    });
    const results = await eslint.lintFiles(["."]);
    files = results.filter((result) =>
      result.messages.some((message) => message.ruleId === THUNKS_RULE),
    ).length;
  } catch (error) {
    log(`skip   ${THUNKS_RULE} (could not run ESLint: ${error.message})`);
    return;
  }
  if (files === 0) {
    log(`ok     ${THUNKS_RULE} (error, no HTTP call outside thunks)`);
    return;
  }
  if (config.trim() === ESLINT_TEMPLATE.trim()) {
    fs.writeFileSync(configPath, ESLINT_THUNKS_WARN);
    log(
      `warn   ${THUNKS_RULE} (${files} files with HTTP calls outside thunks: lowered to a warning in eslint.config.mjs, run zl:features-check)`,
    );
    return;
  }
  log(
    `\nwarning: ${files} files have HTTP calls outside thunks and eslint.config.mjs is custom. Add this entry to its array until zl:features-check fixes them:\n  { rules: { "${THUNKS_RULE}": "warn" } },`,
  );
}

const isMain =
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const [command, ...args] = process.argv.slice(2);
  if (command !== "init") {
    console.log(USAGE);
    process.exit(command ? 1 : 0);
  }
  init(process.cwd(), { force: args.includes("--force") });
  await lowerThunksRule(process.cwd());
}
