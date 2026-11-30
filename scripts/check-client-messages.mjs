// CI check: every namespace a "use client" component reads with useTranslations must be listed in
// src/i18n/client-messages.ts, or the browser would miss those texts. Run: npm run check:messages
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const listed = [
  ...readFileSync("src/i18n/client-messages.ts", "utf8")
    .split("CLIENT_NAMESPACES = [")[1]
    .split("]")[0]
    .matchAll(/"([\w.]+)"/g),
].map((m) => m[1]);

const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? files(join(dir, e.name))
      : /\.tsx?$/.test(e.name)
        ? [join(dir, e.name)]
        : [],
  );

const problems = [];
for (const file of files("src")) {
  const code = readFileSync(file, "utf8");
  if (!code.trimStart().startsWith('"use client"')) continue;
  if (/useTranslations\(\s*\)/.test(code))
    problems.push(`${file}: useTranslations() without a namespace`);
  for (const [, name] of code.matchAll(
    /useTranslations\(\s*"([\w.]+)"\s*\)/g,
  )) {
    const covered = listed.some((l) => name === l || name.startsWith(`${l}.`));
    if (!covered)
      problems.push(`${file}: "${name}" is not in CLIENT_NAMESPACES`);
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`client messages ok (${listed.length} namespaces)`);
