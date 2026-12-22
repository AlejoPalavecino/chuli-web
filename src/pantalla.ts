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
