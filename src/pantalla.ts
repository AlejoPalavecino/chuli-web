// Lo que muestra el monitor: texto de arranque, estados de carga y capturas.
import * as THREE from "three";

const ANCHO = 1120, ALTO = 840;

function textura(imagen: TexImageSource & { width: number }) {
  const t = new THREE.Texture(imagen as HTMLImageElement);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export class PantallaTexto {
  readonly lienzo = document.createElement("canvas");
  readonly textura: THREE.Texture;
  constructor() {
    this.lienzo.width = ANCHO;
    this.lienzo.height = ALTO;
    this.textura = textura(this.lienzo);
    this.escribir([], null);
  }
  /** avance: 0 a 1, o null si la espera no tiene una medida real. */
  escribir(lineas: string[], avance: number | null, paso = 0) {
    const c = this.lienzo.getContext("2d")!;
    c.fillStyle = "#0c110d";
    c.fillRect(0, 0, ANCHO, ALTO);
    c.textBaseline = "top";
    lineas.forEach((l, i) => {
      c.font = i ? '65px "Jersey 10"' : '135px "Jersey 10"';
      c.fillStyle = i ? "#e9d8b4" : "#44f50a";
      c.fillText(l, 90, i ? 190 + i * 74 : 90);
    });
    if (lineas.length) {
      const n = 20, w = 40, y = 690;
      for (let i = 0; i < n; i++) {
        const lleno = avance === null ? (i - paso + n * 100) % n < 5 : i < Math.round(avance * n);
        c.fillStyle = lleno ? "#44f50a" : "#1f2b22";
        c.fillRect(90 + i * (w + 7), y, w, 54);
      }
    }
    this.textura.needsUpdate = true;
  }
  /** El archivo viaja de GitHub a la PC. No muestra un porcentaje: la descarga
   *  real la lleva el navegador y acá no se conoce su avance. */
  descarga(k: number, sistema: string, tamano: string) {
    const c = this.lienzo.getContext("2d")!, P = 13, listo = k >= 0.74;
    const rect = (color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
    rect("#0c110d", 0, 0, ANCHO, ALTO);
    // Izquierda: servidor. Derecha: tu PC.
    for (let i = 0; i < 3; i++) {
      const y = 170 + i * P * 5.5;
      rect("#e9d8b4", 110, y, P * 15, P * 4.5); rect("#1f2b22", 110 + P, y + P, P * 13, P * 2.5);
      rect(Math.floor(k * 40 + i) % 3 && !listo ? "#44f50a" : "#2a7a1d", 110 + P * 11, y + P * 1.7, P * 1.5, P);
    }
    rect("#e9d8b4", 815, 160, P * 15, P * 12); rect("#1f2b22", 815 + P * 1.5, 160 + P * 1.5, P * 12, P * 8.5);
    rect("#e9d8b4", 815 + P * 5, 160 + P * 12, P * 5, P * 1.5); rect("#e9d8b4", 815 - P, 160 + P * 13.5, P * 17, P * 3);
    if (listo) for (const [x, y] of [[7, 2.5], [7, 3.5], [7, 4.5], [7, 5.5], [7, 6.5], [7, 7.5], [5, 5.5], [6, 6.5], [8, 6.5], [9, 5.5]]) rect("#44f50a", 815 + x * P, 160 + y * P, P, P);
    // El camino y los bloques del archivo.
    for (let x = 345; x < 780; x += 32) rect("#24382a", x, 262, 14, 8);
    for (let i = 0; i < 9; i++) {
      const t = (k / 0.74) * 1.75 - i * 0.09;
      if (t <= 0 || t >= 1) continue;
      const e = t * t * (3 - 2 * t);
      rect("#44f50a", 330 + e * 425, 248 - Math.sin(t * Math.PI) * 34, 34, 34);
    }
    c.textBaseline = "top";
    c.textAlign = "center";
    c.fillStyle = "#a9c3a4"; c.font = '56px "Jersey 10"'; c.fillText("GitHub", 110 + P * 7.5, 412); c.fillText("Tu PC", 815 + P * 7.5, 412);
    c.fillStyle = "#44f50a"; c.font = '118px "Jersey 10"'; c.fillText(listo ? "En camino" : "Pidiendo Chuli App", ANCHO / 2, 520);
    c.fillStyle = "#e9d8b4"; c.font = '66px "Jersey 10"'; c.fillText(listo ? "La descarga sigue en tu navegador" : `${sistema}, ${tamano}`, ANCHO / 2, 656);
    c.textAlign = "left";
    this.textura.needsUpdate = true;
  }
}

export class EtiquetaDisco {
  readonly lienzo = document.createElement("canvas");
  readonly textura: THREE.Texture;
  constructor() {
    this.lienzo.width = 744;
    this.lienzo.height = 516;
    this.textura = textura(this.lienzo);
  }
  escribir(sistema: string, version: string, tamano: string) {
    const c = this.lienzo.getContext("2d")!;
    c.fillStyle = "#fdf8ea";
    c.fillRect(0, 0, 744, 516);
    c.fillStyle = "#22643a";
    c.fillRect(0, 0, 744, 120);
    c.textBaseline = "top";
    c.fillStyle = "#fdf8ea";
    c.font = '112px "Jersey 10"';
    c.fillText("Chuli App", 40, 14);
    c.fillStyle = "#161c18";
    c.font = '146px "Jersey 10"';
    c.fillText(sistema, 40, 160);
    c.font = '81px "Jersey 10"';
    c.fillText(`${version}  ${tamano}`, 40, 330);
    c.fillStyle = "#b9c9b4";
    for (let i = 0; i < 2; i++) c.fillRect(40, 430 + i * 40, 664, 6);
    this.textura.needsUpdate = true;
  }
}

const cache = new Map<string, Promise<THREE.Texture>>();
export function cargarCaptura(ruta: string) {
  let p = cache.get(ruta);
  if (!p) {
    p = new Promise<THREE.Texture>((ok, mal) => {
      const img = new Image();
      img.onload = () => ok(textura(img));
      img.onerror = () => { cache.delete(ruta); mal(new Error(ruta)); };
      img.src = ruta;
    });
    cache.set(ruta, p);
  }
  return p;
}
