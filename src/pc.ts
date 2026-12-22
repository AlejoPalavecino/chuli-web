// La PC del logo, construida con geometría propia. Los materiales
// reaccionan a las luces de la habitación (cuarto.ts).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const C = {
  claro: 0xf0dcb6, medio: 0xd9bd92, sombra: 0xa9875c, oscuro: 0x1d2422,
  verde: 0x44f50a, placa: 0x1f8a4c, chip: 0x262c2a, metal: 0xb9c0b4,
  disco: 0x2f56a8, tecla: 0xf6e7c8, teclaGris: 0xcbb894,
};

// Un material por color y por pieza: así se puede iluminar una pieza entera.
const materiales = new Map<string, THREE.MeshPhongMaterial>();
let pieza = "";
function material(hex: number, luz = 0) {
  const k = `${pieza}/${hex}/${luz}`;
  let m = materiales.get(k);
  if (!m) {
    m = new THREE.MeshPhongMaterial({ color: hex, shininess: 38, specular: hex === C.metal ? 0x6b6b66 : 0x242220, emissive: luz ? hex : 0, emissiveIntensity: luz, toneMapped: !luz });
    materiales.set(k, m);
  }
  return m;
}
type Malla = THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhongMaterial>;
function malla(g: THREE.BufferGeometry, hex: number, x: number, y: number, z: number, luz = 0): Malla {
  const m = new THREE.Mesh(g, material(hex, luz));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = !luz;
  return m;
}
const caja = (w: number, h: number, d: number, hex: number, x: number, y: number, z: number, luz = 0) =>
  malla(new THREE.BoxGeometry(w, h, d), hex, x, y, z, luz);
const redonda = (w: number, h: number, d: number, r: number, hex: number, x: number, y: number, z: number) =>
  malla(new RoundedBoxGeometry(w, h, d, 4, r), hex, x, y, z);

function rectRedondo<T extends THREE.Path>(p: T, w: number, h: number, r: number): T {
  const x = -w / 2, y = -h / 2;
  p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
  return p;
}
function marco(w: number, h: number, r: number, hw: number, hh: number, hr: number, prof: number) {
  const s = rectRedondo(new THREE.Shape(), w, h, r);
  s.holes.push(rectRedondo(new THREE.Path(), hw, hh, hr));
  return new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 4, curveSegments: 8 });
}

// Las letras del logo, celda por celda.
const LETRAS = [
  ["..########", ".#########", "##########", "###....###", "###....###", "###.......", "###.......", "###....###", "###....###", "##########", ".#########", "..########"],
  ["###...####", "###...####", "###...####", "###...####", "##########", "##########", "##########", "##########", "###...####", "###...####", "###...####", "###...####"],
  ["###....###", "###....###", "###....###", "###....###", "###....###", "###....###", "###....###", "###....###", "###....###", "##########", ".########.", "..######.."],
  ["###.....", "###.....", "###.....", "###.....", "###.....", "###.....", "###.....", "###.....", "###.....", "########", "########", "########"],
  ["######", "######", "######", ".####.", ".####.", ".####.", ".####.", ".####.", ".####.", "######", "######", "######"],
];
const CELDA = 0.21;
export const ANCHO_LETRAS = (10 + 10 + 10 + 8 + 6 + 4 * 1.4) * CELDA;

/** Letrero de pared: cuerpo de plástico oscuro y frente que se enciende. */
function crearLetras() {
  const grupo = new THREE.Group();
  const cuerpo = new THREE.MeshLambertMaterial({ color: 0x14532a });
  const frente = new THREE.MeshBasicMaterial({ color: 0x1d5a2a, toneMapped: false });
  let x = 0;
  for (const filas of LETRAS) {
    // Agrupa filas iguales y tramos contiguos: menos mallas y sin costuras.
    for (let f = 0; f < filas.length; ) {
      let hasta = f + 1;
      while (hasta < filas.length && filas[hasta] === filas[f]) hasta++;
      for (const m of filas[f].matchAll(/#+/g)) {
        const w = m[0].length * CELDA, h = (hasta - f) * CELDA;
        const px = x + m.index! * CELDA + w / 2, py = (filas.length - hasta) * CELDA + h / 2;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.5), cuerpo);
        b.position.set(px, py, 0);
        b.castShadow = true;
        const luz = new THREE.Mesh(new THREE.PlaneGeometry(w, h), frente);
        luz.position.set(px, py, 0.256);
        grupo.add(b, luz);
      }
      f = hasta;
    }
    x += (filas[0].length + 1.4) * CELDA;
  }
  return { grupo, frente };
}

function crearTeclado() {
  const g = new THREE.Group();
  pieza = "teclado";
  g.add(redonda(5.2, 0.34, 2.1, 0.12, C.claro, 0, 0.2, 0));
  g.add(caja(4.9, 0.05, 1.84, C.oscuro, 0, 0.37, 0));
  const teclas: Malla[] = [];
  const tecla = (w: number, x: number, z: number, hex = C.tecla) => {
    const geo = new THREE.CylinderGeometry(0.58, 0.7, 0.2, 4, 1).rotateY(Math.PI / 4).toNonIndexed();
    geo.scale(w, 1, 0.3);
    geo.computeVertexNormals();
    const m = malla(geo, hex, x, 0.48, z);
    m.material.flatShading = true;
    g.add(m);
    return m;
  };
  // Siete teclas de función: una por vista de la app.
  for (let i = 0; i < 7; i++) {
    const m = tecla(0.56, -2.04 + i * 0.68, -0.7);
    m.material = m.material.clone(); // cada una se enciende por separado
    m.userData.vista = i;
    teclas.push(m);
  }
  for (let f = 0; f < 3; f++) for (let i = 0; i < 11; i++) tecla(0.35, -2.2 + i * 0.44, -0.33 + f * 0.36);
  tecla(0.6, -2.05, 0.75, C.teclaGris); tecla(3, -0.05, 0.75); tecla(0.6, 2.05, 0.75, C.teclaGris);
  g.rotation.x = 0.06;
  return { grupo: g, teclas };
}

function crearDisco() {
  const g = new THREE.Group();
  pieza = "disco";
  g.add(redonda(1.5, 0.1, 1.56, 0.04, C.disco, 0, 0, 0));
  g.add(caja(0.82, 0.12, 0.44, C.metal, 0.05, 0, -0.56));
  g.add(caja(0.2, 0.13, 0.3, C.oscuro, 0.22, 0, -0.56));
  const etiqueta = new THREE.PlaneGeometry(1.24, 0.86).rotateX(-Math.PI / 2);
  return { grupo: g, etiqueta };
}

export function crearPC() {
  const pc = new THREE.Group();

  // Gabinete: bandeja, tapa y lo que va adentro.
  pieza = "bandeja";
  const bandeja = new THREE.Group();
  bandeja.add(redonda(5.4, 0.5, 4.3, 0.14, C.medio, 0, 0.35, 0));
  bandeja.add(caja(5.0, 0.04, 3.9, C.oscuro, 0, 0.6, 0));

  pieza = "placa";
  const placa = new THREE.Group(); // Perfil
  placa.add(caja(3.3, 0.1, 3.3, C.placa, -0.65, 0.66, 0));
  const chips: Malla[] = [];
  for (let i = 0; i < 6; i++) { // seis especialistas
    const c = caja(0.74, 0.2, 0.52, C.chip, -1.75 + (i % 3) * 1.05, 0.8, 0.25 + Math.floor(i / 3) * 0.85);
    chips.push(c);
    placa.add(c);
  }
  placa.add(caja(1.2, 0.26, 1.0, C.claro, -1.5, 0.83, -0.95));
  for (let i = 0; i < 4; i++) placa.add(caja(0.12, 0.34, 1.2, C.verde, -0.35 + i * 0.32, 0.86, -0.95));

  pieza = "disketera";
  const disketera = new THREE.Group(); // Manager
  disketera.add(caja(1.86, 0.62, 2.1, C.metal, 1.45, 0.98, 1.1));
  disketera.add(redonda(1.96, 0.7, 0.18, 0.04, C.claro, 1.45, 0.98, 2.2));
  disketera.add(caja(1.64, 0.13, 0.04, C.oscuro, 1.45, 1.08, 2.3));
  disketera.add(caja(0.34, 0.1, 0.08, C.sombra, 2.1, 0.8, 2.3));
  const led = caja(0.2, 0.1, 0.05, C.verde, 0.8, 0.8, 2.3, 1.4);
  led.material = led.material.clone();
  disketera.add(led);

  pieza = "tapa";
  const tapa = new THREE.Group();
  tapa.add(redonda(5.4, 0.92, 4.3, 0.16, C.claro, 0, 1.02, 0));
  for (let i = 0; i < 3; i++) tapa.add(caja(1.3, 0.09, 0.04, C.oscuro, -1.75, 0.82 + i * 0.22, 2.15));
  for (let i = 0; i < 4; i++) tapa.add(caja(0.04, 0.5, 0.12, C.oscuro, -2.7, 1.0, -0.9 + i * 0.35));

  // Monitor
  pieza = "monitor";
  const monitor = new THREE.Group(); // App
  monitor.add(caja(2.5, 0.26, 2.0, C.sombra, 0, 1.58, 0.1));
  const frente = malla(marco(4.3, 3.5, 0.32, 3.42, 2.62, 0.24, 0.42), C.claro, 0, 3.52, 1.0);
  frente.receiveShadow = false;
  monitor.add(frente);
  const aro = malla(marco(3.62, 2.82, 0.2, 3.28, 2.49, 0.16, 0.12), C.medio, 0, 3.52, 1.06);
  aro.receiveShadow = aro.castShadow = false; // tan pegado al frente, la sombra le deja ruido
  monitor.add(aro);
  monitor.add(redonda(4.3, 3.5, 1.5, 0.16, C.claro, 0, 3.52, 0.28));
  const cola = new THREE.CylinderGeometry(1.5, 2.72, 1.7, 4, 1).rotateY(Math.PI / 4).rotateX(-Math.PI / 2).toNonIndexed();
  cola.scale(1.08, 0.88, 1);
  cola.computeVertexNormals();
  monitor.add(malla(cola, C.medio, 0, 3.5, -1.25));
  for (let i = 0; i < 3; i++) monitor.add(caja(0.05, 0.8, 0.12, C.oscuro, -2.16, 3.1, -0.2 + i * 0.3));
  const ledMonitor = caja(0.3, 0.1, 0.05, C.verde, 1.55, 1.94, 1.5, 1);
  monitor.add(ledMonitor);
  monitor.add(caja(3.3, 2.5, 0.04, C.oscuro, 0, 3.52, 1.1, 1));

  // Vidrio 4:3 con una curva apenas marcada.
  const vidrio = new THREE.PlaneGeometry(3.16, 2.37, 24, 18);
  const p = vidrio.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 - 0.012 * p.getX(i) ** 2 - 0.018 * p.getY(i) ** 2);

  const teclado = crearTeclado();
  const letras = crearLetras();
  const disco = crearDisco();
  pc.add(bandeja, placa, disketera, tapa, monitor, teclado.grupo);
  return { pc, bandeja, placa, disketera, tapa, monitor, teclado, letras, disco, led, vidrio };
}
export type PC = ReturnType<typeof crearPC>;

export function realzar(grupo: THREE.Object3D, valor: number) {
  grupo.traverse((o) => {
    const m = (o as Malla).material;
    if (!m?.emissive || m.userData.fijo) return;
    if (m.emissiveIntensity >= 1 && m.emissive.getHex() === m.color.getHex()) { m.userData.fijo = true; return; }
    m.emissive.setHex(C.verde);
    m.emissiveIntensity = valor;
  });
}
