// Injects shared partials into every page in src/*.html.
//   <!-- @head --> ... <!-- /@head -->      ← src/partials/head.html
//   <!-- @header --> ... <!-- /@header -->  ← src/partials/header.html
//   <!-- @footer --> ... <!-- /@footer -->  ← src/partials/footer.html
// The nav link pointing at the current page gets aria-current="page".
// Run: npm run layout   (also part of npm run build)
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const src = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const partial = (name) => readFileSync(join(src, "partials", `${name}.html`), "utf8").trim();
const parts = { head: partial("head"), header: partial("header"), footer: partial("footer") };

for (const file of readdirSync(src).filter((f) => f.endsWith(".html"))) {
  const path = join(src, file);
  let html = readFileSync(path, "utf8");
  for (const [name, body] of Object.entries(parts)) {
    let content = body;
    if (name === "header") {
      content = content.replace(
        new RegExp(`(<a href="${file.replace(".", "\\.")}" class="(?:nav-link|m-link)[^"]*")`, "g"),
        '$1 aria-current="page"'
      );
    }
    const re = new RegExp(`(<!-- @${name} -->)[\\s\\S]*?(<!-- /@${name} -->)`);
    if (!re.test(html)) { console.warn(`  ! ${file}: no @${name} marker`); continue; }
    html = html.replace(re, `$1\n${content}\n$2`);
  }
  writeFileSync(path, html);
  console.log(`  ✓ ${file}`);
}
