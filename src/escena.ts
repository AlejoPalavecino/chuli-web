// Una sola escena fija detrás de la página. Cada sección reserva un hueco con
// [data-marco]; la cámara encuadra la PC dentro de ese hueco y el scroll
// interpola entre encuadres. Sólo se dibuja cuando algo cambió.
import * as THREE from "three";
import { ANCHO_LETRAS, crearPC, realzar } from "./pc";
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
interface Pose { x: number; y: number; z: number; w: number; h: number; giro: number; alto: number; letras: number; teclado: number; disco: number; despiece: number }

const FOV = 26, TAN = Math.tan((FOV * Math.PI) / 360);
const suave = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const mezcla = (a: number, b: number, t: number) => a + (b - a) * t;

const POSES: Record<string, Pose> = {
  inicio: { x: 5.6, y: 2.0, z: 0.8, w: 17.2, h: 7.3, giro: -0.3, alto: 0.17, letras: 1, teclado: 1, disco: 0, despiece: 0 },
  inicioAngosto: { x: 0, y: 1.6, z: 0.8, w: 6.9, h: 8.8, giro: -0.32, alto: 0.32, letras: 1, teclado: 0, disco: 0, despiece: 0 },
  piezas: { x: 0.55, y: 4.3, z: 0, w: 8.8, h: 10, giro: -0.5, alto: 0.36, letras: 0, teclado: 0, disco: 0, despiece: 1 },
  app: { x: 0, y: 3.5, z: 1.4, w: 4.6, h: 3.8, giro: -0.05, alto: 0.02, letras: 0, teclado: 1, disco: 0, despiece: 0 },
  descarga: { x: 0.6, y: 1.9, z: 2.6, w: 5.7, h: 4.6, giro: 0.34, alto: 0.42, letras: 0, teclado: 0, disco: 1, despiece: 0 },
};

const fsCompleto = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const fsContorno = /* glsl */ `
  layout(location = 0) out vec4 salida;
  uniform sampler2D tColor, tNormal, tProf;
  uniform float px, cerca, lejos;
  const vec4 TINTA = vec4(0.086, 0.110, 0.094, 1.0);
  float dist(ivec2 p) { float z = texelFetch(tProf, p, 0).r * 2.0 - 1.0; return 2.0 * cerca * lejos / (lejos + cerca - z * (lejos - cerca)); }
  void main() {
    ivec2 tam = textureSize(tColor, 0), p = ivec2(gl_FragCoord.xy / px);
    vec4 c = texelFetch(tColor, p, 0), n = texelFetch(tNormal, p, 0);
    if (n.a == 0.0) {
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
        if (abs(x) + abs(y) > 3) continue;
        ivec2 q = p + ivec2(x, y);
        if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, tam))) continue;
        if (texelFetch(tNormal, q, 0).a > 0.0) { salida = TINTA; return; }
      }
      salida = c; return;
    }
    float d = dist(p);
    for (int i = 0; i < 4; i++) {
      ivec2 q = clamp(p + ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0), ivec2(0), tam - 1);
      vec4 m = texelFetch(tNormal, q, 0);
      if (m.a > 0.0 && abs(m.a - n.a) > 0.001 && d > dist(q) + 0.03) { salida = TINTA; return; }
      if (i == 2 && m.a == n.a && dot(m.xyz * 2.0 - 1.0, n.xyz * 2.0 - 1.0) < 0.75) c.rgb = min(c.rgb * 1.12, 1.0);
    }
    salida = c;
  }`;

const vsNitido = /* glsl */ `
  out vec2 vUv; out float vDist;
  void main() { vUv = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); vDist = -v.z; gl_Position = projectionMatrix * v; }`;
// Pantalla y etiqueta van a resolución completa para que se lean; se recortan
// contra la profundidad de la pasada pixelada.
const fsNitido = /* glsl */ `
  layout(location = 0) out vec4 salida;
  in vec2 vUv; in float vDist;
  uniform sampler2D tA, tB, tProf;
  uniform vec2 tam;
  uniform float cambio, encendido, crt, px, cerca, lejos;
  void main() {
    float z = texture(tProf, gl_FragCoord.xy / tam).r * 2.0 - 1.0;
    if (vDist > 2.0 * cerca * lejos / (lejos + cerca - z * (lejos - cerca)) + 0.12) discard;
    if (crt < 0.5) { salida = vec4(texture(tB, vUv).rgb, 1.0); return; }
    float barra = 1.0 - cambio * 1.15 + 0.08, dy = vUv.y - barra;
    vec2 q = vUv;
    float cerco = cambio < 1.0 ? smoothstep(0.12, 0.0, abs(dy)) : 0.0;
    q.x += cerco * 0.05 * sin(vUv.y * 90.0);
    vec3 c = dy > 0.0 || cambio >= 1.0 ? texture(tB, q).rgb : texture(tA, q).rgb;
    c += cerco * vec3(0.06, 0.38, 0.05);
    vec2 r = abs(vUv - 0.5) * 2.0;
    float ax = smoothstep(0.0, 0.35, encendido), ay = max(0.006, smoothstep(0.3, 1.0, encendido));
    vec3 apagado = vec3(0.047, 0.067, 0.051);
    c = r.x > ax || r.y > ay || encendido <= 0.0 ? apagado : mix(vec3(0.75, 1.0, 0.7), c, smoothstep(0.5, 1.0, encendido));
    c *= mod(floor(gl_FragCoord.y / px), 2.0) < 1.0 ? 0.955 : 1.0;
    salida = vec4(c, 1.0);
  }`;

const fsSombra = /* glsl */ `
  layout(location = 0) out vec4 oColor;
  layout(location = 1) out vec4 oNormal;
  in vec3 vP;
  uniform float letras, letrasX, letrasZ, letrasW, teclado, fuerza;
  float caja(vec2 p, vec2 c, vec2 m) { vec2 d = abs(p - c) - m; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
  const int B[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  void main() {
    vec2 p = vP.xz + vec2(-0.35, 0.1);
    float s = smoothstep(1.3, 0.0, caja(p, vec2(0.0), vec2(2.7, 2.1)));
    s = max(s, teclado * smoothstep(0.8, 0.0, caja(p, vec2(0.0, 3.6), vec2(2.6, 1.0))));
    s = max(s, letras * smoothstep(0.9, 0.0, caja(p, vec2(letrasX + letrasW * 0.5, letrasZ), vec2(letrasW * 0.5, 0.3))));
    ivec2 g = ivec2(gl_FragCoord.xy) & 3;
    if (s * fuerza * 0.95 <= (float(B[g.y * 4 + g.x]) + 0.5) / 16.0) discard;
    oColor = vec4(0.078, 0.255, 0.149, 1.0);
    oNormal = vec4(0.0);
  }`;

export function crearEscena(lienzo: HTMLCanvasElement, op: Opciones) {
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0, 0);
  renderer.autoClear = false;

  const camara = new THREE.PerspectiveCamera(FOV, 1, 1, 100);
  const mundo = new THREE.Scene(), nitido = new THREE.Scene(), plano = new THREE.Scene();
  const m = crearPC();
  mundo.add(m.pc, m.letras, m.disco.grupo);

  const baja = new THREE.WebGLRenderTarget(4, 4, { count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  baja.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const comunes = { cerca: { value: 1 }, lejos: { value: 100 }, px: { value: 3 }, tProf: { value: baja.depthTexture }, tam: { value: new THREE.Vector2() } };

  plano.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: fsCompleto, fragmentShader: fsContorno, depthTest: false, depthWrite: false, transparent: true,
    uniforms: { ...comunes, tColor: { value: baja.textures[0] }, tNormal: { value: baja.textures[1] } },
  })));
  plano.children[0].frustumCulled = false;

  const uSombra = { letras: { value: 1 }, letrasX: { value: 0 }, letrasZ: { value: 0 }, letrasW: { value: 1 }, teclado: { value: 1 }, fuerza: { value: 1 } };
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(40, 20).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, fragmentShader: fsSombra, uniforms: uSombra,
    vertexShader: /* glsl */ `out vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  }));
  suelo.position.x = 5;
  mundo.add(suelo);

  // ── Pantalla y etiqueta ─────────────────────────────────────────────
  const texto = new PantallaTexto(), etiqueta = new EtiquetaDisco();
  const matNitido = (t: THREE.Texture, crt: number) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: vsNitido, fragmentShader: fsNitido,
    uniforms: { ...comunes, tA: { value: t }, tB: { value: t }, cambio: { value: 1 }, encendido: { value: 0 }, crt: { value: crt } },
  });
  const pantalla = new THREE.Mesh(m.vidrio, matNitido(texto.textura, 1));
  const rotulo = new THREE.Mesh(m.disco.etiqueta, matNitido(etiqueta.textura, 0));
  nitido.add(pantalla, rotulo);
  pantalla.matrixAutoUpdate = rotulo.matrixAutoUpdate = false;
  const enMonitor = new THREE.Matrix4().makeTranslation(0, 3.52, 1.19);
  const enDisco = new THREE.Matrix4().makeTranslation(0, 0.056, 0.3);

  // ── Tareas con tiempo ───────────────────────────────────────────────
  const tareas = new Set<(dt: number) => boolean>();
  let pedido = 0, ultimo = 0;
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
    m.teclado.teclas.forEach((t, k) => { t.material.uniforms.realce.value = k === i ? 1 : 0; });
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
    const led = m.led.material.uniforms.realce, base = m.led.material.uniforms.color.value.clone();
    await animar(1500, (k) => { m.led.material.uniforms.color.value.set(...(Math.floor(k * 14) % 2 ? [0.95, 0.76, 0.3] : [0.27, 0.96, 0.04]) as [number, number, number]); led.value = 0; });
    m.led.material.uniforms.color.value.copy(base);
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
  let recorrido = -1, despiece = 0, giro = 0, inclina = 0, vGiro = 0, paraX = 0, paraY = 0, cerca = -1, visible = true;

  function medir() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = document.documentElement.clientWidth, H = lienzo.parentElement!.clientHeight;
    const px = Math.max(1, Math.round(Math.min(4, Math.max(2, Math.round(Math.min(W * 1.4, H) / 300))) * dpr));
    const lw = Math.ceil((W * dpr) / px), lh = Math.ceil((H * dpr) / px);
    ancho = (lw * px) / dpr; alto = (lh * px) / dpr;
    renderer.setSize(lw * px, lh * px, false);
    lienzo.style.width = `${ancho}px`; lienzo.style.height = `${alto}px`;
    baja.setSize(lw, lh);
    comunes.px.value = px;
    comunes.tam.value.set(lw * px, lh * px);
    camara.aspect = ancho / alto;
    const y0 = window.scrollY, medio = window.innerHeight / 2;
    tramos = marcos.map(({ seccion }) => {
      const r = seccion.getBoundingClientRect(), a = r.top + y0 + medio, b = r.bottom + y0 - medio;
      return b > a ? { a, b } : { a: (a + b) / 2, b: (a + b) / 2 };
    });
    // En pantallas angostas las letras pasan adelante del teclado.
    const angosto = marcos[0].el.clientWidth / marcos[0].el.clientHeight < 1.7;
    const e = angosto ? 5.6 / ANCHO_LETRAS : 1;
    m.letras.scale.setScalar(e);
    m.letras.position.set(angosto ? -4.4 : 3.75, 0, angosto ? 5.4 : 0.2);
    uSombra.letrasX.value = m.letras.position.x; uSombra.letrasZ.value = m.letras.position.z; uSombra.letrasW.value = ANCHO_LETRAS * e;
    poses = marcos.map(({ nombre }) => POSES[nombre === "inicio" && angosto ? "inicioAngosto" : nombre]);
    pedir();
  }
  let poses: Pose[] = [];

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

  const v = new THREE.Vector3();
  function colocar() {
    const i = Math.min(poses.length - 1, Math.floor(recorrido)), j = Math.min(poses.length - 1, i + 1), t = recorrido - i;
    const A = poses[i], B = poses[j], p = {} as Pose;
    for (const k of Object.keys(A) as (keyof Pose)[]) p[k] = mezcla(A[k], B[k], t);
    const ra = marcos[i].el.getBoundingClientRect(), rb = marcos[j].el.getBoundingClientRect();
    const rw = mezcla(ra.width, rb.width, t), rh = mezcla(ra.height, rb.height, t);
    const cx = mezcla(ra.left + ra.width / 2, rb.left + rb.width / 2, t), cy = mezcla(ra.top + ra.height / 2, rb.top + rb.height / 2, t);

    // En el inicio la cámara se aleja al girar, para que la PC no tape el título.
    const aire = 1 + p.letras * (0.45 * Math.min(1, Math.abs(giro)) + 0.9 * Math.max(0, inclina));
    const d = aire * Math.max((p.h * alto) / (rh * 2 * TAN), (p.w * alto) / (rw * 2 * TAN));
    const g = p.giro + giro + paraX * 0.05, a = Math.min(1.2, Math.max(-0.05, p.alto + inclina + paraY * 0.03));
    camara.position.set(p.x + d * Math.sin(g) * Math.cos(a), p.y + d * Math.sin(a), p.z + d * Math.cos(g) * Math.cos(a));
    camara.lookAt(p.x, p.y, p.z);
    camara.near = Math.max(0.5, d - 16); camara.far = d + 30;
    camara.updateProjectionMatrix();
    camara.projectionMatrix.elements[8] = -((cx / ancho) * 2 - 1);
    camara.projectionMatrix.elements[9] = (cy / alto) * 2 - 1;
    camara.projectionMatrixInverse.copy(camara.projectionMatrix).invert();
    camara.updateMatrixWorld();
    comunes.cerca.value = camara.near; comunes.lejos.value = camara.far;

    const e = p.despiece * despiece;
    m.monitor.position.y = 4.1 * e;
    m.tapa.position.y = 2.35 * e;
    m.placa.position.set(-0.3 * e, 0.42 * e, 0);
    m.disketera.position.set(1.5 * e, 0.5 * e, 1.0 * e);
    m.teclado.grupo.position.set(0, 0, 3.55 + 0.4 * e);
    m.teclado.grupo.scale.y = Math.max(0.001, p.teclado);
    m.teclado.grupo.visible = p.teclado > 0.02;
    m.letras.visible = p.letras > 0.01;
    m.letras.children.forEach((l, n) => { l.scale.y = Math.max(0.001, suave(p.letras * 2.2 - (4 - n) * 0.28)); });

    const fl = m.disco.grupo, k = insercion, gira = suave(k / 0.45), entra = suave((k - 0.45) / 0.55);
    fl.visible = p.disco > 0.02;
    fl.scale.setScalar(Math.max(0.001, p.disco));
    fl.position.set(mezcla(1.05, 1.45, gira), mezcla(2.75, 1.08, gira), mezcla(4.0, 3.75, gira) - 2.15 * entra);
    fl.rotation.set(mezcla(1.02, 0, gira), 0, vuelta + mezcla(0.1, 0, gira), "YXZ");

    uSombra.letras.value = p.letras; uSombra.teclado.value = p.teclado;
    m.pc.updateMatrixWorld(true); fl.updateMatrixWorld(true);
    pantalla.matrix.multiplyMatrices(m.monitor.matrixWorld, enMonitor);
    rotulo.matrix.multiplyMatrices(fl.matrixWorld, enDisco);
    rotulo.visible = fl.visible;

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
    renderer.setRenderTarget(baja);
    renderer.clear();
    renderer.render(mundo, camara);
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(plano, camara);
    renderer.clearDepth();
    renderer.render(nitido, camara);
  }

  function cuadro(ahora: number) {
    pedido = 0;
    const dt = Math.min(0.05, (ahora - ultimo) / 1000 || 0.016);
    ultimo = ahora;
    let sigue = false;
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
    if (visible) dibujar();
    if (sigue && visible) pedir();
  }

  // ── Interacción ─────────────────────────────────────────────────────
  let arrastre: { x: number; y: number; movio: boolean } | null = null, volver = false;
  const enApp = () => marcos[Math.round(recorrido)]?.nombre === "app";
  function limitar() {
    if (enApp()) { giro = Math.max(-0.6, Math.min(0.6, giro)); inclina = Math.max(-0.05, Math.min(0.4, inclina)); }
    else { giro = Math.atan2(Math.sin(giro), Math.cos(giro)); inclina = Math.max(-0.15, Math.min(0.5, inclina)); }
  }
  const rayo = new THREE.Raycaster(), punto = new THREE.Vector2();
  function teclaEn(e: PointerEvent) {
    punto.set((e.clientX / ancho) * 2 - 1, 1 - (e.clientY / alto) * 2);
    rayo.setFromCamera(punto, camara);
    const t = rayo.intersectObjects(m.teclado.teclas, false)[0];
    return m.teclado.grupo.visible && t ? (t.object.userData.vista as number) : -1;
  }
  for (const { el, nombre } of marcos) {
    if (nombre === "descarga") continue;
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
    /** Cuando una sección opaca tapa todo no hace falta dibujar. */
    tapada(si: boolean) { visible = !si; if (visible) pedir(); },
    realzar(p: Pieza | null) {
      realzar(m.placa, p === "perfil" ? 0.42 : 0);
      realzar(m.disketera, p === "manager" ? 0.42 : 0);
      realzar(m.monitor, p === "app" ? 0.42 : 0);
      pedir();
    },
    progreso(lineas: string[], avance: number) { texto.escribir(lineas, avance); pedir(); },
    encender: () => animar(700, (k) => { pantalla.material.uniforms.encendido.value = k; }),
  };
}
export type Escena = ReturnType<typeof crearEscena>;
