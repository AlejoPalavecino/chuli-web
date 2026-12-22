import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/jersey-10/latin-400.css";
import "./estilos.css";
import type { Escena, Pieza } from "./escena";
import { archivoDe, consultarRelease, detectar, megas, releaseIncluida, type Release, type Sistema } from "./release";
import { iniciarImpresora } from "./impresora";

const $ = <T extends HTMLElement = HTMLElement>(s: string, d: ParentNode = document) => d.querySelector<T>(s)!;
const $$ = <T extends HTMLElement = HTMLElement>(s: string, d: ParentNode = document) => [...d.querySelectorAll<T>(s)];
const mqReducido = matchMedia("(prefers-reduced-motion: reduce)");
const reducido = () => mqReducido.matches;
document.documentElement.classList.add("con-js");

let escena: Escena | null = null;

// ── Vistas de la app ────────────────────────────────────────────────────
const pestanas = $$<HTMLButtonElement>("#vistas [role=tab]");
const vistas = pestanas.map((b) => ({ nombre: b.dataset.nombre!, captura: `./capturas/${b.dataset.captura}.webp`, alt: b.dataset.alt! }));
const plana = $<HTMLImageElement>("#captura-plana"), estadoVista = $("#estado-vista");
let actual = 1;
function elegirVista(i: number, foco = false) {
  actual = i;
  pestanas.forEach((b, k) => { b.setAttribute("aria-selected", String(k === i)); b.tabIndex = k === i ? 0 : -1; });
  if (foco) pestanas[i].focus();
  $("#panel-vista").setAttribute("aria-labelledby", pestanas[i].id);
  $("#descripcion-vista").textContent = vistas[i].alt;
  if (escena) void escena.mostrarVista(i);
  else { plana.src = vistas[i].captura; plana.alt = vistas[i].alt; }
}
pestanas.forEach((b, i) => {
  b.addEventListener("click", () => elegirVista(i));
  b.addEventListener("keydown", (e) => {
    const n = pestanas.length;
    const k = { ArrowDown: (i + 1) % n, ArrowRight: (i + 1) % n, ArrowUp: (i - 1 + n) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    elegirVista(k, true);
  });
});

// ── Captura ampliada ────────────────────────────────────────────────────
const dialogo = $<HTMLDialogElement>("#ampliada"), grande = $<HTMLImageElement>("#ampliada img"), estadoGrande = $("#ampliada-estado");
$("#ampliar").addEventListener("click", () => {
  const v = vistas[actual];
  $("#ampliada-titulo").textContent = v.nombre;
  grande.hidden = true;
  estadoGrande.hidden = false;
  estadoGrande.className = "espera";
  estadoGrande.textContent = "Cargando la captura";
  grande.onload = () => { grande.hidden = false; estadoGrande.hidden = true; };
  grande.onerror = () => { estadoGrande.className = ""; estadoGrande.textContent = "No se pudo cargar la captura. Revisá la conexión, cerrá y volvé a abrirla."; };
  grande.alt = v.alt;
  grande.src = v.captura;
  dialogo.showModal();
});
dialogo.addEventListener("click", (e) => { if (e.target === dialogo) dialogo.close(); });

// ── Descarga ────────────────────────────────────────────────────────────
const SISTEMAS: Record<Sistema, { nombre: string; disco: string; necesita: string; abrir: string }> = {
  windows: { nombre: "Windows", disco: "Windows", necesita: "Windows x64 con WebView2, que ya viene en Windows 11.", abrir: "Descomprimí el ZIP en una carpeta tuya y abrí chuli-app.exe." },
  linux: { nombre: "Linux", disco: "Linux", necesita: "Linux x64 con GTK 4, WebKitGTK 6 y glibc 2.38 o posterior, como Ubuntu 24.04.", abrir: "Descomprimí el archivo y ejecutá ./chuli-app." },
  darwin: { nombre: "macOS", disco: "macOS", necesita: "Una Mac con Apple Silicon. No hay versión para Mac con Intel.", abrir: "Descomprimí el archivo y abrí chuli-app. Si macOS lo bloquea, permitilo en Privacidad y seguridad." },
};
let release: Release = releaseIncluida;
const detectado = detectar();
let sistema: Sistema = detectado ?? "windows";
const botones = $$<HTMLAnchorElement>("[data-descargar]"), estadoDescarga = $("#estado-descarga"), estadoRelease = $("#estado-release");

function pintarDescarga(girar = false) {
  const a = archivoDe(release, "chuli-app", sistema)!, s = SISTEMAS[sistema];
  for (const b of botones) {
    const enInicio = b.dataset.descargar === "inicio";
    if (enInicio && !detectado) { b.href = "#descarga"; $("span", b).textContent = "Ver las descargas"; continue; }
    b.href = a.url;
    $("span", b).textContent = `Descargar para ${s.nombre}`;
  }
  $("#peso").textContent = `${a.nombre}, ${megas(a.bytes)}`;
  $("#necesita").textContent = s.necesita;
  $("#abrir").textContent = s.abrir;
  $("#sha").textContent = a.sha256 || "Está en SHA256SUMS.txt, dentro de la release.";
  $<HTMLButtonElement>("#copiar-sha").hidden = !a.sha256;
  $<HTMLButtonElement>("#copiar-sha").dataset.copiar = a.sha256;
  $("#version").textContent = `${release.version.replace("v", "")}, del ${new Date(release.fecha).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" })}`;
  $<HTMLAnchorElement>("#ver-release").href = release.url;
  for (const e of $$<HTMLAnchorElement>("[data-manager]")) {
    const m = e.dataset.manager === "ps1" ? release.archivos.find((x) => x.nombre.endsWith(".ps1")) : archivoDe(release, "chuli", e.dataset.manager as Sistema);
    if (m) e.href = m.url;
  }
  escena?.ponerDisco(s.disco, release.version, megas(a.bytes), girar);
}
for (const r of $$<HTMLInputElement>("input[name=sistema]")) {
  r.checked = r.value === sistema;
  r.addEventListener("change", () => { sistema = r.value as Sistema; estadoDescarga.textContent = ""; estadoDescarga.className = ""; pintarDescarga(true); });
}
let relojDescarga = 0;
for (const b of botones) b.addEventListener("click", () => {
  if (b.getAttribute("href")!.startsWith("#")) return;
  // El enlace sigue su curso: la descarga la maneja el navegador. Sólo
  // sabemos que el pedido salió, y eso es lo que decimos.
  const s = SISTEMAS[sistema].nombre;
  clearTimeout(relojDescarga);
  estadoDescarga.className = "espera";
  estadoDescarga.textContent = `Pidiendo Chuli App para ${s} a GitHub`;
  relojDescarga = window.setTimeout(() => {
    estadoDescarga.className = "";
    estadoDescarga.innerHTML = `La descarga sigue en tu navegador. Si no empezó, <a href="${release.url}">bajala desde la release</a>.`;
  }, 2600);
  const ir = (behavior: ScrollBehavior) => $("#descarga").scrollIntoView({ behavior });
  if (escena) void escena.descargar(s, megas(archivoDe(release, "chuli-app", sistema)!.bytes), () => ir("instant"));
  else ir(reducido() ? "instant" : "smooth");
});

estadoRelease.className = "espera";
estadoRelease.textContent = "Consultando la última versión en GitHub";
consultarRelease().then((r) => {
  release = r;
  pintarDescarga();
  estadoRelease.textContent = "Es la última versión publicada en GitHub.";
}, () => {
  estadoRelease.innerHTML = `No pudimos consultar GitHub, así que mostramos la ${releaseIncluida.version.replace("v", "")}. <a href="https://github.com/AlejoPalavecino/codex-engineering-harness/releases/latest">Fijate si hay una más nueva</a>.`;
}).finally(() => { estadoRelease.className = ""; });
pintarDescarga();

// ── Copiar ──────────────────────────────────────────────────────────────
for (const b of $$<HTMLButtonElement>("[data-copiar], #copiar-sha")) {
  const rotulo = b.textContent!;
  let reloj = 0;
  b.addEventListener("click", async () => {
    clearTimeout(reloj);
    try { await navigator.clipboard.writeText(b.dataset.copiar!); b.textContent = "Copiado"; }
    catch { b.textContent = "Copialo a mano"; }
    $("#aviso").textContent = b.textContent;
    reloj = window.setTimeout(() => { b.textContent = rotulo; }, 1800);
  });
}

const impresora = iniciarImpresora(reducido, (i) => escena ? escena.imprimir(i) : null);

// ── Piezas ──────────────────────────────────────────────────────────────
for (const li of $$("[data-pieza]")) {
  li.addEventListener("pointerenter", () => escena?.realzar(li.dataset.pieza as Pieza));
  li.addEventListener("pointerleave", () => escena?.realzar(null));
}

// ── Lámpara ─────────────────────────────────────────────────────────────
$("#lampara").addEventListener("click", (e) => {
  const b = e.currentTarget as HTMLButtonElement, si = escena!.alternarLampara();
  b.setAttribute("aria-pressed", String(si));
  b.textContent = si ? "Lámpara prendida" : "Lámpara apagada";
});

// ── Encendido ───────────────────────────────────────────────────────────
const carga = $("#carga"), barra = $<HTMLProgressElement>("#carga progress"), textoCarga = $("#carga p");
async function encender() {
  let n = 0;
  const paso = <T>(p: Promise<T>, texto: string) => p.then((v) => { barra.value = ++n; textoCarga.textContent = texto; return v; });
  carga.hidden = false;
  try {
    const [mod] = await Promise.all([
      paso(import("./escena"), "Armando la PC"),
      paso(document.fonts.load('40px "Jersey 10"'), "Cargando la pantalla"),
    ]);
    escena = mod.crearEscena($<HTMLCanvasElement>("#lienzo"), {
      vistas, reducido, alElegirVista: (i) => elegirVista(i),
      rotulos: { perfil: $("#rotulo-perfil"), manager: $("#rotulo-manager"), app: $("#rotulo-app") },
      alCargarVista: (i, e) => {
        estadoVista.className = e === "cargando" ? "espera" : "";
        estadoVista.textContent = e === "cargando" ? `Cargando ${vistas[i].nombre}` : e === "error" ? "No se pudo cargar la captura. Elegí la vista otra vez." : "";
      },
    });
  } catch (err) {
    console.warn("La escena 3D no está disponible:", err);
    document.documentElement.classList.add("sin-3d");
    carga.hidden = true;
    const m = $("[data-marco=inicio]");
    m.setAttribute("aria-label", "Logo de Chuli: una PC retro con el nombre al lado");
    m.removeAttribute("tabindex");
    elegirVista(actual);
    return;
  }
  document.documentElement.classList.add("con-3d");
  carga.hidden = true;
  const e = escena;
  e.cargarPapeles(impresora.hojas, impresora.elegido());
  pintarDescarga();

  // Arranque: la barra del monitor mide las capturas que ya llegaron.
  const lineas = (k: number) => ["Chuli", "Perfil   25 skills", "Manager   instala y actualiza", `App   ${k} de ${vistas.length} vistas`];
  e.progreso(lineas(0), 0);
  void e.encender();
  const { cargarCaptura } = await import("./pantalla");
  let listas = 0;
  const orden = [actual, ...vistas.keys()].filter((x, i, a) => a.indexOf(x) === i);
  const todas = Promise.allSettled(orden.map((i) => cargarCaptura(vistas[i].captura).then(() => e.progreso(lineas(++listas), listas / vistas.length))));
  await Promise.race([todas, new Promise((r) => setTimeout(r, 2500))]);
  if (!reducido()) await new Promise((r) => setTimeout(r, 900));
  elegirVista(actual);
}
void encender();
