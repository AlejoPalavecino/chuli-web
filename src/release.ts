// Datos de la última release. La copia incluida hace que la página sirva
// aunque la API de GitHub no responda o limite las consultas.
import respaldo from "./release-respaldo.json";

export interface Archivo { nombre: string; bytes: number; sha256: string; url: string }
export interface Release { version: string; fecha: string; url: string; archivos: Archivo[] }
export type Sistema = "windows" | "linux" | "darwin";

const REPO = "AlejoPalavecino/codex-engineering-harness";
const CLAVE = "chuli.release";
const VIGENCIA = 10 * 60 * 1000;
export const releaseIncluida: Release = respaldo;

const base = `https://github.com/${REPO}/releases/`;

function normalizar(j: any): Release {
  const archivos: Archivo[] = j.assets.map((a: any) => ({
    nombre: a.name, bytes: a.size, url: a.browser_download_url, sha256: String(a.digest ?? "").replace("sha256:", ""),
  })).filter((a: Archivo) => a.url.startsWith(base));
  const r = { version: j.tag_name, fecha: j.published_at, url: j.html_url, archivos };
  for (const s of ["windows", "linux", "darwin"] as const) if (!archivoDe(r, "chuli-app", s)) throw new Error("release incompleta");
  return r;
}

export async function consultarRelease(): Promise<Release> {
  try {
    const g = JSON.parse(sessionStorage.getItem(CLAVE) ?? "null");
    if (g && Date.now() - g.cuando < VIGENCIA) return g.release;
  } catch { /* sin almacenamiento */ }
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { signal: AbortSignal.timeout(6000), headers: { Accept: "application/vnd.github+json" } });
  if (!r.ok) throw new Error(`GitHub respondió ${r.status}`);
  const release = normalizar(await r.json());
  try { sessionStorage.setItem(CLAVE, JSON.stringify({ cuando: Date.now(), release })); } catch { /* sin almacenamiento */ }
  return release;
}

export const archivoDe = (r: Release, producto: "chuli-app" | "chuli", s: Sistema) =>
  r.archivos.find((a) => a.nombre.startsWith(`${producto}_v`) && a.nombre.includes(`_${s}_`));

export const megas = (b: number) => `${(b / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB`;

export function detectar(): Sistema | null {
  const n = navigator as Navigator & { userAgentData?: { platform: string; mobile: boolean } };
  const ua = navigator.userAgent, p = n.userAgentData?.platform ?? navigator.platform;
  if (n.userAgentData?.mobile || /Android|iPhone|iPad|Mobile/i.test(ua) || (/Mac/.test(p) && navigator.maxTouchPoints > 1)) return null;
  if (/Win/i.test(p)) return "windows";
  if (/Mac/i.test(p)) return "darwin";
  if (/Linux/i.test(p)) return "linux";
  return null;
}
