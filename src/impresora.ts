// Imprime en papel continuo cómo encara Chuli cada tipo de pedido. Con 3D la
// hoja la dibuja la escena; acá queda el texto para lectores y sin 3D.
import type { Fila } from "./papel";

interface Pedido { boton: string; pedido: string; ruta: string; pasos: string[]; entrega: string; frena: string }

const PEDIDOS: Pedido[] = [
  { boton: "Entender código", pedido: "Explicame cómo funciona este módulo y dónde se comprueban los permisos. Por ahora, solo investigá.",
    ruta: "Consulta", pasos: ["Lee el código y las decisiones vigentes", "Explica con referencias a archivos y líneas"],
    entrega: "Una respuesta con fuentes. No modifica nada.", frena: "Cambiar un archivo necesita otro pedido tuyo." },
  { boton: "Corregir algo", pedido: "El botón de guardar queda deshabilitado después de un error. Arreglalo.",
    ruta: "Cambio directo", pasos: ["Encuentra la causa", "Hace el cambio mínimo autorizado", "Lo comprueba con una prueba puntual"],
    entrega: "El cambio y la prueba que lo respalda, sin documentos de más.", frena: "Si toca permisos o datos, suma una revisión independiente." },
  { boton: "Construir una función", pedido: "Quiero agregar reservas de equipos. Primero definamos qué puede hacer cada persona y cómo se cancela una reserva.",
    ruta: "Trabajo guiado", pasos: ["Pregunta sólo lo que cambia el resultado", "Propone el diseño y espera tu aprobación", "Abre un tablero con tareas y criterios", "Construye y prueba cada tarea"],
    entrega: "La función, su tablero y la evidencia de cada tarea.", frena: "No empieza a construir hasta que apruebes el diseño." },
  { boton: "Diseñar una pantalla", pedido: "Necesito la pantalla donde se cancelan las reservas.",
    ruta: "Trabajo guiado", pasos: ["Parte de la tarea que hace la persona", "Define estados, errores y uso con teclado", "Acuerda la dirección visual con vos", "Prueba la interacción en un navegador"],
    entrega: "La pantalla funcionando y lo que se verificó.", frena: "Publicarla siempre requiere tu autorización." },
];

const filasDe = (p: Pedido): Fila[] => [["Pedido", p.pedido], ["Ruta", p.ruta], ...p.pasos.map((x, k): Fila => [k ? "" : "Pasos", `${k + 1}. ${x}`]), ["Entrega", p.entrega], ["Límite", p.frena]];

/** imprimir3D devuelve null si no hay escena. */
export function iniciarImpresora(reducido: () => boolean, imprimir3D: (i: number) => Promise<boolean> | null) {
  const papel = document.querySelector<HTMLElement>("#papel")!, hoja = document.querySelector<HTMLElement>(".hoja")!, estado = document.querySelector<HTMLElement>("#estado-impresora")!;
  const opciones = [...document.querySelectorAll<HTMLInputElement>("input[name=pedido]")];
  const elegido = () => Math.max(0, opciones.findIndex((o) => o.checked));
  let turno = 0;
  function escribir(i: number) {
    papel.replaceChildren(...filasDe(PEDIDOS[i]).map(([t, v]) => {
      const f = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd");
      dt.textContent = t; dd.textContent = v; f.append(dt, dd);
      return f;
    }));
  }
  // Reserva el alto del pedido más largo: así la página no salta al cambiar.
  let anchoHoja = 0;
  new ResizeObserver(() => {
    if (hoja.clientWidth === anchoHoja) return;
    anchoHoja = hoja.clientWidth;
    const alto = Math.max(...PEDIDOS.map((_, i) => { escribir(i); return hoja.offsetHeight; }));
    hoja.parentElement!.style.setProperty("--papel-alto", `${alto}px`);
    escribir(elegido());
  }).observe(hoja);
  async function imprimir(i: number) {
    const mio = ++turno;
    escribir(i);
    estado.className = "espera"; estado.textContent = "Imprimiendo";
    hoja.getAnimations().forEach((a) => a.cancel());
    await (imprimir3D(i) ?? (reducido() ? null : hoja.animate([{ transform: "translateY(100%)" }, { transform: "none" }], { duration: 1100, easing: "cubic-bezier(0.3, 0, 0.2, 1)" }).finished.catch(() => {})));
    if (mio === turno) estado.className = estado.textContent = "";
  }
  opciones.forEach((o, i) => o.addEventListener("change", () => void imprimir(i)));
  escribir(elegido());
  return { hojas: PEDIDOS.map(filasDe), elegido };
}
