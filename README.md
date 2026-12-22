# Sitio web de Chuli

Página de presentación y descarga de [Chuli](https://github.com/AlejoPalavecino/codex-engineering-harness). Es un sitio estático hecho con Vite, TypeScript y Three.js.

## Usarlo

| Quiero… | Comando |
| --- | --- |
| Trabajar en la página | `npm install` y `npm run dev` |
| Generar el sitio | `npm run build` (queda en `dist/`) |
| Ver el sitio generado | `npm run preview` |
| Comprobar las descargas incluidas | `npm run verificar` |

## Publicarlo

Cada push a `main` compila y publica el sitio en GitHub Pages con `.github/workflows/publicar.yml`. La primera vez hay que elegir **GitHub Actions** como origen en Settings → Pages del repositorio. También se puede volver a publicar a mano desde la pestaña Actions.

Las rutas son relativas: el contenido de `dist/` funciona en la raíz de un dominio o en una subcarpeta de cualquier hosting estático.

## Cuando salga una versión nueva de Chuli

La página consulta la última release en GitHub y actualiza sola los enlaces, tamaños y SHA-256. Si la consulta falla, usa `src/release-respaldo.json`. Conviene renovar ese archivo y las URL de `index.html`, que sirven a quien navega sin JavaScript. Después corré `npm run verificar`.

La actualización automática espera los nombres actuales: `chuli-app_v<versión>_<windows|linux|darwin>_…`.

## Dónde está cada cosa

| Archivo | Qué hace |
| --- | --- |
| `index.html` | Contenido y textos |
| `src/estilos.css` | Colores, tipografía, teclas y animaciones de espera |
| `src/cuarto.ts` | Habitación: pared, ventana, escritorio, lámpara, impresora y luces |
| `src/papel.ts` | Hoja 3D que sale de la impresora |
| `src/pc.ts` | Geometría de la PC, el letrero y el disquete |
| `src/escena.ts` | Encuadres de cámara, scroll, interacción y fluidez |
| `src/pantalla.ts` | Lo que se ve en el monitor |
| `src/release.ts` | Consulta a GitHub y detección del sistema |
| `src/impresora.ts` | Rutas de trabajo en papel continuo |
| `public/capturas/` | Las siete vistas de Chuli App 3.0.0 |

## Rendimiento de la escena

Se dibuja sólo cuando algo cambia. Si el equipo no llega, baja la resolución mientras hay movimiento y la recupera al quedar quieta. Al sumar luces u objetos, medí con una placa integrada: en una dedicada los problemas no se notan.

## Sobre las capturas

Son de la app 3.0.0 leyendo el repositorio de Chuli en una copia temporal; las rutas personales se reemplazaron por `~/proyectos`. En esa copia se agregaron cuatro ADR y un diagrama con texto de `docs/specs/chuli-app-v3.md`, dos etapas de entornos (`integrado`, última etiqueta, y `publicado`, `v3*`) y una sesión de terminal con el tablero de este sitio. La vista GitHub muestra el proyecto público `wailsapp/wails`, porque Chuli no tenía PR abiertos.
