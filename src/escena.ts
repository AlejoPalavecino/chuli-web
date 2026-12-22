// Una sola escena fija detrás de la página. Cada sección reserva un hueco con
// [data-marco]; la cámara encuadra dentro de ese hueco y el scroll
// interpola entre encuadres. Sólo se dibuja cuando algo cambió.
import * as THREE from "three";
import { ANCHO_LETRAS, crearPC, realzar } from "./pc";
import { crearCuarto } from "./cuarto";
import { cargarCaptura, EtiquetaDisco, PantallaTexto } from "./pantalla";

export type Pieza = "perfil" | "manager" | "app";
export interface Vista { nombre: string; captura: string }
interface Opciones {
  vistas: Vista[];
  reducido: () => boolean;
  rotulos: Record<Pieza, HTMLElement>;
  alElegirVista: (i: number) => void;
  alCargarVista: (i: number, estado: "cargando" | "lista" | "error") => void;
}
interface Pose { x: number; y: number; z: number; w: number; h: number; giro: number; alto: number; letras: number; teclado: number; disco: number; despiece: number; luz: number; velo: number; borde: number }

const FOV = 26, TAN = Math.tan((FOV * Math.PI) / 360);
const suave = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const mezcla = (a: number, b: number, t: number) => a + (b - a) * t;

// luz: corrimiento de la lámpara principal. velo y borde: hasta qué porcentaje
// del ancho se oscurece la escena para leer el texto, y qué tan suave termina.
const POSES: Record<string, Pose> = {
  inicio: { x: 1.7, y: 4.55, z: 0, w: 14.4, h: 13.2, giro: -0.13, alto: 0.1, letras: 1, teclado: 1, disco: 0, despiece: 0, luz: 0, velo: 58, borde: 34 },
  inicioAngosto: { x: 0.35, y: 5.0, z: 0, w: 12.2, h: 12.4, giro: -0.13, alto: 0.12, letras: 1, teclado: 1, disco: 0, despiece: 0, luz: 0, velo: 58, borde: 34 },
  piezas: { x: 0.3, y: 4.5, z: 0, w: 9.4, h: 11, giro: -0.42, alto: 0.3, letras: 0, teclado: 0, disco: 0, despiece: 1, luz: 0, velo: 56, borde: 26 },
  app: { x: 0, y: 3.5, z: 1.4, w: 4.5, h: 3.75, giro: -0.04, alto: 0.02, letras: 0.3, teclado: 1, disco: 0, despiece: 0, luz: 0, velo: 37, borde: 6 },
  como: { x: 17, y: 0.92, z: 0.2, w: 7.9, h: 2.5, giro: 0, alto: 0.2, letras: 0.3, teclado: 1, disco: 0, despiece: 0, luz: 15, velo: 49, borde: 7 },
  comoAngosto: { x: 17, y: 0.92, z: 0.2, w: 6.2, h: 2.5, giro: 0, alto: 0.2, letras: 0.3, teclado: 1, disco: 0, despiece: 0, luz: 15, velo: 49, borde: 7 },
  descarga: { x: 0.9, y: 2.1, z: 2.2, w: 6.4, h: 6, giro: 0.3, alto: 0.36, letras: 0.3, teclado: 0, disco: 1, despiece: 0, luz: 0, velo: 52, borde: 14 },
  perfil: { x: -10, y: 0, z: 3, w: 17, h: 8.6, giro: 0, alto: 1.1, letras: 0.3, teclado: 1, disco: 0, despiece: 0, luz: -6, velo: 0, borde: 1 },
};

const vsVidrio = /* glsl */ `
  out vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Pantalla y etiqueta no reciben luz: se leen igual con la lámpara apagada.
const fsVidrio = /* glsl */ `
  layout(location = 0) out vec4 salida;
  in vec2 vUv;
  uniform sampler2D tA, tB;
  uniform float cambio, encendido, crt;
  void main() {
    if (crt < 0.5) { salida = vec4(texture(tB, vUv).rgb * 0.94, 1.0); return; }
    float barra = 1.0 - cambio * 1.15 + 0.08, dy = vUv.y - barra;
    vec2 q = vUv;
    float cerco = cambio < 1.0 ? smoothstep(0.12, 0.0, abs(dy)) : 0.0;
    q.x += cerco * 0.05 * sin(vUv.y * 90.0);
    vec3 c = dy > 0.0 || cambio >= 1.0 ? texture(tB, q).rgb : texture(tA, q).rgb;
    c = c * 1.3 + vec3(0.012, 0.03, 0.016) + cerco * vec3(0.06, 0.38, 0.05);
    vec2 r = abs(vUv - 0.5) * 2.0;
    float ax = smoothstep(0.0, 0.35, encendido), ay = max(0.006, smoothstep(0.3, 1.0, encendido));
    vec3 apagado = vec3(0.047, 0.067, 0.051);
    c = r.x > ax || r.y > ay || encendido <= 0.0 ? apagado : mix(vec3(0.75, 1.0, 0.7), c, smoothstep(0.5, 1.0, encendido));
    // Reflejo de la lámpara y caída de luz en los bordes del tubo.
    c += vec3(1.0, 0.8, 0.55) * 0.10 * smoothstep(0.42, 0.0, distance(vUv * vec2(1.33, 1.0), vec2(1.16, 0.93)));
    c *= 1.0 - 0.28 * smoothstep(0.75, 1.35, length(r));
    salida = vec4(c, 1.0);
  }`;

export function crearEscena(lienzo: HTMLCanvasElement, op: Opciones) {
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // sólo cuando se mueve algo que hace sombra

  const camara = new THREE.PerspectiveCamera(FOV, 1, 1, 100);
  const mundo = new THREE.Scene();
  mundo.background = new THREE.Color(0x12301f);
  const m = crearPC(), cuarto = crearCuarto();
  const eLetras = 0.96;
  m.letras.grupo.scale.setScalar(eLetras);
  m.letras.grupo.position.set(0.35 - ((ANCHO_LETRAS - 1.4 * 0.21) * eLetras) / 2, 7.1, -4.55);
  const resplandor = cuarto.halo("#3dff1e", 17, 9, 0);
  resplandor.position.set(0.35, 8.3, -4.9);
  mundo.add(cuarto.grupo, m.pc, m.letras.grupo, m.disco.grupo, resplandor);

  // ── Pantalla y etiqueta ─────────────────────────────────────────────
  const texto = new PantallaTexto(), etiqueta = new EtiquetaDisco();
  const matVidrio = (t: THREE.Texture, crt: number) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: vsVidrio, fragmentShader: fsVidrio, toneMapped: false,
    uniforms: { tA: { value: t }, tB: { value: t }, cambio: { value: 1 }, encendido: { value: 0 }, crt: { value: crt } },
  });
  const pantalla = new THREE.Mesh(m.vidrio, matVidrio(texto.textura, 1));
  pantalla.position.set(0, 3.52, 1.19);
  m.monitor.add(pantalla);
  const rotulo = new THREE.Mesh(m.disco.etiqueta, matVidrio(etiqueta.textura, 0));
  rotulo.position.set(0, 0.056, 0.3);
  m.disco.grupo.add(rotulo);

  // ── Luces que cambian ───────────────────────────────────────────────
  let lampara = 1, prendida = true, corriente = 0, letrasVistas = 1;
  const APAGADO = new THREE.Color(0x1d5a2a), ENCENDIDO = new THREE.Color(0x44f50a);
  function iluminar() {
    const k = corriente * letrasVistas;
    m.letras.frente.color.copy(APAGADO).lerp(ENCENDIDO, k);
    cuarto.letrero.intensity = 46 * k;
    (resplandor.material as THREE.MeshBasicMaterial).opacity = 0.16 * k;
    cuarto.lampara01(lampara);
  }

  // ── Tareas con tiempo ───────────────────────────────────────────────
  const tareas = new Set<(dt: number) => boolean>();
  let pedido = 0, ultimo = 0, seguido = false;
  const pedir = () => { if (!pedido) pedido = requestAnimationFrame(cuadro); };
  function animar(ms: number, fn: (t: number) => void) {
    return new Promise<void>((fin) => {
      if (op.reducido()) { fn(1); pedir(); fin(); return; }
      let t = 0;
      const tarea = (dt: number) => { t = Math.min(1, t + (dt * 1000) / ms); fn(t); if (t >= 1) fin(); return t < 1; };
      tareas.add(tarea);
      pedir();
    });
  }

  function ponerTextura(t: THREE.Texture, ms = 420) {
    const u = pantalla.material.uniforms;
    if (u.tB.value === t) return Promise.resolve();
    u.tA.value = u.tB.value;
    u.tB.value = t;
    u.cambio.value = 0;
    return animar(ms, (k) => { u.cambio.value = k; });
  }

  let vista = 0, pedidoVista = 0, ocupada = false, reloj = 0;
  function espera(lineas: string[]) {
    clearInterval(reloj);
    let n = 0;
    texto.escribir(lineas, null, 0);
    void ponerTextura(texto.textura, 200);
    if (!op.reducido()) reloj = window.setInterval(() => { texto.escribir(lineas, null, ++n); pedir(); }, 90);
  }
  async function mostrarVista(i: number) {
    vista = i;
    const mio = ++pedidoVista;
    m.teclado.teclas.forEach((t, k) => { t.material.emissive.setHex(0x44f50a); t.material.color.setHex(k === i ? 0x44f50a : 0xf6e7c8); t.material.emissiveIntensity = k === i ? 0.45 : 0; });
    const tecla = m.teclado.teclas[i];
    void animar(220, (k) => { tecla.position.y = 0.48 - 0.09 * Math.sin(k * Math.PI); });
    if (ocupada) return;
    op.alCargarVista(i, "cargando");
    // El aviso sólo aparece si la espera se nota.
    const aviso = window.setTimeout(() => mio === pedidoVista && espera(["Cargando", op.vistas[i].nombre]), 130);
    try {
      const t = await cargarCaptura(op.vistas[i].captura);
      clearTimeout(aviso);
      if (mio !== pedidoVista || ocupada) return;
      clearInterval(reloj);
      renderer.initTexture(t);
      op.alCargarVista(i, "lista");
      await ponerTextura(t);
    } catch {
      if (mio !== pedidoVista) return;
      clearInterval(reloj);
      texto.escribir(["Sin imagen", "No se pudo cargar la captura.", "Elegí la vista otra vez."], 0);
      op.alCargarVista(i, "error");
      void ponerTextura(texto.textura, 200);
    } finally {
      clearTimeout(aviso);
      if (mio === pedidoVista && pantalla.material.uniforms.tB.value !== texto.textura) clearInterval(reloj);
      pedir();
    }
  }

  // ── Diskette ────────────────────────────────────────────────────────
  let insercion = 0, vuelta = 0;
  function ponerDisco(sistema: string, version: string, tamano: string, girar: boolean) {
    const escribir = () => etiqueta.escribir(sistema, version, tamano);
    if (!girar || op.reducido()) { escribir(); pedir(); return; }
    let hecho = false;
    void animar(520, (k) => { vuelta = suave(k) * Math.PI * 2; if (k > 0.5 && !hecho) { hecho = true; escribir(); } if (k === 1) vuelta = 0; });
  }
  async function insertar(sistema: string) {
    if (ocupada) return;
    ocupada = true;
    espera(["Descarga", `Chuli App para ${sistema}`, "Pedido enviado a GitHub"]);
    await animar(900, (k) => { insercion = k; });
    const led = m.led.material, verde = 0x44f50a;
    await animar(1500, (k) => { const h = k < 1 && Math.floor(k * 14) % 2 ? 0xffb52e : verde; led.color.setHex(h); led.emissive.setHex(h); });
    clearInterval(reloj);
    texto.escribir(["En camino", "La descarga sigue", "en tu navegador."], 1);
    pedir();
    await animar(1400, () => {});
    await animar(700, (k) => { insercion = 1 - k; });
    ocupada = false;
    void mostrarVista(vista);
  }

  // ── Encuadre ────────────────────────────────────────────────────────
  const marcos = [...document.querySelectorAll<HTMLElement>("[data-marco]")].map((el) => ({ el, seccion: el.closest("section")!, nombre: el.dataset.marco! }));
  let ancho = 1, alto = 1, tramos: { a: number; b: number }[] = [];
  let recorrido = -1, despiece = 0, giro = 0, inclina = 0, vGiro = 0, paraX = 0, paraY = 0, cerca = -1;

  function medir() {
    ancho = document.documentElement.clientWidth; alto = lienzo.parentElement!.clientHeight;
    // Tope de píxeles: en pantallas grandes o densas importa más la fluidez.
    densidad = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (ancho * alto)));
    renderer.setPixelRatio(densidad * calidad);
    renderer.setSize(ancho, alto);
    renderer.shadowMap.needsUpdate = true;
    camara.aspect = ancho / alto;
    const y0 = window.scrollY, medio = window.innerHeight / 2;
    tramos = marcos.map(({ seccion }) => {
      const r = seccion.getBoundingClientRect(), a = r.top + y0 + medio, b = r.bottom + y0 - medio;
      return b > a ? { a, b } : { a: (a + b) / 2, b: (a + b) / 2 };
    });
    // En pantallas angostas cada encuadre vale mientras su hueco está a la vista.
    if (ancho <= 1040) {
      const H = window.innerHeight, c = marcos.map(({ el }) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2 + y0; });
      tramos = c.map((m, i) => ({ a: m - Math.min(H * 0.4, i ? (m - c[i - 1]) * 0.4 : H), b: m + Math.min(H * 0.4, i < c.length - 1 ? (c[i + 1] - m) * 0.4 : H) }));
    }
    const angosto = marcos[0].el.clientWidth / marcos[0].el.clientHeight < 1;
    poses = marcos.map(({ nombre }) => POSES[angosto && `${nombre}Angosto` in POSES ? `${nombre}Angosto` : nombre]);
    pedir();
  }
  let poses: Pose[] = [];

  // Si el equipo no llega, baja la resolución de la escena. El texto es HTML
  // y no se ve afectado.
  let densidad = 1, nitida = 0, calidad = 1, muestras: number[] = [];
  function cuidarFluidez(ms: number) {
    muestras.push(ms);
    if (muestras.length < 12) return;
    const m = muestras.sort((a, b) => a - b)[6]; // la mediana ignora tirones sueltos
    muestras = [];
    if (m < 21 || calidad <= 0.5) return;
    calidad = Math.max(0.5, calidad * (m > 40 ? 0.7 : 0.85));
    medir();
  }

  function objetivo() {
    const y = window.scrollY + window.innerHeight / 2;
    for (let i = 0; i < tramos.length; i++) {
      if (y <= tramos[i].b) {
        if (y >= tramos[i].a || i === 0) return i;
        const b = tramos[i - 1].b;
        return i - 1 + suave((y - b) / (tramos[i].a - b));
      }
    }
    return tramos.length - 1;
  }
  function objetivoDespiece() {
    const i = marcos.findIndex((x) => x.nombre === "piezas"), { a, b } = tramos[i];
    const y = window.scrollY + window.innerHeight / 2;
    const vh = window.innerHeight, larga = b - a > vh; // larga: la sección queda fija mientras se desarma
    return op.reducido() ? 1 : larga ? suave((y - a + vh * 0.25) / ((b - a) * 0.55 + vh * 0.25)) : suave((y - a + vh * 0.55) / (vh * 0.5));
  }

  const v = new THREE.Vector3(), velo = document.querySelector<HTMLElement>("#velo")!;
  let sombra = "", hechaSombra = 0, debeSombra = false;
  function colocar() {
    const i = Math.min(poses.length - 1, Math.floor(recorrido)), j = Math.min(poses.length - 1, i + 1), t = recorrido - i;
    const A = poses[i], B = poses[j], p = {} as Pose;
    for (const k of Object.keys(A) as (keyof Pose)[]) p[k] = mezcla(A[k], B[k], t);
    const ra = marcos[i].el.getBoundingClientRect(), rb = marcos[j].el.getBoundingClientRect();
    const rw = mezcla(ra.width, rb.width, t), rh = mezcla(ra.height, rb.height, t);
    const cx = mezcla(ra.left + ra.width / 2, rb.left + rb.width / 2, t), cy = mezcla(ra.top + ra.height / 2, rb.top + rb.height / 2, t);

    const d = Math.max((p.h * alto) / (rh * 2 * TAN), (p.w * alto) / (rw * 2 * TAN));
    const g = p.giro + giro + paraX * 0.05, a = Math.min(1.2, Math.max(-0.05, p.alto + inclina + paraY * 0.03));
    camara.position.set(p.x + d * Math.sin(g) * Math.cos(a), p.y + d * Math.sin(a), p.z + d * Math.cos(g) * Math.cos(a));
    camara.lookAt(p.x, p.y, p.z);
    camara.near = Math.max(0.5, d - 16); camara.far = d + 60;
    camara.updateProjectionMatrix();
    camara.projectionMatrix.elements[8] = -((cx / ancho) * 2 - 1);
    camara.projectionMatrix.elements[9] = (cy / alto) * 2 - 1;
    camara.projectionMatrixInverse.copy(camara.projectionMatrix).invert();
    camara.updateMatrixWorld();

    const e = p.despiece * despiece;
    m.monitor.position.y = 4.1 * e;
    m.tapa.position.y = 2.35 * e;
    m.placa.position.set(-0.3 * e, 0.42 * e, 0);
    m.disketera.position.set(1.5 * e, 0.5 * e, 1.0 * e);
    m.teclado.grupo.position.set(0, 0, 3.55 + 2.6 * (1 - p.teclado));
    letrasVistas = p.letras;
    const fl = m.disco.grupo, k = insercion, gira = suave(k / 0.45), entra = suave((k - 0.45) / 0.55);
    fl.visible = p.disco > 0.02;
    fl.scale.setScalar(Math.max(0.001, p.disco));
    fl.position.set(mezcla(1.05, 1.45, gira), mezcla(2.75, 1.08, gira), mezcla(4.0, 3.75, gira) - 2.15 * entra);
    fl.rotation.set(mezcla(1.02, 0, gira), 0, vuelta + mezcla(0.1, 0, gira), "YXZ");

    m.pc.updateMatrixWorld(true);
    cuarto.correrLuz(p.luz);
    velo.style.setProperty("--v", `${p.velo.toFixed(1)}%`);
    velo.style.setProperty("--b", `${(p.velo - p.borde).toFixed(1)}%`);
    // La sombra se rehace sólo si cambió algo que la proyecta.
    const firma = [p.luz, e, p.teclado, fl.visible, fl.position.x, fl.position.z, fl.rotation.z].map((n) => Number(n).toFixed(3)).join();
    const ahora = performance.now();
    if (firma !== sombra) {
      // En equipos lentos la sombra se rehace más espaciada mientras hay movimiento.
      if (calidad === 1 || ahora - hechaSombra > 150) { sombra = firma; hechaSombra = ahora; renderer.shadowMap.needsUpdate = true; }
      else debeSombra = true;
    }

    // Rótulos de las tres piezas.
    const ver = suave((e - 0.75) * 4);
    const anclas: [Pieza, THREE.Object3D, number, number, number][] = [["app", m.monitor, 2.3, 4.4, 1], ["manager", m.disketera, 1.0, 1.75, 1.4], ["perfil", m.placa, -2.3, 0.7, 1]];
    for (const [n, o, x, y, z] of anclas) {
      const el = op.rotulos[n];
      el.style.opacity = String(ver);
      if (ver <= 0) continue;
      v.set(x, y, z).applyMatrix4(o.matrixWorld).project(camara);
      el.style.transform = `translate(${Math.round(((v.x + 1) / 2) * ancho)}px, ${Math.round(((1 - v.y) / 2) * alto)}px)`;
    }
  }

  function dibujar() {
    iluminar();
    renderer.render(mundo, camara);
  }

  function cuadro(ahora: number) {
    pedido = 0;
    if (nitida > 0) clearTimeout(nitida); else if (nitida < 0) renderer.setPixelRatio(densidad * calidad);
    nitida = 0;
    const dt = Math.min(0.05, (ahora - ultimo) / 1000 || 0.016);
    if (seguido) cuidarFluidez(ahora - ultimo);
    ultimo = ahora;
    let sigue = debeSombra;
    debeSombra = false;
    for (const t of tareas) if (t(dt)) sigue = true; else tareas.delete(t);
    const meta = objetivo(), metaD = objetivoDespiece();
    if (recorrido < 0 || op.reducido()) { recorrido = op.reducido() ? Math.round(meta) : meta; despiece = metaD; }
    const f = 1 - Math.exp(-dt * 10);
    recorrido += (meta - recorrido) * (op.reducido() ? 0 : f);
    despiece += (metaD - despiece) * f;
    if (Math.abs(meta - recorrido) > 0.0005 && !op.reducido() || Math.abs(metaD - despiece) > 0.0005) sigue = true;
    // Al cambiar de sección la PC vuelve a su encuadre.
    const n = Math.round(recorrido);
    if (n !== cerca) { if (cerca >= 0) volver = true; cerca = n; }
    if (volver && !arrastre) {
      giro *= 1 - f; inclina *= 1 - f; vGiro = 0;
      if (Math.abs(giro) + Math.abs(inclina) < 0.002) { giro = inclina = 0; volver = false; } else sigue = true;
    } else if (!arrastre && Math.abs(vGiro) > 0.001) { giro += vGiro; vGiro *= Math.exp(-dt * 4); limitar(); sigue = true; }
    colocar();
    // En pantallas angostas los textos son opacos: sin un hueco a la vista no
    // hay nada para dibujar.
    if (ancho > 1040 || marcos.some(({ el, nombre }) => { if (nombre === "perfil") return false; const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < alto; })) dibujar();
    seguido = sigue;
    if (sigue) pedir();
    // Quieta, la escena se dibuja una vez a resolución completa.
    else if (calidad < 1) nitida = window.setTimeout(() => { renderer.setPixelRatio(densidad); dibujar(); nitida = -1; }, 180);
  }

  // ── Interacción ─────────────────────────────────────────────────────
  let arrastre: { x: number; y: number; movio: boolean } | null = null, volver = false;
  const enApp = () => marcos[Math.round(recorrido)]?.nombre === "app";
  function limitar() {
    if (enApp()) { giro = Math.max(-0.6, Math.min(0.6, giro)); inclina = Math.max(-0.05, Math.min(0.4, inclina)); }
    else { giro = Math.max(-0.75, Math.min(0.75, giro)); inclina = Math.max(-0.08, Math.min(0.5, inclina)); }
  }
  const rayo = new THREE.Raycaster(), punto = new THREE.Vector2();
  function teclaEn(e: PointerEvent) {
    punto.set((e.clientX / ancho) * 2 - 1, 1 - (e.clientY / alto) * 2);
    rayo.setFromCamera(punto, camara);
    const t = rayo.intersectObjects(m.teclado.teclas, false)[0];
    return m.teclado.grupo.visible && t ? (t.object.userData.vista as number) : -1;
  }
  for (const { el, nombre } of marcos) {
    if (!["inicio", "piezas", "app"].includes(nombre)) continue;
    el.addEventListener("pointerdown", (e) => { arrastre = { x: e.clientX, y: e.clientY, movio: false }; volver = false; vGiro = 0; el.setPointerCapture(e.pointerId); });
    el.addEventListener("pointermove", (e) => {
      if (!arrastre) { el.style.cursor = teclaEn(e) >= 0 ? "pointer" : ""; return; }
      const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
      if (!arrastre.movio && Math.hypot(dx, dy) < 5) return;
      arrastre = { x: e.clientX, y: e.clientY, movio: true };
      vGiro = -dx * 0.006; giro += vGiro; inclina += dy * 0.004;
      limitar(); pedir();
    });
    el.addEventListener("pointerup", (e) => { if (arrastre && !arrastre.movio) { const k = teclaEn(e); if (k >= 0) op.alElegirVista(k); } arrastre = null; pedir(); });
    el.addEventListener("pointercancel", () => { arrastre = null; });
    el.addEventListener("keydown", (e) => {
      const paso = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0] }[e.key];
      if (!paso) return;
      e.preventDefault();
      volver = false;
      const g0 = giro, i0 = inclina;
      void animar(200, (k) => { giro = g0 + paso[0] * k; inclina = i0 + paso[1] * k; limitar(); });
    });
  }
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || op.reducido()) return;
    paraX = (e.clientX / ancho) * 2 - 1; paraY = (e.clientY / alto) * 2 - 1;
    pedir();
  }, { passive: true });
  window.addEventListener("scroll", pedir, { passive: true });
  new ResizeObserver(medir).observe(document.body);
  window.addEventListener("resize", medir);
  document.addEventListener("visibilitychange", pedir);
  medir();

  return {
    lienzo, mostrarVista, ponerDisco, insertar, pedir,
    realzar(p: Pieza | null) {
      realzar(m.placa, p === "perfil" ? 0.42 : 0);
      realzar(m.disketera, p === "manager" ? 0.42 : 0);
      realzar(m.monitor, p === "app" ? 0.42 : 0);
      pedir();
    },
    progreso(lineas: string[], avance: number) { texto.escribir(lineas, avance); pedir(); },
    async encender() {
      await animar(700, (k) => { pantalla.material.uniforms.encendido.value = k; });
      // El letrero prende como un tubo: un amague y queda.
      await animar(620, (k) => { corriente = k < 0.18 ? k * 3 : k < 0.4 ? 0.12 : suave((k - 0.4) / 0.6); });
    },
    /** Mueve el cabezal de la impresora mientras sale el papel. */
    imprimir: (ms: number) => animar(ms, (k) => {
      const c = cuarto.impresora, vueltas = Math.max(2, Math.round(ms / 260));
      c.cabezal.position.x = k < 1 ? Math.sin(k * vueltas * Math.PI) * 2.3 : 0;
      (c.luz.material as THREE.MeshBasicMaterial).color.setHex(k < 1 && Math.floor(k * vueltas * 2) % 2 ? 0xffb52e : 0x44f50a);
    }),
    /** Prende o apaga la lámpara; devuelve cómo quedó. */
    alternarLampara() {
      prendida = !prendida;
      const de = lampara, a = prendida ? 1 : 0;
      void animar(260, (k) => { lampara = mezcla(de, a, k); });
      return prendida;
    },
  };
}
export type Escena = ReturnType<typeof crearEscena>;
