import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, it } from "node:test";

import { init } from "../bin/zl-lint.mjs";

const silent = () => {};
let dir;

const read = (file) => fs.readFileSync(path.join(dir, file), "utf8");
const writePkg = (pkg) =>
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify(pkg));

describe("zl-lint init", () => {
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "zl-lint-"));
  });

  it("writes the config files", () => {
    writePkg({ name: "app" });
    init(dir, { log: silent });

    assert.match(
      read("eslint.config.mjs"),
      /@alexandregme\/zl-quality-kit\/eslint/,
    );
    assert.match(
      read("prettier.config.mjs"),
      /@alexandregme\/zl-quality-kit\/prettier/,
    );
    assert.match(
      read("stylelint.config.mjs"),
      /@alexandregme\/zl-quality-kit\/stylelint/,
    );
    assert.match(read(".editorconfig"), /root = true/);
    assert.match(read(".prettierignore"), /pnpm-lock\.yaml/);
    assert.match(
      read(".github/workflows/zl-quality-kit.yml"),
      /uses: alexandregme\/zl-workflows\/\.github\/workflows\/zl-quality-kit\.yml@main/,
    );
  });

  it("rewrites the managed workflow file", () => {
    writePkg({ name: "app" });
    fs.mkdirSync(path.join(dir, ".github/workflows"), { recursive: true });
    fs.writeFileSync(
      path.join(dir, ".github/workflows/zl-quality-kit.yml"),
      "custom",
    );
    const lines = [];
    init(dir, { log: (line) => lines.push(line) });

    assert.match(
      read(".github/workflows/zl-quality-kit.yml"),
      /uses: alexandregme\/zl-workflows/,
    );
    assert.ok(
      lines.some((line) =>
        line.startsWith("update .github/workflows/zl-quality-kit.yml"),
      ),
    );
  });

  it("writes the zljs-update workflow only for apps with zljs", () => {
    writePkg({ name: "app", dependencies: { "@alexandregme/zljs": "^2.0.0" } });
    init(dir, { log: silent });

    assert.match(
      read(".github/workflows/zljs-update.yml"),
      /uses: alexandregme\/zl-workflows\/\.github\/workflows\/zljs-update\.yml@main/,
    );
    assert.match(
      read(".github/workflows/zljs-update.yml"),
      /cron: "0 12 \* \* 2"/,
    );
    assert.match(
      read(".github/workflows/zl-quality-kit.yml"),
      /cron: "0 12 \* \* 3"/,
    );
  });

  it("writes the zl-ai-toolkit workflow in every app, on Thursdays", () => {
    writePkg({ name: "app" });
    init(dir, { log: silent });

    assert.match(
      read(".github/workflows/zl-ai-toolkit.yml"),
      /uses: alexandregme\/zl-workflows\/\.github\/workflows\/zl-ai-toolkit\.yml@main/,
    );
    assert.match(
      read(".github/workflows/zl-ai-toolkit.yml"),
      /cron: "0 12 \* \* 4"/,
    );
  });

  it("writes the zl-hub-kit workflow in every app, on Mondays", () => {
    writePkg({ name: "app" });
    init(dir, { log: silent });

    assert.match(
      read(".github/workflows/zl-hub-kit.yml"),
      /uses: alexandregme\/zl-workflows\/\.github\/workflows\/zl-hub-kit\.yml@main/,
    );
    assert.match(
      read(".github/workflows/zl-hub-kit.yml"),
      /cron: "0 12 \* \* 1"/,
    );
    assert.match(
      read(".github/workflows/zl-hub-kit.yml"),
      /^ {2}pull-requests: write/m,
    );
  });

  it("skips the zljs-update workflow without zljs", () => {
    writePkg({ name: "app" });
    const lines = [];
    init(dir, { log: (line) => lines.push(line) });

    assert.ok(
      !fs.existsSync(path.join(dir, ".github/workflows/zljs-update.yml")),
    );
    assert.ok(
      lines.some((line) =>
        line.startsWith(
          "skip   .github/workflows/zljs-update.yml (no @alexandregme/zljs",
        ),
      ),
    );
  });

  it("writes the zl-pages workflow only for Next.js apps with zljs", () => {
    writePkg({
      name: "app",
      dependencies: { "@alexandregme/zljs": "^3.0.0", next: "^16.0.0" },
    });
    init(dir, { log: silent });

    assert.match(
      read(".github/workflows/zl-pages.yml"),
      /uses: alexandregme\/zl-workflows\/\.github\/workflows\/zl-pages\.yml@main/,
    );
    assert.match(
      read(".github/workflows/zl-pages.yml"),
      /cron: "0 12 \* \* 5"/,
    );
    assert.match(read(".github/workflows/zl-pages.yml"), /issues: write/);
  });

  it("grants id-token: write in every caller and passes no repo secret", () => {
    writePkg({
      name: "app",
      dependencies: { "@alexandregme/zljs": "^3.0.0", next: "^16.0.0" },
    });
    init(dir, { log: silent });

    for (const name of [
      "zl-quality-kit",
      "zljs-update",
      "zl-ai-toolkit",
      "zl-hub-kit",
      "zl-pages",
    ]) {
      const caller = read(`.github/workflows/${name}.yml`);
      assert.match(caller, /^ {2}id-token: write/m);
      assert.doesNotMatch(caller, /^\s*secrets:/m);
    }
  });

  it("skips the zl-pages workflow in a zljs app without Next.js", () => {
    writePkg({ name: "app", dependencies: { "@alexandregme/zljs": "^3.0.0" } });
    const lines = [];
    init(dir, { log: (line) => lines.push(line) });

    assert.ok(!fs.existsSync(path.join(dir, ".github/workflows/zl-pages.yml")));
    assert.ok(
      fs.existsSync(path.join(dir, ".github/workflows/zljs-update.yml")),
    );
    assert.ok(
      lines.some((line) =>
        line.startsWith(
          "skip   .github/workflows/zl-pages.yml (no @alexandregme/zljs with next",
        ),
      ),
    );
  });

  it("rewrites the zljs-update workflow in an app with zljs", () => {
    writePkg({
      name: "app",
      devDependencies: { "@alexandregme/zljs": "^2.0.0" },
    });
    fs.mkdirSync(path.join(dir, ".github/workflows"), { recursive: true });
    fs.writeFileSync(
      path.join(dir, ".github/workflows/zljs-update.yml"),
      "custom",
    );
    const lines = [];
    init(dir, { log: (line) => lines.push(line) });

    assert.match(
      read(".github/workflows/zljs-update.yml"),
      /uses: alexandregme\/zl-workflows/,
    );
    assert.ok(
      lines.some((line) =>
        line.startsWith("update .github/workflows/zljs-update.yml"),
      ),
    );
  });

  it("reports the managed workflow file as up to date", () => {
    writePkg({ name: "app" });
    init(dir, { log: silent });
    const lines = [];
    init(dir, { log: (line) => lines.push(line) });

    assert.ok(
      lines.some((line) =>
        line.startsWith("ok     .github/workflows/zl-quality-kit.yml"),
      ),
    );
  });

  it("adds lint scripts", () => {
    writePkg({ name: "app", scripts: { dev: "next dev" } });
    init(dir, { log: silent });

    const { scripts } = JSON.parse(read("package.json"));
    assert.equal(scripts.dev, "next dev");
    assert.match(scripts.lint, /^eslint \. && prettier --check \./);
    assert.match(scripts["lint:fix"], /^eslint \. --fix/);
  });

  it("keeps existing files and scripts", () => {
    writePkg({ name: "app", scripts: { lint: "my lint" } });
    fs.writeFileSync(path.join(dir, "eslint.config.mjs"), "custom");
    init(dir, { log: silent });

    assert.equal(read("eslint.config.mjs"), "custom");
    assert.equal(JSON.parse(read("package.json")).scripts.lint, "my lint");
  });

  it("overwrites existing files and scripts with force", () => {
    writePkg({ name: "app", scripts: { lint: "my lint" } });
    fs.writeFileSync(path.join(dir, "eslint.config.mjs"), "custom");
    init(dir, { force: true, log: silent });

    assert.match(read("eslint.config.mjs"), /zl-quality-kit/);
    assert.notEqual(JSON.parse(read("package.json")).scripts.lint, "my lint");
  });

  it("works without a package.json", () => {
    init(dir, { log: silent });

    assert.ok(fs.existsSync(path.join(dir, "eslint.config.mjs")));
    assert.ok(!fs.existsSync(path.join(dir, "package.json")));
  });

  it("warns about legacy config files", () => {
    writePkg({ name: "app" });
    fs.writeFileSync(path.join(dir, ".eslintrc.js"), "");
    const lines = [];
    init(dir, { log: (line) => lines.push(line) });

    assert.ok(
      lines.some((line) => line.includes("warning: remove .eslintrc.js")),
    );
  });
});
