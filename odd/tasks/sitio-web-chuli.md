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

Aprobado el 2026-12-22: «El logo en 3D» y «App primero, Manager después». Sitio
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
