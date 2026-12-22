// Imprime en papel continuo cómo encara Chuli cada tipo de pedido.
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

export function iniciarImpresora(reducido: () => boolean, alImprimir: (ms: number) => void) {
  const papel = document.querySelector<HTMLElement>("#papel")!, hoja = document.querySelector<HTMLElement>(".hoja")!, estado = document.querySelector<HTMLElement>("#estado-impresora")!;
  const opciones = [...document.querySelectorAll<HTMLInputElement>("input[name=pedido]")];
  let turno = 0, elegido = 0;
  function escribir(p: Pedido) {
    const filas: [string, string][] = [["Pedido", p.pedido], ["Ruta", p.ruta], ...p.pasos.map((x, k) => [k ? "" : "Pasos", `${k + 1}. ${x}`] as [string, string]), ["Entrega", p.entrega], ["Límite", p.frena]];
    papel.replaceChildren(...filas.map(([t, v]) => {
      const f = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd");
      dt.textContent = t; dd.textContent = v; f.append(dt, dd);
      return f;
    }));
    return filas;
  }
  // Reserva el alto del pedido más largo: así nada se corta ni salta al imprimir.
  let anchoHoja = 0;
  new ResizeObserver(() => {
    if (hoja.clientWidth === anchoHoja) return;
    anchoHoja = hoja.clientWidth;
    const alto = Math.max(...PEDIDOS.map((p) => { escribir(p); return hoja.offsetHeight; }));
    hoja.parentElement!.style.setProperty("--papel-alto", `${alto}px`);
    escribir(PEDIDOS[elegido]);
  }).observe(hoja);
  async function imprimir(i: number, animado: boolean) {
    const mio = ++turno;
    elegido = i;
    const filas = escribir(PEDIDOS[i]);
    hoja.getAnimations().forEach((a) => a.cancel());
    if (!animado || reducido()) { estado.className = estado.textContent = ""; return; }
    estado.className = "espera"; estado.textContent = "Imprimiendo";
    // El papel sale por la ranura renglón por renglón.
    const renglones = filas.length * 2, ms = renglones * 95;
    alImprimir(ms);
    await hoja.animate([{ transform: "translateY(100%)" }, { transform: "none" }], { duration: ms, easing: `steps(${renglones})` }).finished.catch(() => {});
    if (mio === turno) estado.className = estado.textContent = "";
  }
  opciones.forEach((o, i) => o.addEventListener("change", () => void imprimir(i, true)));
  void imprimir(Math.max(0, opciones.findIndex((o) => o.checked)), false);
}
