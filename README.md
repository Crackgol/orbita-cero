# Órbita Cero: Dominio Orbital — Prototipo jugable y simulador de economía

Prototipo funcional del juego **Órbita Cero: Dominio Orbital** (GDD v1.0): un juego de estrategia asíncrona de territorio y economía para móvil. Incluye una interfaz jugable en el navegador con **estación orbital 3D interactiva** (por defecto) y una **vista clásica 2D** (`classic.html`), el motor de reglas completo en JavaScript puro (sin dependencias), pruebas automatizadas y un simulador de economía de 56 días.

El repositorio incluye además un segundo prototipo jugable independiente: **VÓRTICE-7: Descenso al Cono** (`vortice.html`), un shooter 3D en primera/tercera persona con 7 pisos, misiones, jefes y mejoras. Se ejecuta en el mismo servidor estático y comparte las fuentes y Three.js de `vendor/`; sus reglas viven en `vortice/core.js` y también están cubiertas por pruebas.

> **Estado:** prototipo de una sola región, sin backend. Toda la lógica vive en `src/core/`, es determinista y serializable, y la interfaz solo envía comandos al motor, por lo que puede portarse a un servidor autoritativo sin reescribir las reglas.

---

## Cómo ejecutarlo

Requisitos: **Node.js ≥ 20** (probado con Node 24) y un navegador moderno. No hace falta `npm install`: el proyecto no tiene dependencias externas.

```bash
# 1. Servir el prototipo en http://localhost:4173
npm start
#    Otro puerto: PORT=8080 npm start
#    Órbita Cero: http://localhost:4173/  (3D) · /classic.html (2D)
#    VÓRTICE-7:   http://localhost:4173/vortice.html

# 2. Ejecutar las pruebas (55 pruebas)
npm test

# 3. Simulador de economía de 56 días por consola
npm run simulate
```

También puedes abrir `index.html` con cualquier servidor estático; `server.mjs` es un servidor mínimo incluido (solo sirve archivos del proyecto y evita salir de la carpeta). La interfaz 3D usa Three.js y las fuentes **vendorizadas** en `vendor/` (Three.js r0.187.0 y fuentes WOFF2), así que funciona sin conexión a internet.

- `http://localhost:4173/` → **estación 3D interactiva** (vista por defecto).
- `http://localhost:4173/classic.html` → **vista clásica 2D** con tablas y botones (misma lógica de juego). También se llega desde el enlace «Vista 2D» de la cabecera o desde «Más».

### Primeros pasos en la interfaz

1. Elige **facción** y **nombre de estación** en la pantalla de bienvenida.
2. En **Estación**, pulsa el área **Invernadero** (etiqueta o módulo en la escena) y sus etiquetas de edificio; construye los Cultivos Hidropónicos (primer nivel instantáneo).
3. En **Mapa**, toca un sector neutral adyacente y reclámalo: su ruta comercial se activa si tienes cupo en el Muelle.
4. En **Estación → Puente**, construye el Laboratorio e investiga una tecnología.
5. En **Flota**, revisa la simulación previa y ataca un objetivo pirata descubierto.
6. En **Más → Herramientas de prototipo**, avanza el reloj simulado (+1 h / +6 h / +24 h) para ver producción, colas y el informe de ausencia sin esperar. Esta función es solo de demo: reajusta las marcas de tiempo para que las cuentas atrás sigan siendo válidas respecto al reloj real.

**Controles en la vista 3D:** arrastra para girar la cámara alrededor de la estación o del mapa, usa la rueda / gesto de pinza para acercar y alejar, y haz clic (o toca) en módulos, etiquetas y nodos para seleccionarlos. El botón «Vista general» vuelve a la panorámica de la estación.

---

## Qué incluye el prototipo

### Interfaz 3D interactiva (vista por defecto)

La pantalla principal es una escena 3D en Three.js (renderizada con `WebGLRenderer`, viñeta y *bloom* selectivo) que se puede explorar con ratón o tacto:

- **Estación en corte isométrico sobre la Tierra**: 4 salas (Puente de mando, Corredor de emergencia, Invernadero y biolaboratorio, Hangar de carga) comunicadas por un núcleo central, con los 10 módulos construidos como maquetas 3D que cambian de nivel (luces, hologramas, andamiaje durante la obra), cúpula de escudo cuando hay escudo activo, naves de la flota sobre la plataforma del Hangar y etiquetas flotantes que se recolocan para no solaparse.
- **Vista general y enfoque por área**: la vista general muestra las etiquetas de las 4 áreas; al pulsar un área la cámara vuela hasta ella y aparecen las etiquetas de sus edificios. Pulsar una etiqueta o un módulo abre la ficha del edificio con mejora, tiempo restante, cancelación y aceleración. La cámara se puede orbitar/zoom libremente con límites por vista.
- **Mapa estelar 3D**: segunda escena 3D con los 16 nodos como cuerpos/estructuras sobre una retícula orbital, niebla de guerra (sectores «?»), rutas comerciales como tubos de luz, selección de nodo e inspector lateral con reclamar/activar ruta. En móvil las etiquetas de sectores sin explorar se reducen a iconos.
- **Flota**: vista dedicada con la plataforma del Hangar y las naves en formación; las etiquetas permiten seleccionar clase y abrir su ficha.
- **HUD de cristal**: cabecera con recursos y barras de capacidad, raíl izquierdo con contexto del área y objetivos, raíl derecho con módulos/investigación/fabricación o inspector, hoja inferior con pestañas y acciones, navegación inferior, modales (bienvenida, informe de ausencia, batalla, saqueo, reinicio) y toasts.
- **Móvil y escritorio**: los raíles se convierten en hojas deslizables y el diseño se adapta a pantallas estrechas (probado a 1440×900 y 390×844).
- Si WebGL no está disponible, se muestra un aviso con enlace a la vista clásica 2D.

La **vista clásica 2D** (`classic.html`, que carga `styles.css` + `app.js`) mantiene la misma jugabilidad con tarjetas y tablas; es la que usan las pruebas de humo de UI en Node.

### Pestañas y contenidos (ambas vistas)

| Pestaña | Contenido |
| --- | --- |
| **Estación** | 4 áreas (Puente de mando, Corredor de emergencia, Invernadero y biolaboratorio, Hangar de carga) con sus 10 edificios, cola de trabajo con cuenta atrás, cancelación con devolución del 80 %, aceleración con Cristales de Tiempo, primeros pasos (FTUE) e investigación (Puente) y fabricación de Componentes (Hangar). |
| **Mapa** | Constelación SVG de 16 nodos (estación base + 15 sectores) con niebla de guerra, tipos de nodo y producción, rutas animadas, distancia/tiempo de viaje, influencia, reclamación de sectores, activación/desactivación de rutas y progreso de control de 24 h. |
| **Flota** | Composición de la flota, Astillero con 6 clases de nave, estado de escudos y activación de escudo táctico, 3 protocolos preprogramados, simulación de ataque pirata entrante y objetivos hostiles con predicción previa y resolución de batalla. |
| **Registro** | Resumen de estadísticas, producción histórica acumulada, acceso al último informe de ausencia y registro de eventos. |
| **Más** | Mercado regional con precios dinámicos, modo vacaciones, Cristales de Tiempo y tope diario, facción, herramientas de demo (viaje temporal, guardar, reiniciar) y alcance del prototipo. |

La cabecera muestra los 5 recursos básicos con barras de capacidad, escudo/vacaciones activos, rutas usadas, Cristales de Tiempo, créditos, influencia y puntos de victoria.

### Bucle asíncrono y modo offline

- La partida se guarda en `localStorage` (`orbita-cero-save-v1`) con marca de última visita (`lastSeen`) y último tick (`lastTick`). Si el guardado es antiguo o está incompleto, `migrateState` completa los campos que falten.
- Al volver, `advanceTime(state, ahora)` resuelve el tiempo transcurrido en orden: producción acumulada por tramos, finalización de eventos programados (edificios, investigación, naves, fabricación, vacaciones) y consolidación de control territorial.
- Si has estado fuera más de 60 s se muestra el **informe de ausencia** (GDD 16.6): tiempo ausente, recursos producidos, tareas completadas, combates y botín/saqueos.
- La producción se detiene por recurso cuando el Almacén llega a su capacidad (los recursos básicos y los avanzados almacenables comparten el límite del Almacén).
- La interfaz refresca cada segundo, persiste tras cada acción y guarda periódicamente y al ocultar/cerrar la pestaña.

### Edificios y áreas

| Área | Edificios |
| --- | --- |
| Puente de mando | Consola de Mando (genera Energía y limita el nivel del resto de edificios), Sala de Comunicaciones, Laboratorio de Investigación |
| Corredor de emergencia | Compuertas Blindadas (reducción de daño), Generador de Escudos (descuento en escudos tácticos) |
| Invernadero y biolaboratorio | Cultivos Hidropónicos (Alimento, primer nivel instantáneo), Laboratorio Genético (Biomateriales) |
| Hangar de carga | Almacén (capacidad y fracción protegida), Astillero (naves), Muelle de Convoyes (rutas simultáneas) |

Reglas de construcción aplicadas: coste/tiempo crecientes por nivel (A.1/A.2), requisito de nivel de Consola (`nivel_edificio ≤ nivel_consola + 1`), una cola de construcción inicial que se amplía a dos al alcanzar la Consola de Mando nivel 5, devolución del 80 % al cancelar y primer nivel de Hidroponía instantáneo.

### Mapa, rutas e influencia

- 16 nodos: estación base, 10 sectores neutrales (asteroide, nebulosa, campo de cristal, anomalía, puesto avanzado, mercado, reliquia) y 5 hostiles piratas.
- Niebla de guerra: al empezar se ven la base y sus 4 vecinos; reclamar o capturar un nodo revela sus vecinos.
- Un sector neutral debe ser **adyacente a territorio propio** para reclamarse (coste de prototipo: 100 Metal + 30 Combustible).
- Al reclamar, la ruta se activa automáticamente si hay cupo; si no, se activa luego desde el panel del sector. Las rutas se limitan por el nivel del Muelle (+1 con la tecnología «Rutas múltiples»). En el prototipo no hay arrastre táctil para trazar rutas (GDD 9.2): se simplifica a un toque.
- Cada ruta activa produce el rendimiento del nodo (con +10 % por «Cartografía avanzada»). Tras **24 h consecutivas** con la ruta activa, el sector queda **consolidado** y aporta **+5 % de producción global** (acumulativo hasta +25 % en el prototipo). Desactivar la ruta reinicia el contador.
- La influencia sigue A.9 y se genera en puestos avanzados (10/h).

### Economía, investigación y fabricación

- Producción por edificio y ruta según A.3; multiplicadores globales por control territorial y vacaciones (×0,5); bonificaciones de facción (5 %) y de tecnologías.
- **Investigación**: 4 nodos representativos (Cartografía avanzada, Hidroponía eficiente, Blindaje reforzado, Rutas múltiples), uno a la vez, requieren Laboratorio; el Laboratorio reduce el tiempo un 2 % por nivel (máximo 50 % en el motor; la función A.2 admite hasta un 80 % de bonificación).
- **Fabricación**: 1 receta (2 Metal + 1 Cristal → 1 Componente, 600 s por unidad). Los componentes se usan en naves avanzadas y en dos tecnologías.
- **Astillero**: 6 clases (Caza, Bombardero, Crucero, Escolta, Transporte, Ingeniero) con coste, tiempo, ataque, escudo, casco y valor propios. El nivel del Astillero acelera la construcción un 2 % por nivel.
- **Mercado**: precios dinámicos por hora UTC con fluctuación determinista de ±30 % sobre el precio base, comisión del 5 % (compra más cara, venta más barata), actualización cada hora. Se comercia con Metal, Cristal, Alimento y Combustible.
- **Cristales de Tiempo**: aceleración con coste A.11 (⌈min/6⌉ × (1 + 0,15 × compras de hoy)), tope de 2.880 min/día y rendimiento decreciente; por ahora no hay tienda real, solo los Cristales iniciales.

### Combate asíncrono, escudos y saqueo

- **Batallas deterministas** con RNG `mulberry32` sembrado con hash de servidor + identificadores + momento (`battleSeed`). Hasta 3 rondas; cada ronda ambos bandos golpean simultáneamente. El daño se reparte de forma proporcional al HP actual de cada clase y las bajas se calculan por unidad (el escudo forma parte del pool de HP de cada nave y se consume antes que el casco).
- **Multiplicadores suaves piedra-papel-tijera**: Caza → Bombardero → Crucero → Caza (×1,25 / ×0,8); Escolta e Ingeniero son de apoyo.
- **Simulador previo**: 9 semillas con la misma reducción de defensa y etiqueta «Victoria probable» / «Ajustada» / «Derrota probable».
- **Ataque a sector pirata**: toda la flota ataca; si gana, captura el sector (activa ruta si hay cupo), obtiene botín y revela vecinos; si pierde, la guarnición superviviente permanece y es más débil para el siguiente intento. La flota superviviente se conserva.
- **Ataque pirata entrante (PvE)**: comprueba escudo activo → Protocolo Escudo → combate con flota + refuerzo aliado del Protocolo Refuerzo y reducción de daño (facción Guardia Ámbar + Compuertas + Blindaje, tope 50 % para el jugador). La flota perdida se descuenta. Si la estación cae, se saquea hasta el 20 % de los recursos **no protegidos** (A.10) con factor de diferencia entre 0,3 y 1,0, y se activa un escudo post-derrota de 6 h.
- **Escudos**: novato (7 días, se rompe al atacar), táctico (8/16/24 h por 40/60/80 de Cristal, con recarga de 48 h desde la activación y descuento del Generador de Escudos) y post-derrota (6 h).
- **Protocolos**: Escudo (activación automática de escudo táctico de 8 h), Refuerzo (+4 Cazas y +2 Cruceros aliados en defensa), Evacuación (+15 puntos de fracción protegida).
- **Modo vacaciones**: aviso de 12 h, producción al 50 % y duración de 7 días en la UI (el motor admite hasta 14 según GDD; cancelable mientras está programado).

### Facciones

4 facciones jugables con bonificación pasiva del 5 %: Cartógrafos del Alba, Cultivadores Verdes, Guardia Ámbar y Gremio del Hangar. En el prototipo se aplican las bonificaciones de producción (Alimento/Biomateriales) y la de defensa; las de exploración, diplomacia y capacidad de convoy quedan como bonificaciones de facción sin sistema asociado todavía.

---

## Fórmulas del GDD implementadas

Todas viven en `src/core/formulas.js` y se prueban en `tests/formulas.test.js`.

| Ref. GDD | Fórmula | Función |
| --- | --- | --- |
| A.1 | `coste(n) = coste_base × 1,55^(n−1)` con redondeo | `costForLevel` |
| A.2 | `tiempo(n) = tiempo_base × 1,48^(n−1) × (1 − bonificación)` | `timeForLevel` |
| A.3 | `prod(n) = prod_base × 1,38^(n−1)` | `productionAt` |
| A.4 | `capacidad(n) = 2.000 × 1,45^(n−1)` | `storageCapacity` |
| A.4 | `protegido = min(0,10 + 0,015 × n, 0,40)` | `protectedFraction` |
| A.6 | `tiempo = (distancia / velocidad) × modificador` | `travelTimeHours` |
| A.7 | `combustible = distancia × tamaño_flota × 0,02` | `fuelForTravel` |
| A.9 | `influencia = puestos×10 + rutas×4 + flotas×2 + tratados×3 − sabotajes×5` | `influenceValue` |
| A.10 | `botín_asedio = no_protegido × 0,20 × factor(0,3–1,0)`; `botín_convoy = carga × 0,30` | `siegeLoot`, `convoyLoot` |
| A.11 | `cristales = ⌈min/6⌉ × (1 + 0,15 × compras_hoy)`, tope 2.880 min/día | `speedupCost` |

**Nota sobre el redondeo de costes (A.1):** el GDD pide redondear a la decena más cercana, pero su tabla de ejemplo de Hidroponía muestra 155 en el nivel 2. Para reproducir la tabla, `roundCost` redondea a múltiplos de 5 por debajo de 200 y a múltiplos de 10 a partir de 200. Por eso los niveles 8 y 10 de Hidroponía dan 2.150 y 5.160 (la tabla del GDD muestra 2.130 y 5.120, redondeados a mano). Es la única discrepancia consciente con la tabla de ejemplo.

---

## Arquitectura y archivos

```text
orbita-cero/
├── index.html              # Interfaz 3D por defecto (canvas WebGL, etiquetas, raíles, hojas, modales)
├── classic.html            # Vista clásica 2D (misma lógica, estilos y app.js de la versión 2D)
├── vortice.html            # VÓRTICE-7: página del shooter 3D (HUD, overlays, controles táctiles)
├── styles.css              # Estilos base móvil primero, espacio profundo y paleta por área
├── styles3d.css            # Capa visual de la interfaz 3D (HUD de cristal, etiquetas 3D, hojas, responsive)
├── vortice/
│   ├── core.js             # Reglas puras y deterministas de VÓRTICE-7 (sin DOM ni Three.js)
│   ├── scene.js            # Render (stage + bloom), objetivos, colmenas, recogibles y efectos
│   ├── three-helpers.js    # Utilidades de Three.js y materiales compartidos
│   ├── models.js           # Modelos del astronauta, araña, Pinzatento y los 7 jefes
│   ├── world.js            # Mundos temáticos de los 7 pisos (bucle, luces, partículas, obstáculos)
│   ├── world-props.js      # Props reutilizables: cajas, consolas, tanques, cristales, hornos, ventanales…
│   ├── ui.js               # HUD, radar, avisos, overlays, banco de mejoras
│   ├── main.js             # Bucle de juego, entrada, combate, IA, misiones, guardado
│   └── styles.css          # Estilos del HUD y overlays de VÓRTICE-7
├── app.js                  # Lógica de la vista clásica 2D (render, acciones, persistencia, modales)
├── app3d.js                # Lógica de la interfaz 3D (puente con el motor, HUD, etiquetas, acciones, modales)
├── server.mjs              # Servidor estático mínimo (Node, sin dependencias; MIME para woff2/wasm)
├── package.json            # Scripts test / simulate / start / dev
├── src/core/
│   ├── formulas.js         # Apéndice A + curva de progresión 8.7
│   ├── data.js             # Recursos, facciones, áreas, edificios, receta, tecnologías, naves, mapa, nodos y constantes
│   ├── rng.js              # mulberry32 + hash determinista
│   ├── combat.js           # Batalla de 3 rondas, multiplicadores de clase, predicción, utilidades de flota
│   ├── engine.js           # Estado, economía, cola de eventos, edificios, mapa, escudo, mercado, combate, informe
│   └── persistence.js      # Guardado, carga, migración y borrado (localStorage inyectable)
├── src3d/
│   ├── main3d.js           # Renderer, composer + bloom, cámara orbital con tweens, raycast y etiquetas (colocación anticolisión)
│   ├── station.js          # Escena de la estación: 4 salas, red central, Tierra, escudo, naves, anclas y presets de cámara
│   ├── map3d.js            # Escena del mapa estelar: nodos, rutas, niebla de guerra, selección
│   ├── helpers.js          # Tierra (superficie, nubes, atmósfera), luces espaciales, campo de estrellas, nebulosa, niebla
│   ├── textures.js         # Texturas procedurales (Tierra, nubes, nebulosa, retícula, resplandores)
│   ├── stationEnv.js       # Entorno de la estación (suelo, marcos, conductos, luces de sala)
│   ├── buildingsBridge.js  # Módulos 3D del Puente de mando
│   ├── buildingsCorridor.js# Módulos 3D del Corredor de emergencia
│   ├── buildingsGreen.js   # Módulos 3D del Invernadero y biolaboratorio
│   ├── buildingsHangar.js  # Módulos 3D del Hangar de carga
│   ├── props.js            # Props y detalles (cajas, antenas, hologramas, andamiaje)
│   └── ships.js            # Modelos 3D de las 6 clases de nave y formación de flota
├── vendor/
│   ├── three/              # Three.js r0.187.0 (módulo ES + addons: OrbitControls, EffectComposer, UnrealBloomPass…)
│   └── fonts/              # Fuentes WOFF2 autoalojadas (sin peticiones externas)
├── scripts/
│   ├── simulate.mjs        # Simulador de economía de 56 días con política de jugador activo
│   ├── e2e-3d.mjs          # Prueba e2e opcional de la UI 3D de Órbita Cero (requiere playwright-core)
│   └── e2e-vortice.mjs     # Prueba e2e opcional de VÓRTICE-7 en Chromium (requiere playwright-core)
└── tests/
    ├── formulas.test.js    # Fórmulas A.1–A.11
    ├── combat.test.js      # Determinismo, clases, predicción, utilidades
    ├── engine.test.js      # Economía, cola, mapa, rutas, investigación, naves, escudos, mercado, persistencia…
    ├── ui-smoke.test.js    # Prueba de humo de la interfaz 2D con DOM simulado
    └── vortice.test.js     # Reglas de VÓRTICE-7: combate, escudo, misiones, jefes, mejoras, guardado
```

### Diseño del motor

- **Estado plano y serializable**: `state = { version, createdAt, lastTick, lastSeen, meta, faction, resources, buildings, fleet, sectors, events, research, shield, protocols, vacation, speedups, stats, log, activity, lastReport, nextEventId }`. No hay clases ni referencias circulares: `JSON.stringify(state)` es un guardado válido.
- **Comandos puros sobre el estado**: `startUpgrade`, `cancelUpgrade`, `applySpeedup`, `startResearch`, `craft`, `buildShips`, `claimSector`, `toggleRoute`, `attackSector`, `simulateIncomingRaid`, `activateTacticalShield`, `setProtocol`, `scheduleVacation`, `sellResource`, `buyResource`… Cada comando llama primero a `advanceTime(state, now)` para no perder producción ni eventos pendientes, valida y lanza `Error` con un mensaje en español si no procede. La UI captura el error y lo muestra como toast.
- **Eventos, no simulación continua (GDD 13.2)**: las tareas son eventos con `finishAt`; `advanceTime` los resuelve en orden cronológico entre el último tick y `now`, tramo a tramo, aplicando la producción vigente en cada tramo. Un avance de tiempo grande con varios eventos intermedios es exacto.
- **Determinismo**: sin `Math.random()`; los precios del mercado usan un hash por hora UTC y recurso, y las batallas usan `battleSeed(...)` + `mulberry32`.
- **Informe de ausencia**: la actividad se acumula en `state.activity` (producción, eventos, batallas, botín) y `consumeReport(state, now)` la convierte en el último informe y la reinicia; así el mismo tiempo offline no se cuenta dos veces al guardar.
- **Listo para servidor**: la UI no calcula reglas de juego; solo formatea y pinta resultados del motor. Para un backend autoritativo bastaría ejecutar los mismos comandos en el servidor y sincronizar el estado.

---

## Pruebas

```bash
npm test
# ℹ tests 55 · pass 55 · fail 0
```

- **`formulas.test.js`**: reproduce la escalera de Hidroponía, tiempos con bonificación, producción, almacén y protección, viaje/combustible, influencia, botín de asedio y convoy, coste de aceleradores y curva GDD.
- **`combat.test.js`**: multiplicadores de clase, determinismo con la misma semilla, superioridad abrumadora, empate favorable al defensor, efecto de la reducción de defensa, etiquetas de predicción y utilidades de flota.
- **`engine.test.js`** (26 pruebas): partida nueva, Hidroponía instantánea, mejora programada, cola y cancelación, prerrequisitos, tope de almacén, avance con eventos intermedios, reclamación/rutas/cupo, sectores hostiles, control a 24 h, influencia, investigación, fabricación y astillero, aceleración y tope diario, mercado, escudo de novato, escudo táctico y recarga, Protocolo Escudo, saqueo A.10 y escudo post-derrota, refuerzo, asedio y captura pirata, derrota, vacaciones, facciones, informe de ausencia y persistencia/migración.
- **`ui-smoke.test.js`**: ejecuta `app.js` en Node con un DOM simulado y recorre onboarding, todas las pestañas y áreas, mejora + aceleración, mercado, reclamo en mapa, protocolo, ataque entrante, viaje temporal, Hangar/Astillero, investigación, ataque pirata con modal de batalla, vacaciones y reinicio.
- **`vortice.test.js`** (13 pruebas): núcleo de VÓRTICE-7 (pistola, granada, escudo, misiones, jefes, mejoras, relojes de aparición, muerte/ascensor/victoria y guardado). Ver la sección de VÓRTICE-7 para el detalle.

> La interfaz 2D se prueba con el smoke test de DOM simulado (`npm test`) y la interfaz 3D se validó con Chromium sin cabeza (capturas de escritorio y móvil de todas las vistas y modales). El script opcional `scripts/e2e-3d.mjs` recorre en un navegador real el flujo de bienvenida, mejora de edificio, reclamo de sector, construcción de una nave y viaje temporal; requiere instalar `playwright-core` aparte (no es dependencia del proyecto):
>
> ```bash
> npm i -D playwright-core && npx playwright install chromium-headless-shell
> npm start &   # o deja BASE_URL apuntando a un servidor ya levantado
> node scripts/e2e-3d.mjs
> ```
>
> En entornos sin fuentes de emoji instaladas (como el Chromium headless usado en desarrollo) los iconos emoji se ven como recuadros; en un navegador normal se renderizan con la fuente del sistema.

---

## Simulador de economía (56 días)

`npm run simulate` ejecuta una política de jugador activo sobre el **motor real** (sin atajos) con decisiones cada 15 minutos simulados:

1. Investiga la siguiente tecnología disponible y fabrica los Componentes que necesite.
2. Gestiona las rutas del Muelle asignando cupos por tipo de recurso (Metal, Cristal, Combustible, Alimento…) y priorizando Metal en los cupos extra.
3. Vende excedentes de Cristal/Alimento/Combustible en el mercado y compra Metal cuando escasea.
4. Mejora el edificio más prioritario que pueda pagar (Consola, Hidroponía, Almacén, Muelle, Laboratorio Genético, Laboratorio, Astillero…), con bonus para el Muelle si hay rutas llenas y para el Almacén si algún recurso se acerca al tope.
5. Reclama sectores neutrales adyacentes.
6. Ataca sectores piratas descubiertos solo si la simulación previa es «Victoria probable».
7. Repone Cazas en el Astillero con el excedente claro de recursos.

Salida real (día 56 = final de temporada de 8 semanas):

```text
ÓRBITA CERO · Simulador de economía (56 días, jugador activo)
Política: investigar · gestionar rutas por recurso · mejorar edificios · reclamar sectores
          neutros · usar el mercado para comprar Metal · atacar piratas favorables · reponer flota.

Día | Nivel Consola | Prod/h sim. | Objetivo GDD (nivel / prod/h) | Sectores | Rutas | Tecnologías | Almacén
----+---------------+-------------+-------------------------------+----------+-------+-------------+--------
  1 |             2 |         199 |                    3 /    300 |       13 |     3 |           4 |       1
  2 |             3 |         276 |                             — |       13 |     4 |           4 |       2
  3 |             3 |         301 |                    6 /    900 |       14 |     5 |           4 |       3
  5 |             5 |         433 |                             — |       15 |     5 |           4 |       5
  7 |             5 |         479 |                   10 /   2500 |       15 |     6 |           4 |       6
 14 |             7 |         853 |                   15 /   7000 |       15 |     8 |           4 |       7
 30 |             9 |        1454 |                   22 /  20000 |       15 |    10 |           4 |      10
 56 |            11 |        2538 |                   30 /  55000 |       15 |    13 |           4 |      12

Resultado día 56: Consola nivel 11 (objetivo GDD 30), 2538/h (objetivo GDD 55.000/h), 15 sectores, 13 rutas activas, 4/4 tecnologías.
```

**Lectura:** con las tablas actuales el prototipo no alcanza la curva objetivo del GDD (Consola 30 y 55.000/h el día 56). El desfase es una conclusión útil del simulador, no un error de ejecución: el prototipo tiene una sola cola de construcción, 15 sectores en vez de 20, solo 4 nodos de investigación y ninguno con multiplicadores de producción, no gasta aceleradores y parte de costes/tiempos base supuestos. La curva del GDD (sección 8.7) parece un objetivo de diseño a largo plazo; este simulador sirve precisamente para calibrar costes, tiempos base, rendimientos de nodos y bonificaciones de tecnología antes de fijar las tablas de balance. La salida es determinista: ejecutarlo de nuevo da los mismos números.

---

## VÓRTICE-7: Descenso al Cono (segundo prototipo)

`vortice.html` es un **shooter 3D jugable en primera o tercera persona** construido sobre el GDD de *VÓRTICE-7: Descenso al Cono* (GDD v1.0 + ampliación v1.1). No comparte estado con Órbita Cero: es un prototipo independiente en el mismo repositorio, servido por el mismo `server.mjs` y con Three.js y fuentes de `vendor/`.

**Cómo jugar:** abre `http://localhost:4173/vortice.html`, elige dificultad y cámara, y pulsa **Comenzar descenso**. El objetivo es bajar los 7 pisos del Cono, completar la misión principal de cada piso, derrotar a su jefe y usar el ascensor.

| Piso | Nombre | Jefe |
| --- | --- | --- |
| 1 | Puerta de servicio | Cerbero Xeno-Guardián |
| 2 | Invernadero contaminado | Hidra de Esporas |
| 3 | Laberinto de cristal | Minotauro de Cristal |
| 4 | Ruinas de observación | Gorgona del Vacío |
| 5 | Hangar de fundición | Quimera Estelar |
| 6 | Cámaras inundadas | Leviatán de las Profundidades |
| 7 | El núcleo | Ouroboros, Serpiente del Vacío |

### Controles

| Acción | Teclado / ratón | Táctil |
| --- | --- | --- |
| Mover | `WASD` / flechas | Joystick izquierdo |
| Mirar | Ratón (clic para capturar; arrastrar si no hay pointer lock) | Zona derecha |
| Disparar | Clic izquierdo | Botón FUEGO |
| Escudo / parada | Mantener clic derecho | Botón ESCUDO |
| Recargar | `R` | Botón RECARGA |
| Granada | `G` | Botón GRANADA |
| Botiquín | `H` o `Q` (canal de 2 s) | Botón BOTIQUÍN |
| Esquivar | `Space` | Botón ESQUIVA |
| Interactuar / mantener | `E` | Botón USAR |
| Correr | `Shift` | Joystick al máximo |
| Cámara 1P/3P | `C` | Ajustes de pausa |
| Pausa / mejoras | `Esc` | Botón de pausa |

### Qué incluye

- **7 pisos** con arena, estética y dificultad propias **inspiradas en el arte conceptual**: estación orbital de acero y cian (1), invernadero con domo y enredaderas (2), caverna de cristales con láseres y dron Lumen (3), observatorio con ventanales al espacio, antenas y burbuja de 5 m (4), fundición con lava, hornos humeantes y plasma (5), cámaras inundadas con cascadas, bombas y coral bioluminiscente (6) y cámara compacta del núcleo en alerta roja (7). El ascensor solo se activa tras derrotar al jefe.
- **3 armas y una línea de supervivencia**: pistola láser (cargador de **30 cartuchos**: 1–18 fríos a 0,4 s, 19–29 recalentados a 0,67 s, el 30.º bloquea 3 s y recarga; reserva base 90; modo emergencia sin reserva), granada de pulso (área + aturdimiento), escudo (capacidad, parada y rotura) y armadura (PV y botiquines). Cada línea tiene **7 niveles** que se compran con chatarra en el banco del **cuarto seguro**.
- **Misiones**: 7 principales (una por piso, con fragmentos de la llave) y 5 opcionales (nidos/colmenas destructibles, balizas de escolta, antenas, rescate de Nara, drenaje). Las opcionales se pueden ignorar, pero dan chatarra, munición o botiquines.
- **Enemigos comunes** (araña y Pinzatento) con relojes de aparición: **solo 2 arañas cada 1,3 min (78 s)**, un Pinzatento solitario cada 5:00 y una pareja cada 15:00 (la pareja sustituye al solitario cuando coinciden). Aviso 5 s antes, topes por tipo y pausa en el cuarto seguro y durante el jefe.
- **Colmenas destructibles** (120 PV): al destruirlas liberan **10 arañas** de golpe alrededor. En el piso 1 las 3 colmenas de la misión opcional M2 hacen ese papel; en los pisos 2–7 (y en el piso 1 si M2 ya está hecha) aparecen 2 colmenas neutrales. Las colmenas no paren arañas periódicamente.
- **7 jefes** con fases, golpes ligeros/pesados, proyectiles, tentáculos, anillos o haces, y recompensa de Núcleo Xeno que desbloquea el siguiente nivel de mejoras. Cada uno tiene modelo propio: Cerbero (sabueso cibernético de 3 cabezas), Hidra (planta de cabezas serpiente), Minotauro de cristal, Gorgona flotante de un ojo, Quimera (león, cabra y serpiente), Leviatán marino y Ouroboros enroscado.
- **Cuarto seguro** con banco de mejoras, curación y guardado; **ascensor** al completar la misión principal y el jefe; **muerte y reaparición** en el cuarto seguro conservando el progreso del piso; **guardado automático** en `localStorage` (`vortice7-save-v1`) con opción de continuar.
- **HUD**: PV, escudo, munición, granadas, botiquines, chatarra, objetivo, relojes de aparición, radar, daño direccional, hitmarker, avisos y brújula al objetivo.
- **Dificultades** Explorador / Normal / Veterano / Pesadilla, con escalado de PV, daño, chatarra y relojes. Tras 3 muertes en un piso se ofrece la asistencia Explorador.
- **Audio sintetizado** con WebAudio (sin archivos externos) y opción de silencio.

### Decisiones y simplificaciones

- El **núcleo de reglas** (`vortice/core.js`) es puro, determinista y serializable; la escena (`scene.js`), la interfaz (`ui.js`) y el bucle (`main.js`) solo lo consumen. Las pruebas de `tests/vortice.test.js` cubren ese núcleo sin navegador.
- La **geometría y los modelos son procedurales** (cápsulas, conos, toros y cajas con materiales emisivos); no hay arte final ni animaciones esqueléticas. Los personajes siguen el arte conceptual: astronauta blanco/gris con visor cian, mochila luminosa y escudo de energía; araña arácnida azul oscuro con patas largas y marcas cian; Pinzatento crustáceo rojizo con pinzas, tentáculos y ojos azules; y los 7 jefes con silueta, color y puntos débiles propios.
- La **pistola** usa cargador de 30 cartuchos con reserva inicial de 90 (hasta 110 con las mejoras de pistola de nivel 4+); el bloqueo del 30.º disparo recarga automáticamente 30 si hay reserva. Si la reserva se agota, se activa el modo emergencia (60 % de daño).
- Las **colmenas** son la única fuente de arañas además de la oleada periódica de 2 cada 78 s; destruirlas hace estallar 10 arañas a la vez y puede desbordar el tope de arañas vivas (30).
- Las **arenas** usan un radio de `round(radio_GDD × 0,5)` para que quepan en pantalla y sean legibles en móvil; las distancias de aparición son relativas al jugador.
- Las misiones son **interacciones de mantener `E`** (1,15–1,5 s) con escolta/defensa simulada por oleadas y temporizadores, no cinemáticas ni diálogos ramificados. El rescate de Nara y las decisiones narrativas se resuelven como objetivo + recompensa.
- El **cuarto seguro** pausa los relojes de aparición y cura al entrar; el banco de mejoras solo está disponible allí. La partida se guarda al entrar/salir de piso, al mejorar y cada pocos segundos.
- El **modo tercera persona** es una cámara de seguimiento con hombro, sin animaciones de cuerpo completo; en primera persona se ve la pistola con retroceso y balanceo.
- El **modo demo** del GDD (relojes acelerados) no se expone en la interfaz: el prototipo usa los tiempos reales del GDD y la dificultad Explorador para sesiones cortas.

### Pruebas de VÓRTICE-7

`tests/vortice.test.js` añade **13 pruebas** al `npm test` (55 en total):

- creación de partida y derivados (PV, escudo, reserva, botiquines);
- ciclo de la pistola: disparo, sobrecalentamiento, bloqueo y recarga;
- granada: daño de área, aturdimiento, cadencia y munición;
- escudo: capacidad, golpe frontal, parada (parry) y rotura;
- misiones: progreso principal/opcional, recompensas y estado;
- jefes: estadísticas por piso/dificultad, fases y derrota con Núcleo Xeno;
- mejoras: desbloqueo por jefe, coste, compra y topes;
- relojes de aparición: oleadas de 2 arañas cada 78 s, Pinzatentos solitarios/pareja, prioridad, avisos y topes; constantes de colmena (10 arañas, 120 PV, 2 por piso);
- muerte, reaparición, ascensor y victoria;
- guardado/carga y migración del estado.

> Además, `scripts/e2e-vortice.mjs` recorre en un navegador real (Chromium con Playwright) el flujo completo: título y ayuda, inicio de partida, movimiento, disparo y recarga (cargador de 30), destrucción de una colmena con estallido de 10 arañas, misión principal, compuerta y jefe del piso 1, ascensor, cámara 3P, pausa y mejora en el cuarto seguro, muerte y reaparición, guardado/continuar y victoria contra Ouroboros. Durante las esperas desactiva el render WebGL para no depender de la GPU y volver a activarlo solo para las capturas opcionales (`SHOTS_DIR=...`). No forma parte de `npm test`:
>
> ```bash
> npm i -D playwright-core && npx playwright install chromium-headless-shell
> npm start &
> node scripts/e2e-vortice.mjs
> # Variables: BASE_URL, CHROME_PATH, SHOTS_DIR, E2E_VIEWPORT=960x600
> ```

---

## Supuestos y decisiones del prototipo de Órbita Cero

Valores que el GDD no concreta o que se simplificaron para tener un prototipo jugable y verificable:

- **Mapa de 15 sectores + base** (16 nodos) en una sola región, en lugar de los 20 sectores del MVP del GDD, para que el mapa sea legible en pantalla móvil. Hay 10 nodos neutrales y 5 piratas.
- **Costes, tiempos base, producción base y estadísticas** de edificios, naves, tecnologías, guarniciones piratas, botines y recompensas de ataque entrante son supuestos de prototipo (ver `src/core/data.js`). Las fórmulas de escalado sí son las del Apéndice A.
- **Redondeo de costes** mixto (múltiplos de 5 por debajo de 200, de 10 a partir de 200) para reproducir la tabla de ejemplo de Hidroponía (ver nota en Fórmulas).
- **Reclamar sector** cuesta 100 Metal + 30 Combustible y exige adyacencia con territorio propio; el GDD describe el flujo táctil, pero no fija el coste.
- **Rutas**: se activan automáticamente al reclamar si hay cupo, o con un botón en el panel del sector. No hay arrastre táctil ni convoyes físicos. `convoyLoot` (A.10) está implementado y probado como fórmula, pero la intercepción de convoyes no forma parte de la jugabilidad del prototipo.
- **Control territorial**: +5 % global por sector consolidado, con tope de +25 % en el prototipo (5 sectores).
- **Energía**: la produce la Consola de Mando (30/h base × 1,38^(n−1)); el resto de edificios no consume Energía como sumidero en esta versión.
- **Escudos y HP**: el escudo de cada nave se suma a su pool de HP y se consume antes que el casco. El escudo de novato cubre 7 días, el táctico dura 8/16/24 h (40/60/80 de Cristal, según `TACTICAL_SHIELD_CRYSTAL_COST`) con recarga de 48 h y el post-derrota 6 h.
- **Ataque a sector pirata**: es instantáneo (se resuelve con batalla de 3 rondas y se conserva la flota superviviente), no hay viaje ni regreso modelados. El ataque rompe el escudo de novato.
- **Ataque pirata entrante**: es una simulación bajo demanda (botón «Simular ataque pirata entrante»), no un planificador temporal con hora de llegada. La fuerza pirata escala con la antigüedad de la cuenta y el número de intentos (1–8).
- **Tecnología**: 4 nodos (Comando, Biología, Defensa, Logística) en vez del árbol completo; sin comandante ni habilidades.
- **Facciones**: se aplican solo las bonificaciones de producción y defensa; las de exploración, diplomacia y convoy no tienen sistema asociado.
- **Mercado**: precios por hora UTC con fluctuación determinista ±30 % y comisión del 5 %; no hay evento de guerra que amplíe la fluctuación.
- **Persistencia**: `localStorage` del navegador. El servidor incluido es solo estático; no hay cuentas, backend, antifraude ni reloj de servidor real. El viaje temporal (+1/+6/+24 h) es una herramienta de demo.
- **Informe de ausencia**: se muestra al volver tras más de 60 s; no hay notificaciones push ni centro de notificaciones.
- **Fuera del prototipo**: alianzas, tratados, reputación diplomática, Senado, guerra de alianzas, chat, misiones diarias/semanales, pase de temporada, tienda real, anuncios, comandante, eventos en vivo, audio y arte final.

---

## Cobertura del GDD de Órbita Cero (resumen)

| GDD | Estado en el prototipo |
| --- | --- |
| 5.3 Facciones | 4 facciones con bonificación del 5 % (producción/defensa aplicadas) |
| 6. Mapa y territorio | 1 región, 16 nodos, 7 tipos de nodo, niebla, reclamación, consolidación a 24 h, influencia A.9 |
| 7. Estación | 4 áreas, 10 edificios, reglas de construcción, cola, requisitos, cancelación |
| 8. Economía | Recursos básicos/avanzados, producción A.3, almacén A.4, cadena de Componentes, mercado 8.6, curva 8.7 comparada en el simulador |
| 9. Rutas | Rutas activas por cupo, producción, control, influencia; sin convoyes físicos ni interceptación |
| 10. Combate | 3 rondas deterministas, 6 clases, contraataque por clase, simulador previo 9 semillas, escudos, protocolos, saqueo A.10, asedio/captura pirata |
| 10.6 Vacaciones | Programación con aviso de 12 h, producción al 50 %, 7 días |
| 12. Progresión | Niveles de edificios, 4 tecnologías, Laboratorio acelera investigación, Astillero acelera naves |
| 13. Tiempo asíncrono | Eventos programados, resolución diferida por tramos, modo offline, reloj inyectable |
| 14. Notificaciones | Toasts en vivo y registro; sin push |
| 16. UX/UI | HUD de recursos, 5 pestañas, 4 áreas, cola visible, simulador previo, informe de ausencia |
| 17. FTUE | Onboarding con facción/nombre y 4 objetivos iniciales |
| 18–20. Arte/audio/monetización | Paleta y estilo CSS por área; sin audio, tienda ni anuncios |
| 21–22. Arquitectura/seguridad | Núcleo determinista y serializable separado de la UI, persistencia local; sin servidor autoritativo |

---

## Próximos pasos sugeridos

1. **Calibrar balance con el simulador**: ajustar costes/tiempos base, rendimientos de nodos y bonificaciones de tecnología para acercar la curva del día 56 al objetivo del GDD (o decidir una curva objetivo propia).
2. **Backend autoritativo**: portar `src/core/` a un servidor (Node o similar) con reloj de servidor, comandos validados y sincronización por eventos; el cliente pasaría a ser solo presentación.
3. **Completar sistemas del GDD**: 20 sectores y más regiones, convoyes e interceptación, planificador de ataques entrantes con hora de llegada, árbol tecnológico completo, comandante, alianzas/tratados/Senado, misiones y pase de temporada.
4. **Tienda y anuncios** con las reglas de GDD 20 (nada de ventajas exclusivas de pago) y notificaciones push.
5. **Pruebas en navegador real** (móvil y escritorio), accesibilidad y pulido visual/animaciones.
