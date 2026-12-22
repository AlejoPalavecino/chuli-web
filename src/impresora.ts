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

export function iniciarImpresora(reducido: () => boolean) {
  const papel = document.querySelector<HTMLElement>("#papel")!, cabezal = document.querySelector<HTMLElement>("#cabezal")!, estado = document.querySelector<HTMLElement>("#estado-impresora")!;
  const opciones = [...document.querySelectorAll<HTMLInputElement>("input[name=pedido]")];
  let turno = 0;
  async function imprimir(i: number, animado: boolean) {
    const mio = ++turno, p = PEDIDOS[i];
    const filas: [string, string][] = [["Pedido", p.pedido], ["Ruta", p.ruta], ...p.pasos.map((x, k) => [k ? "" : "Pasos", `${k + 1}. ${x}`] as [string, string]), ["Entrega", p.entrega], ["Límite", p.frena]];
    papel.replaceChildren(...filas.map(([t, v]) => {
      const f = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd");
      dt.textContent = t; dd.textContent = v; f.append(dt, dd);
      return f;
    }));
    if (!animado || reducido()) { cabezal.hidden = true; estado.textContent = ""; return; }
    estado.className = "espera"; estado.textContent = "Imprimiendo";
    cabezal.hidden = false;
    const hijos = [...papel.children] as HTMLElement[];
    hijos.forEach((h) => { h.style.clipPath = "inset(0 100% 0 0)"; });
    for (const [k, h] of hijos.entries()) {
      if (mio !== turno) return;
      cabezal.style.transform = `translateY(${h.offsetTop + h.offsetHeight - 10}px)`;
      const op = { duration: 150, easing: "steps(12)", fill: "forwards" as const };
      const der = k % 2 === 0;
      cabezal.firstElementChild!.animate([{ left: der ? "0%" : "92%" }, { left: der ? "92%" : "0%" }], op);
      await h.animate([{ clipPath: der ? "inset(0 100% 0 0)" : "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0)" }], op).finished;
      h.style.clipPath = "";
      h.getAnimations().forEach((a) => a.cancel());
    }
    if (mio === turno) { cabezal.hidden = true; estado.className = ""; estado.textContent = ""; }
  }
  opciones.forEach((o, i) => o.addEventListener("change", () => void imprimir(i, true)));
  void imprimir(Math.max(0, opciones.findIndex((o) => o.checked)), false);
}
