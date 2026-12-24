import { readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const ignored = new Set(["node_modules", ".git", "coverage"]);

async function collectJavaScript(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (ignored.has(entry.name)) continue;

    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...await collectJavaScript(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      files.push(fullPath);
    }
  }

  return files;
}

const files = await collectJavaScript(process.cwd());

if (files.length === 0) {
  console.error("No JavaScript files found.");
  process.exit(1);
}

let failed = false;

for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], {
    encoding: "utf8",
  });

  if (result.status !== 0) {
    failed = true;
    console.error(`FAILED: ${file}`);
    if (result.stderr) console.error(result.stderr);
  }
}

if (failed) {
  console.error("Source syntax check failed.");
  process.exit(1);
}

console.log(`Syntax check passed for ${files.length} JavaScript files.`);