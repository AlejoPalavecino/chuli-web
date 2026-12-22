// Comprueba que cada archivo de la release incluida exista en GitHub, que pese
// lo que decimos y que su SHA-256 coincida con SHA256SUMS.txt.
import { readFile } from "node:fs/promises";
const r = JSON.parse(await readFile(new URL("../src/release-respaldo.json", import.meta.url), "utf8"));
const sumas = await (await fetch(r.archivos.find((a) => a.nombre === "SHA256SUMS.txt").url)).text();
const res = await Promise.all(r.archivos.map(async (a) => {
  const h = await fetch(a.url, { method: "HEAD" });
  const problemas = [];
  if (!h.ok) problemas.push(`HTTP ${h.status}`);
  if (Number(h.headers.get("content-length")) !== a.bytes) problemas.push("tamaño distinto");
  if (a.nombre !== "SHA256SUMS.txt" && !sumas.split("\n").some((l) => l.includes(a.sha256) && l.includes(a.nombre))) problemas.push("SHA-256 distinto");
  console.log(problemas.length ? "FALLA" : "ok   ", a.nombre, problemas.join(", "));
  return problemas.length;
}));
process.exit(res.some(Boolean) ? 1 : 0);
