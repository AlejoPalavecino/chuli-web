// La hoja que sale de la impresora: una lámina curva con el texto dibujado.
// El mismo contenido vive en #papel para lectores de pantalla y sin 3D.
import * as THREE from "three";

export type Fila = [titulo: string, valor: string];
export const ANCHO_PAPEL = 5.3;
const PX = 1200, TRAMOS = 28, RANURA = 1.5;
const MONO = '"Cascadia Mono", Consolas, ui-monospace, monospace';

/** Dibuja la hoja y devuelve su alto en píxeles. letra: tamaño en píxeles de la hoja. */
function dibujar(lienzo: HTMLCanvasElement, filas: Fila[], letra: number, apilada: boolean, medirSolo = false) {
  const c = lienzo.getContext("2d")!, borde = 82, aire = letra * 0.7, renglon = letra * 1.42;
  const x0 = borde + 26, xv = apilada ? x0 : x0 + letra * 5.4, ancho = PX - borde - 26 - xv;
  c.font = `400 ${letra}px ${MONO}`;
  const partes = filas.map(([t, v]) => {
    const lineas: string[] = [];
    let l = "";
    for (const p of v.split(" ")) {
      if (l && c.measureText(`${l} ${p}`).width > ancho) { lineas.push(l); l = p; } else l = l ? `${l} ${p}` : p;
    }
    lineas.push(l);
    return { t, lineas, alto: (lineas.length + (apilada && t ? 1 : 0)) * renglon + aire };
  });
  const alto = Math.ceil(partes.reduce((s, p) => s + p.alto, 0) + letra * 4.4);
  if (medirSolo) return alto;
  lienzo.width = PX; lienzo.height = alto;
  c.fillStyle = "#fdf8ea"; c.fillRect(0, 0, PX, alto);
  c.fillStyle = "#cdbf9f";
  for (let y = 34; y < alto; y += 66) for (const x of [38, PX - 38]) { c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); }
  c.fillRect(borde - 5, 0, 2, alto); c.fillRect(PX - borde + 3, 0, 2, alto);
  c.textBaseline = "top";
  let y = letra * 0.7;
  partes.forEach((p, i) => {
    if (i % 2 === 0) { c.fillStyle = "#dfeeda"; c.fillRect(borde + 6, y, PX - borde * 2 - 12, p.alto); }
    let yl = y + aire / 2 + letra * 0.18;
    c.fillStyle = "#1f5532"; c.font = `700 ${letra}px ${MONO}`; c.fillText(p.t, x0, yl);
    if (apilada && p.t) yl += renglon;
    c.fillStyle = "#161c18"; c.font = `400 ${letra}px ${MONO}`;
    for (const l of p.lineas) { c.fillText(l, xv, yl); yl += renglon; }
    y += p.alto;
  });
  return alto;
}

class Hoja {
  readonly lienzo = document.createElement("canvas");
  readonly malla: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  textura = new THREE.CanvasTexture(this.lienzo);
  largo = 0;
  constructor() {
    const g = new THREE.PlaneGeometry(ANCHO_PAPEL, 1, 1, TRAMOS);
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    this.malla = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, vertexColors: true, transparent: true }));
    this.malla.castShadow = true; this.malla.frustumCulled = false; this.malla.visible = false;
  }
  escribir(filas: Fila[], letra: number, apilada: boolean) {
    this.largo = (dibujar(this.lienzo, filas, letra, apilada) / PX) * ANCHO_PAPEL;
    this.textura.dispose(); // cambia de tamaño: hace falta una nueva
    this.textura = new THREE.CanvasTexture(this.lienzo);
    this.textura.colorSpace = THREE.SRGBColorSpace;
    this.textura.anisotropy = 8;
    this.malla.material.map = this.textura;
    this.malla.material.needsUpdate = true;
  }
  /** afuera: cuánto papel salió. curva: cuánto se vence hacia atrás. */
  sacar(afuera: number, curva: number) {
    const { position: p, uv, color } = this.malla.geometry.attributes, base = 0.3; // base: lo que queda dentro de la ranura
    for (let f = 0; f <= TRAMOS; f++) {
      const s = afuera - ((afuera + base) * f) / TRAMOS, a = Math.max(0, s) / 5;
      const y = RANURA + s, z = -0.08 - curva * a * a;
      const luz = 0.74 + 0.26 * Math.min(1, Math.max(0, (s + 0.05) / 0.55));
      for (const k of [f * 2, f * 2 + 1]) {
        p.setXYZ(k, k % 2 ? ANCHO_PAPEL / 2 : -ANCHO_PAPEL / 2, y, z);
        uv.setY(k, 1 - (afuera - s) / this.largo);
        color.setXYZ(k, luz, luz, luz * 0.985);
      }
    }
    p.needsUpdate = uv.needsUpdate = color.needsUpdate = true;
    this.malla.visible = afuera > 0.01;
  }
}

export class Papel {
  readonly grupo = new THREE.Group();
  /** Alto de la hoja más larga: reserva el encuadre para que nada salte. */
  altoMaximo = 6;
  estado = 0;
  private hojas = [new Hoja(), new Hoja()];
  private todas: Fila[][] = [];
  private actual = 0;
  private letra = 37;
  private apilada = false;
  constructor() { this.grupo.add(...this.hojas.map((h) => h.malla)); }
  get hoja() { return this.hojas[0]; }
  cargar(todas: Fila[][], i: number) { this.todas = todas; this.actual = i; this.rehacer(); }
  /** Ajusta la letra al ancho real en pantalla, para que se lea igual en todos lados. */
  medir(anchoPx: number) {
    const apilada = anchoPx < 360, letra = Math.round(((anchoPx < 420 ? 13.6 : Math.min(17, 11.4 + anchoPx * 0.0085)) / anchoPx) * PX);
    if (letra === this.letra && apilada === this.apilada) return;
    this.letra = letra; this.apilada = apilada;
    this.rehacer();
  }
  private rehacer() {
    if (!this.todas.length) return;
    this.altoMaximo = (Math.max(...this.todas.map((f) => dibujar(this.hoja.lienzo, f, this.letra, this.apilada, true))) / PX) * ANCHO_PAPEL;
    this.hoja.escribir(this.todas[this.actual], this.letra, this.apilada);
    this.hoja.sacar(this.hoja.largo, 0.55);
    this.estado++;
  }
  /** Deja lista la hoja nueva y devuelve los dos movimientos. */
  cambiar(i: number) {
    this.actual = i;
    this.hojas.reverse();
    const [nueva, vieja] = this.hojas;
    nueva.escribir(this.todas[i], this.letra, this.apilada);
    nueva.malla.position.set(0, 0, 0); nueva.malla.rotation.set(0, 0, 0);
    nueva.malla.material.opacity = 1; nueva.malla.visible = false;
    return {
      largo: nueva.largo,
      retirar: (k: number) => {
        const e = k * k * (3 - 2 * k);
        vieja.malla.position.set(0.5 * e, 2.6 * e, 0.9 * e);
        vieja.malla.rotation.z = -0.07 * e;
        vieja.malla.material.opacity = 1 - e;
        vieja.malla.visible = k < 1;
        this.estado++;
      },
      sacar: (afuera: number, curva: number) => { nueva.sacar(afuera, curva); this.estado++; },
    };
  }
  luz(k: number) { for (const h of this.hojas) h.malla.material.color.setScalar(0.7 + 0.28 * k); }
}
