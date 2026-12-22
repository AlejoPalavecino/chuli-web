# Feature: Sitio web de Chuli

- **Spec:** #especificacion
- **Design:** #diseno-tecnico
- **Approval:** approved
- **Trace mode:** requirements-v1

## Especificacion

- **REQ-001:** Una persona que no conoce Chuli entiende qué es, sus tres piezas y cómo trabaja.
- **REQ-002:** Puede girar un modelo 3D de la PC y recorrer en su pantalla las siete vistas de la app con capturas reales.
- **REQ-003:** Descarga la app para Windows x64, Linux x64 o macOS ARM64 desde la release oficial, con tamaño, SHA-256, requisitos y aviso de app sin firmar.
- **REQ-004:** Después de la app encuentra cómo instalar el Manager y el perfil.
- **REQ-005:** Cada espera real (escena 3D, captura, consulta de la release, descarga, copia) muestra su estado y cómo sigue si falla.
- **REQ-006:** Funciona con teclado, a 375 px, con movimiento reducido y sin WebGL.

Se excluyen publicar el sitio, analítica e idiomas adicionales. El repositorio de Chuli no se modifica.

## Diseno tecnico

Rediseño elegido el 2026-12-22: «Habitación en 3D», porque no convencían los
colores y el fondo, la PC y el logo en 3D, ni las letras y los textos. Se
trabaja en `feat/habitacion-3d`; la portada se aprueba antes de rehacer el
resto y publicar necesita otra autorización.

Primera versión, aprobada el 2026-12-22: «El logo en 3D» y «App primero, Manager después». Sitio
estático con Vite, TypeScript y Three.js. Una escena fija con la PC del logo en
acabado pixel art; el scroll la desarma en Perfil, Manager y App, entra al
monitor y termina en la disketera. Los datos de la release salen de la API de
GitHub, con la 3.0.0 incluida como respaldo.

## Tasks

### TASK-001 — Capturar las siete vistas de la app real
- **State:** DONE
- **Depends on:** none
- **Owner:** orchestrator
- **Requirements:** REQ-002
- **Verification:** inspección visual de public/capturas
- **Acceptance:** Siete capturas de la app 3.0.0 con datos del repositorio o de demostración declarados, sin rutas personales.
- **Evidence:** siete capturas revisadas a la vista el 2026-12-22; el texto de cada página se buscó por rutas personales sin resultados
- **Blocker:** none

### TASK-002 — Recorrer la PC en 3D
- **State:** DONE
- **Depends on:** TASK-001
- **Owner:** orchestrator
- **Requirements:** REQ-002, REQ-005, REQ-006
- **Verification:** recorrido en navegador real
- **Acceptance:** La PC gira, se desarma con el scroll y muestra la vista elegida; sin WebGL se ven las capturas.
- **Evidence:** Chrome 1440x900 sobre dist: teclas 3D, giro, pestañas, captura caída y sin WebGL correctos; 145 fps al bajar en este equipo
- **Blocker:** none

### TASK-003 — Entender Chuli y descargar la app
- **State:** DONE
- **Depends on:** TASK-002
- **Owner:** orchestrator
- **Requirements:** REQ-001, REQ-003, REQ-004, REQ-005
- **Verification:** npm run verificar
- **Acceptance:** Los enlaces responden y coinciden con SHA256SUMS; sin API se usa la 3.0.0 incluida.
- **Evidence:** npm run verificar: 9 de 9 archivos con tamaño y SHA-256 correctos; descarga y respaldo sin API probados sobre dist
- **Blocker:** none

### TASK-004 — Usar el sitio con teclado, celular y movimiento reducido
- **State:** DONE
- **Depends on:** TASK-003
- **Owner:** orchestrator
- **Requirements:** REQ-006
- **Verification:** recorrido en navegador a 375 px y con teclado
- **Acceptance:** Recorrido completo a 375 px y con teclado, sin desborde horizontal ni errores de consola.
- **Evidence:** Chrome a 375, 820, 1440 y 1920 px sin desborde; teclado y movimiento reducido correctos. Sin probar en teléfonos reales, Safari ni Firefox
- **Blocker:** none

### TASK-005 — Ver la portada como una habitación de los 90
- **State:** DONE
- **Depends on:** TASK-004
- **Owner:** orchestrator
- **Requirements:** REQ-002, REQ-006
- **Verification:** capturas de la portada en computadora y celular
- **Acceptance:** La persona usuaria aprueba el acabado, las letras y los colores de la portada.
- **Evidence:** la persona usuaria eligió la versión lisa el 2026-12-22 («Seguí con la lisa»)
- **Blocker:** none

### TASK-006 — Recorrer el resto de la página dentro de la habitación
- **State:** DONE
- **Depends on:** TASK-005
- **Owner:** orchestrator
- **Requirements:** REQ-001, REQ-002, REQ-003, REQ-004, REQ-005, REQ-006
- **Verification:** suite de navegador sobre dist y npm run verificar
- **Acceptance:** Todas las secciones usan el diseño aprobado; en celular ningún texto queda sobre la PC; siguen los datos de descarga, el aviso de app sin firmar y la nota de demostración.
- **Evidence:** suite de navegador sobre dist 17 de 17 con la API de GitHub simulada (con la real, el único error fue un 403 por el límite de consultas agotado por las pruebas; la página usó su respaldo); 9 de 9 descargas verificadas; 375 a 1920 px sin desborde ni papel cortado; contraste mínimo medido 9,9:1 (a 1100 y 1440 px) en las secciones sobre la escena; Intel UHD con más de 70 fps a 1920x1080. Sin probar en teléfonos reales, Safari ni Firefox
- **Blocker:** none

### TASK-007 — Moverse por la página con fluidez y ver la descarga en el monitor
- **State:** DONE
- **Depends on:** TASK-006
- **Owner:** orchestrator
- **Requirements:** REQ-001, REQ-002, REQ-003, REQ-004
- **Verification:** suite de navegador sobre dist, medición de cuadros en Intel UHD y capturas de 375 a 1920 px
- **Acceptance:** La cámara descansa en cada sección y viaja sin saltos entre una y otra; la app se ve más grande y su captura ampliada entra sin desplazar; la hoja sale de la impresora 3D; al descargar hay un primer plano del monitor que se puede cortar con cualquier gesto y termina en la sección de descarga.
- **Evidence:** 21 de 21 pruebas con la API de GitHub simulada; Intel UHD con 116 fps o más a 1440x900 y 74 o más a 1920x1080 al bajar, girar, imprimir y descargar; sin desborde de 375 a 1920 px; contraste mínimo medido 7,1:1. La persona usuaria confirmó el 2026-12-22 que la cámara se siente bien. Publicado en dd5c13f, con 21 de 21 pruebas sobre el sitio en línea. Sin probar en teléfonos reales, Safari ni Firefox
- **Blocker:** none
