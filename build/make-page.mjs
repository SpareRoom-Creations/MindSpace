// Folds the Vite build into one self-contained page for the Claude artifact:
// dist/mindspace.html, with the CSS and JS inlined.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = "dist/public/assets";
const files = readdirSync(dir);
const css = readFileSync(join(dir, files.find((f) => f.endsWith(".css"))), "utf8");
const js = readFileSync(join(dir, files.find((f) => f.endsWith(".js"))), "utf8");

const page = `<title>MindSpace</title>
<meta name="description" content="Your personal kanban board for tasks, ideas, purchases, gifts, habits and reminders.">
<style>
:root { color-scheme: light; }
html, body { background: #f9fafb; color: #111827; }
${css.replace(/<\/style/gi, "<\\/style")}
</style>
<div id="root"></div>
<script type="module">
${js.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--")}
</script>
`;
writeFileSync("dist/mindspace.html", page);
console.log(`dist/mindspace.html  ${(page.length / 1024).toFixed(0)} KB`);
