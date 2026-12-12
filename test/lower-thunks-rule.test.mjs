import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { lowerThunksRule } from "../bin/zl-lint.mjs";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE = fs.readFileSync(
  path.join(testDir, "../templates/eslint.config.mjs"),
  "utf8",
);
const dirs = [];
let dir;
let lines;

const write = (file, content) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), content);
};
const read = (file) => fs.readFileSync(path.join(dir, file), "utf8");
const log = (line) => lines.push(line);

describe("lowerThunksRule", () => {
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "zl-thunks-"));
    dirs.push(dir);
    lines = [];
    write("package.json", JSON.stringify({ name: "app", type: "module" }));
    // The app's `@alexandregme/zl-quality-kit/eslint` is this checkout.
    fs.mkdirSync(path.join(dir, "node_modules/@alexandregme"), {
      recursive: true,
    });
    fs.symlinkSync(
      path.join(testDir, ".."),
      path.join(dir, "node_modules/@alexandregme/zl-quality-kit"),
    );
  });
  after(() => {
    for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
  });

  it("lowers the rule to a warning when the app has HTTP calls outside thunks", async () => {
    write("eslint.config.mjs", TEMPLATE);
    write(
      "src/core/services/vendas.ts",
      'export const v = () => fetch("/api");\n',
    );
    await lowerThunksRule(dir, { log });

    assert.match(
      read("eslint.config.mjs"),
      /"zl\/no-http-outside-thunks": "warn"/,
    );
    assert.match(
      lines.join("\n"),
      /warn {3}zl\/no-http-outside-thunks \(1 files/,
    );
  });

  it("keeps the error when every HTTP call is in a thunk", async () => {
    write("eslint.config.mjs", TEMPLATE);
    write(
      "src/features/vendas/thunks/buscar.thunk.ts",
      'export const b = () => fetch("/api");\n',
    );
    await lowerThunksRule(dir, { log });

    assert.equal(read("eslint.config.mjs"), TEMPLATE);
    assert.match(lines.join("\n"), /ok {5}zl\/no-http-outside-thunks \(error/);
  });

  it("leaves a config that already sets the rule alone", async () => {
    const config = TEMPLATE.replace(
      "export { default }",
      '// "zl/no-http-outside-thunks": "warn"\nexport { default }',
    );
    write("eslint.config.mjs", config);
    write("src/a.ts", 'fetch("/api");\n');
    await lowerThunksRule(dir, { log });

    assert.equal(read("eslint.config.mjs"), config);
  });

  it("only tells a custom config what to add", async () => {
    const config =
      'import zl from "@alexandregme/zl-quality-kit/eslint";\n\nexport default [...zl, { ignores: ["legacy/**"] }];\n';
    write("eslint.config.mjs", config);
    write("src/a.ts", 'fetch("/api");\n');
    await lowerThunksRule(dir, { log });

    assert.equal(read("eslint.config.mjs"), config);
    assert.match(lines.join("\n"), /eslint\.config\.mjs is custom/);
  });
});
