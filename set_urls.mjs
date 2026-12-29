// Points both sites at each other. Run it, then build both networks (see README.md).
//   node set_urls.mjs https://you.github.io/standoff-open-table/ https://your-mika-site.example/
//   node set_urls.mjs http://127.0.0.1:8080/ http://localhost:8083/      (local check)
import { readFile, writeFile } from "node:fs/promises";

const [table, guest] = process.argv.slice(2).map((url) => new URL(url).href);
if (!guest || !table.endsWith("/") || !guest.endsWith("/")) {
  console.error("Give the table's folder URL and Mika's folder URL. Both end in /.");
  process.exit(2);
}

const at = (path) => new URL(path, import.meta.url);
const oldGuest = (await readFile(at("table/js/config.js"), "utf8")).match(/GUEST_SITE = "([^"]+)"/)[1];
const oldTable = (await readFile(at("guest/js/page.js"), "utf8")).match(/TABLE_SITE = "([^"]+)"/)[1];

async function swap(path, from, to) {
  const text = await readFile(at(path), "utf8");
  if (!text.includes(from)) {
    throw new Error(`${path} does not contain ${from}`);
  }
  await writeFile(at(path), text.replaceAll(from, to));
}

await swap("table/js/config.js", oldGuest, guest);
await swap("table/open_table.hocon", `${oldGuest}mika_sato`, `${guest}mika_sato`);
await swap("table/agent-manifest.json", `"${new URL(oldGuest).origin}"`, `"${new URL(guest).origin}"`);
await swap("guest/js/page.js", oldTable, table);
console.log(`Table: ${table}\nMika:  ${guest}\nNow build both networks.`);
