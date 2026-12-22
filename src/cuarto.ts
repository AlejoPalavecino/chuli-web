// La habitación: pared, ventana, escritorio y lo que hay encima. Las texturas
// se dibujan acá mismo, así que no suman descargas.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

type Pintor = (c: CanvasRenderingContext2D, w: number, h: number) => void;
function dibujo(w: number, h: number, pintar: Pintor, nitido = false) {
  const l = document.createElement("canvas");
  l.width = w; l.height = h;
  pintar(l.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(l);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (nitido) t.magFilter = THREE.NearestFilter;
  return t;
}
// Azar con semilla: la habitación es siempre la misma.
let semilla = 7;
const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };

const madera: Pintor = (c, w, h) => {
  const tablas = 5, alto = h / tablas;
  for (let i = 0; i < tablas; i++) {
    c.fillStyle = ["#9a5a32", "#a3623a", "#925330", "#a86840", "#985a35"][i];
    c.fillRect(0, i * alto, w, alto);
    for (let k = 0; k < 46; k++) {
      const y = (i + azar()) * alto, o = azar() * 6;
      c.strokeStyle = azar() > 0.45 ? `rgba(62,28,12,${0.05 + azar() * 0.14})` : `rgba(230,160,100,${0.04 + azar() * 0.09})`;
      c.lineWidth = 0.6 + azar() * 2.2;
      c.beginPath(); c.moveTo(0, y);
      for (let x = 0; x <= w; x += w / 8) c.lineTo(x, Math.min((i + 1) * alto - 2, Math.max(i * alto + 2, y + Math.sin(x / 170 + k) * o)));
      c.stroke();
    }
    c.fillStyle = "rgba(40,16,6,0.6)";
    c.fillRect(0, (i + 1) * alto - 2, w, 2);
  }
};
const noche: Pintor = (c, w, h) => {
  ["#101c3f", "#152550", "#1c3163", "#294475", "#3d5c86", "#6b7f95"].forEach((f, i, a) => { c.fillStyle = f; c.fillRect(0, Math.floor((i * h * 0.86) / a.length), w, h); });
  c.fillStyle = "#e9efd8";
  for (let i = 0; i < 26; i++) c.fillRect(Math.floor(azar() * w), Math.floor(azar() * h * 0.5), 1, 1);
  c.fillStyle = "#fbeec2";
  for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y < 50 && (x + 4) ** 2 + (y + 2) ** 2 > 38) c.fillRect(w * 0.72 + x | 0, h * 0.2 + y | 0, 1, 1);
  for (const [base, color, luz] of [[0.52, "#1b2c50", 0.1], [0.66, "#0d1730", 0.26]] as [number, string, number][])
    for (let x = 0; x < w; ) {
      const an = 7 + Math.floor(azar() * 9), y0 = Math.floor(h * (base + azar() * 0.18));
      c.fillStyle = color; c.fillRect(x, y0, an, h);
      for (let y = y0 + 2; y < h; y += 3) for (let k = x + 1; k < x + an - 1; k += 2) if (azar() < luz) { c.fillStyle = azar() > 0.3 ? "#f5c25b" : "#9fd3c4"; c.fillRect(k, y, 1, 1); }
      x += an;
    }
};

// Phong y no PBR: con cuatro luces, en una placa integrada es la diferencia
// entre que la página fluya o no.
const COLORES = new Map<string, THREE.MeshPhongMaterial>();
/** brillo: de 0 (mate) a 1 (esmalte). */
function acabado(hex: number, brillo: number, extra: THREE.MeshPhongMaterialParameters = {}) {
  return new THREE.MeshPhongMaterial({ color: hex, shininess: 12 + brillo * 70, specular: new THREE.Color().setScalar(brillo * 0.35), ...extra });
}
function color(hex: number, aspereza = 0.75) {
  const k = `${hex}/${aspereza}`;
  let m = COLORES.get(k);
  if (!m) COLORES.set(k, m = acabado(hex, 1 - aspereza));
  return m;
}
function pieza(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}
const bloque = (w: number, h: number, d: number, r: number, m: THREE.Material, x: number, y: number, z: number) =>
  pieza(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m, x, y, z);

/** Halo: un degradado sumado a la imagen, más barato que un desenfoque. */
function halo(hex: string, w: number, h: number, fuerza: number) {
  const t = dibujo(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, hex); g.addColorStop(0.35, hex + "66"); g.addColorStop(0.7, hex + "18"); g.addColorStop(1, hex + "00");
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: fuerza, blending: THREE.AdditiveBlending, depthWrite: false }));
}

function crearLampara() {
  const g = new THREE.Group(), esmalte = color(0xc8402c, 0.35), metal = color(0xd8d3c4, 0.1);
  g.add(pieza(new THREE.CylinderGeometry(0.95, 1.05, 0.22, 40), esmalte, 0, 0.11, 0));
  const brazo = (a: THREE.Vector3, b: THREE.Vector3) => {
    const m = pieza(new THREE.CylinderGeometry(0.075, 0.075, a.distanceTo(b), 14), metal, 0, 0, 0);
    m.position.copy(a).lerp(b, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(m);
  };
  const base = new THREE.Vector3(0, 0.2, 0), codo = new THREE.Vector3(1.3, 3.5, -0.3), punta = new THREE.Vector3(-1.1, 6.1, 0.7);
  brazo(base, codo); brazo(codo, punta);
  for (const p of [codo, punta]) g.add(pieza(new THREE.SphereGeometry(0.17, 20, 14), esmalte, p.x, p.y, p.z));
  const cabeza = new THREE.Group();
  const perfil = [[0.24, 0.62], [0.36, 0.6], [0.44, 0.3], [0.78, -0.1], [1.12, -0.62], [1.16, -0.7]].map(([x, y]) => new THREE.Vector2(x, y));
  const pantalla = pieza(new THREE.LatheGeometry(perfil, 40), acabado(0xc8402c, 0.65, { side: THREE.DoubleSide }), 0, 0, 0);
  pantalla.castShadow = false;
  const foco = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }));
  foco.position.y = -0.32;
  const tapa = pieza(new THREE.CylinderGeometry(0.24, 0.3, 0.3, 24), metal, 0, 0.72, 0);
  tapa.castShadow = false;
  const brillo = halo("#ffb95a", 6, 6, 0.55);
  brillo.position.set(0, -0.5, 0.6);
  cabeza.add(pantalla, foco, tapa, brillo);
  cabeza.position.copy(punta);
  cabeza.rotation.set(0.12, 0, -0.42);
  g.add(cabeza);
  return { grupo: g, foco, brillo };
}

/** Impresora de matriz: el papel que sale por la ranura es HTML (ver #papel). */
function crearImpresora() {
  const g = new THREE.Group(), beige = color(0xeedbb6, 0.55), gris = color(0xc9b48e, 0.6), negro = color(0x1d2422, 0.5);
  g.add(bloque(7, 1.15, 3.9, 0.2, beige, 0, 0.72, 0), bloque(6.6, 0.25, 3.5, 0.06, gris, 0, 0.13, 0));
  g.add(bloque(7, 0.75, 1.5, 0.2, beige, 0, 1.5, 1.1), bloque(7, 0.75, 1.1, 0.2, beige, 0, 1.5, -1.35));
  g.add(bloque(5.7, 0.1, 1, 0, negro, 0, 1.33, -0.2));
  for (const x of [-3.2, 3.2]) g.add(bloque(0.6, 0.75, 2.4, 0.15, beige, x, 1.5, 0));
  const eje = pieza(new THREE.CylinderGeometry(0.17, 0.17, 5.8, 20).rotateZ(Math.PI / 2), negro, 0, 1.5, -0.3);
  g.add(eje);
  for (const x of [-3.65, 3.65]) g.add(pieza(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 28).rotateZ(Math.PI / 2), negro, x, 1.35, -0.3));
  const cabezal = bloque(0.75, 0.42, 0.55, 0.06, color(0xc8402c, 0.4), 0, 1.72, 0.12);
  g.add(cabezal);
  for (let i = 0; i < 3; i++) g.add(bloque(0.42, 0.06, 0.26, 0.02, gris, 1.7 + i * 0.55, 1.9, 1.2));
  for (let i = 0; i < 9; i++) g.add(bloque(0.1, 0.5, 0.05, 0, gris, -2.8 + i * 0.24, 1.0, 1.95));
  const luz = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.12), new THREE.MeshBasicMaterial({ color: 0x44f50a, toneMapped: false }));
  luz.position.set(0.95, 1.9, 1.2);
  g.add(luz);
  g.position.set(17, 0, 0);
  return { grupo: g, cabezal, luz };
}

export function crearCuarto() {
  const g = new THREE.Group();

  // Pared con zócalo alto de madera pintada.
  const pared = pieza(new THREE.PlaneGeometry(90, 40), new THREE.MeshLambertMaterial({ color: 0x2c7a52, dithering: true }), 0, 14, -5);
  pared.castShadow = false;
  g.add(pared);

  // Escritorio.
  const veta = dibujo(1024, 1024, madera);
  veta.wrapS = veta.wrapT = THREE.RepeatWrapping;
  veta.repeat.set(3, 1);
  const mesa = bloque(44, 0.7, 13, 0.12, new THREE.MeshLambertMaterial({ map: veta, dithering: true }), 3, -0.35, 1.4);
  mesa.castShadow = false;
  // Las UV de la caja redondeada van por cara; se recalculan en planta.
  const uv = mesa.geometry.attributes.uv, pos = mesa.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 44 + 0.5, (pos.getZ(i) - pos.getY(i)) / 13 + 0.5);
  g.add(mesa);

  // Ventana.
  const ventana = new THREE.Group(), blanco = color(0xe9dcc0, 0.6);
  const vista = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 6.4), new THREE.MeshBasicMaterial({ map: dibujo(84, 96, noche, true) }));
  ventana.add(vista);
  for (const x of [-2.95, 2.95]) ventana.add(bloque(0.36, 7.1, 0.4, 0.05, blanco, x, 0, 0.12));
  for (const y of [-3.35, 3.35]) ventana.add(bloque(6.26, 0.36, 0.4, 0.05, blanco, 0, y, 0.12));
  ventana.add(bloque(0.16, 6.4, 0.2, 0, blanco, 0, 0, 0.1), bloque(5.6, 0.16, 0.2, 0, blanco, 0, 0.3, 0.1));
  ventana.add(bloque(7, 0.24, 1, 0.05, blanco, 0, -3.62, 0.4));
  ventana.position.set(9.9, 6.6, -4.9);
  g.add(ventana);

  // Estante con manuales y cajas.
  const estante = new THREE.Group(), tabla = color(0x8a4d2b, 0.6);
  estante.add(bloque(7.4, 0.26, 1.9, 0.04, tabla, 0, 0, 0));
  for (const x of [-3, 3]) estante.add(bloque(0.2, 0.9, 1.3, 0.04, tabla, x, -0.5, -0.2));
  let x = -3.3;
  for (const [w, h, hex] of [[0.5, 2.3, 0xc8402c], [0.42, 2.1, 0xf0b23c], [0.62, 2.5, 0x2f56a8], [0.38, 2.2, 0xf1e2c4], [0.5, 2.4, 0x2a9d6a], [0.46, 2.0, 0xe2743a]] as [number, number, number][]) {
    estante.add(bloque(w, h, 1.4, 0.04, color(hex, 0.7), x + w / 2, 0.13 + h / 2, 0));
    estante.add(bloque(w * 0.6, 0.12, 0.02, 0, color(0xfdf3e2, 0.8), x + w / 2, 0.13 + h * 0.78, 0.71));
    x += w + 0.03;
  }
  const inclinado = bloque(0.46, 2.3, 1.4, 0.04, color(0x7c3b6b, 0.7), x + 0.55, 1.22, 0);
  inclinado.rotation.z = 0.24;
  estante.add(inclinado);
  const maceta = pieza(new THREE.CylinderGeometry(0.62, 0.46, 0.95, 28), color(0xd9703c, 0.8), 2.4, 0.6, 0);
  estante.add(maceta);
  const hoja = new THREE.SphereGeometry(0.5, 14, 10).scale(0.34, 1.5, 0.12).translate(0, 0.72, 0);
  for (let i = 0; i < 13; i++) {
    const m = pieza(hoja, color(i % 2 ? 0x3fae5a : 0x2e8f4c, 0.7), 2.4, 1.0, 0);
    m.rotation.set(0, i * 2.4, 0.18 + (i % 5) * 0.19, "YXZ");
    m.scale.setScalar(0.75 + azar() * 0.45);
    estante.add(m);
  }
  estante.position.set(-9.6, 8.3, -4);
  g.add(estante);

  // Mouse, taza y caja de disquetes.
  const beige = color(0xefdcb8, 0.55);
  g.add(bloque(2.5, 0.06, 2.1, 0.03, color(0x2f56a8, 0.95), 4.35, 0.03, 3.6));
  const mouse = bloque(0.72, 0.36, 1.12, 0.17, beige, 4.3, 0.24, 3.7);
  mouse.rotation.y = -0.15;
  g.add(mouse);
  const cable = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[4.22, 0.22, 3.15], [4.1, 0.1, 2.4], [4.5, 0.06, 1.2], [3.7, 0.06, -0.6], [2.6, 0.06, -2]].map(([a, b, c]) => new THREE.Vector3(a, b, c))), 40, 0.045, 8);
  g.add(pieza(cable, beige, 0, 0, 0));
  const taza = new THREE.Group(), loza = acabado(0xf3b23a, 0.65, { side: THREE.DoubleSide });
  taza.add(pieza(new THREE.CylinderGeometry(0.56, 0.5, 1.15, 36, 1, true), loza, 0, 0.58, 0), pieza(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 36), loza, 0, 0.03, 0));
  taza.add(pieza(new THREE.CylinderGeometry(0.53, 0.53, 0.04, 36), color(0x2a140a, 0.2), 0, 0.98, 0));
  const asa = pieza(new THREE.TorusGeometry(0.33, 0.09, 12, 28), loza, -0.62, 0.6, 0);
  taza.add(asa);
  taza.position.set(-4.3, 0, 2.7);
  taza.rotation.y = 0.5;
  g.add(taza);
  const caja = new THREE.Group();
  caja.add(bloque(2.1, 0.75, 1.7, 0.08, beige, 0, 0.38, 0));
  [0x2f56a8, 0xc8402c, 0xf0b23c, 0x26302c, 0x2a9d6a, 0x2f56a8].forEach((hex, i) => {
    const d = bloque(1.6, 1.6, 0.1, 0.03, color(hex, 0.6), 0, 0.95 + (i % 3) * 0.06, -0.62 + i * 0.24);
    d.rotation.x = -0.16;
    caja.add(d);
    const e = bloque(1.2, 0.6, 0.02, 0, color(0xfdf3e2, 0.85), 0, 1.36 + (i % 3) * 0.06, -0.63 + i * 0.24);
    e.rotation.x = -0.16;
    caja.add(e);
  });
  caja.position.set(7.9, 0, 2.2);
  caja.rotation.y = -0.45;
  g.add(caja);

  const impresora = crearImpresora();
  g.add(impresora.grupo);
  // Un cuadro sobre la impresora: el logo, impreso en papel milimetrado.
  const cuadro = new THREE.Group();
  cuadro.add(bloque(4.6, 3.4, 0.2, 0.05, color(0x8a4d2b, 0.6), 0, 0, 0));
  cuadro.add(new THREE.Mesh(new THREE.PlaneGeometry(4.1, 2.9), new THREE.MeshLambertMaterial({ map: dibujo(82, 58, (c, w, h) => {
    c.fillStyle = "#f3e3c3"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#c8402c"; c.fillRect(0, 36, w, 22);
    c.fillStyle = "#f0b23c"; for (let y = -17; y <= 17; y++) for (let x = -17; x <= 17; x++) if (x * x + y * y < 290) c.fillRect(41 + x, 27 + y, 1, 1);
    c.fillStyle = "#2f56a8"; for (let i = 0; i < 30; i++) c.fillRect(i, 28 + i, 60 - i * 2 + 22, 1);
  }, true) })));
  cuadro.children[1].position.z = 0.11;
  cuadro.position.set(22.6, 7.6, -4.9);
  g.add(cuadro);

  const lampara = crearLampara();
  lampara.grupo.position.set(6.1, 0, -1.6);
  g.add(lampara.grupo);

  // ── Luces ─────────────────────────────────────────────────────────────
  const cielo = new THREE.HemisphereLight(0x8fb6e0, 0x6b3a22, 0.75);
  const sol = new THREE.SpotLight(0xffc27a, 900, 0, 1.05, 0.75, 2);
  sol.position.set(6.2, 11.5, 9);
  sol.target.position.set(0.8, 1.2, 0);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1536, 1536);
  sol.shadow.camera.near = 3; sol.shadow.camera.far = 34;
  sol.shadow.bias = -0.0012; sol.shadow.normalBias = 0.06; sol.shadow.radius = 3;
  const luna = new THREE.DirectionalLight(0x9fd0c8, 0.5); // noche y monitor
  luna.position.set(5, 4, 9);
  const letrero = new THREE.PointLight(0x4bff2a, 0, 18, 2);
  letrero.position.set(0.4, 8.5, -1.6);
  g.add(cielo, sol, sol.target, luna, letrero);

  /** La luz principal acompaña a la cámara a lo largo del escritorio. */
  function correrLuz(x: number) {
    sol.position.x = 6.2 + x; sol.target.position.x = 0.8 + x;
    sol.target.updateMatrixWorld();
  }
  /** 1: lámpara prendida; 0: sólo la noche, el letrero y el monitor. */
  function lampara01(k: number) {
    sol.intensity = 950 * k;
    cielo.intensity = 0.42 + 0.33 * k;
    (lampara.foco.material as THREE.MeshBasicMaterial).color.setHex(0x4a3f33).lerp(new THREE.Color(0xffe2a8), k);
    (lampara.brillo.material as THREE.MeshBasicMaterial).opacity = 0.55 * k;
  }
  return { grupo: g, letrero, lampara: lampara.grupo, lampara01, correrLuz, impresora, halo };
}
export type Cuarto = ReturnType<typeof crearCuarto>;
