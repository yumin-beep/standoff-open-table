// Minimal static server for local checks. Binds to loopback only and sends
// Access-Control-Allow-Origin: * so another local origin can load the public agent files.
// Usage: node serve.mjs <folder> <host> <port>
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

const [folder = ".", host = "127.0.0.1", port = "8080"] = process.argv.slice(2);
const root = resolve(folder);
const TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2"};

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = normalize(join(root, path));
  if (!file.startsWith(root)) {
    res.writeHead(403).end();
    return;
  }
  if (path.endsWith("/")) {
    file = join(file, "index.html");
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, {"Content-Type": TYPES[extname(file)] || "application/octet-stream", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store"});
    res.end(body);
  } catch {
    res.writeHead(404, {"Access-Control-Allow-Origin": "*"}).end("not found");
  }
}).listen(Number(port), host, () => console.log(`http://${host}:${port}/ -> ${root}`));
