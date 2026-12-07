# Módulo juego

**Qué hace:** el temporizador de juego. Empezar, pausar, seguir y terminar; sumar a mano lo que te olvidaste de anotar; límites de juego para la semana y el finde; resumen de hoy y de la semana.

Es el **módulo de ejemplo** del monolito: copiá su forma para armar los demás.

## Lo que ofrece su ventanilla

| Función | Para qué |
|---|---|
| `sesionActiva(usuarioId)` | La sesión abierta, o `null`. |
| `empezar(usuarioId)` / `pausar` / `seguir` | Mueven el temporizador. Empezar dos veces no crea dos sesiones. |
| `terminar(usuarioId, nota?)` | Cierra la sesión y avisa `juego.terminado`. |
| `agregarManual(usuarioId, { inicio, fin, nota? })` | «Me olvidé de anotar». No acepta futuro ni fin antes del inicio. |
| `borrar(usuarioId, id, motivo?)` | Borra una sesión (queda en el historial común). |
| `minutosDelDia(usuarioId, 'AAAA-MM-DD')` | Minutos jugados ese día (lo que cruza la medianoche se reparte). |
| `limiteRespetado(usuarioId, fecha)` | `{ minutos, limite, respetado }`. Para el pilar «Respetar el límite de juego» del módulo **dia**. |
| `guardarLimites(usuarioId, { limiteJuegoSemana, limiteJuegoFinde, avisoJuegoPorcentaje? })` | El ⚙ de la pantalla. Mismos ajustes que Más → Ajustes (0–1440 min). El % del aviso es opcional (desde la 0.33 se cambia en Más → Alarmas); si no viene, queda el que estaba. Si uno está mal, no guarda nada. Queda en el historial. |
| `resumen(usuarioId)` | Todo lo de la pantalla: sesión, hoy, semana, estado del límite. |
| `historial(usuarioId, cantidad?)` | Últimas sesiones. |
| `conectar({ esFeriado })` | app.js le pasa `dia.esFeriado`: los feriados usan el límite de finde (juego no requiere dia, porque dia ya usa juego). |
| `importar(usuarioId, sesionesViejas)` | Trae `sesionesJuego` de una copia de la app vieja. Lo usa el módulo **copia**. |
| `exportar(usuarioId)` | Todas las sesiones con la forma que recibe `importar` (que no duplica una sesión con el mismo inicio). Lo usa **copia**. |

Todas aceptan `tx` opcional al final (transacción compartida).

## Avisos que emite (`comun/eventos.js`)

- `juego.terminado` → `{ usuarioId, sesion, minutos }`

## Datos

- tabla `sesiones_juego`: `inicio`, `fin`, `pausas` (lista de `{ desde, hasta }`, en milisegundos). Nunca se guarda un contador: los minutos salen de las marcas. Migración `002-juego.sql`.

Ajustes que usa (de `comun/ajustes.js`): `limiteJuegoSemana`, `limiteJuegoFinde`, `avisoJuegoPorcentaje` (los cambia el ⚙ de Juego y también Más → Ajustes), `zonaHoraria`.

## Archivos

- `calculo.js`: las cuentas puras (tramos, pausas, medianoche). Traído de `src/domain/juego.ts`.
- `pantallas/juego.html` + `juego.js` + `estilo.css`: la pantalla, en `/juego`. Desde la 0.24 (como la armó Navil):
  1. arriba una fila chica: ensō con los minutos de hoy contra el límite (jugando, el reloj), «Te quedan…» y los botones;
  2. la escena del shōji grande, a lo ancho (`escena.js`);
  3. «＋ Me olvidé de marcar» (desde, hasta y motivo → `POST /api/juego/manual`);
  4. una sola tarjeta «Esta semana»: línea de resumen (semana contra el límite, días en el límite de los últimos 7) y barras con sus minutos y una rayita en el límite de cada día (verde respetaste, rojo te pasaste, hoy rayado);
  5. el historial cerrado en una línea; tocándolo se abre (buscar día, corregir, borrar);
  6. el ⚙ arriba abre los límites → `PUT /api/juego/limites`, la fila «Apps que te atrapan» (`/juego/apps`, que desde la 0.33 se entra solo desde acá, ya no desde Más) y, desde la 0.42, la fila roja «🔒 Apps bloqueadas» (`/juego/bloqueadas`).

  Los avisos al % y al 100 % los programa el módulo **avisos** (`/m/avisos/programar.js`, cargado en `juego.html`) al iniciar, pausar, seguir o terminar.

## Apps bloqueadas (0.42)

Apps que **no se abren nunca**. Al abrirlas, Android pone encima la pantalla de bloqueo (video del guerrero bajo la lluvia, sello 封, intentos de hoy, desde cuándo, «Volver al inicio»).

- **Bloquear** no pide nada, pero antes hay que poner una contraseña (una sola, la elige el usuario, sin mínimo de letras).
- **Desbloquear** pide la contraseña **y** que esa app no se haya intentado abrir en 2 h. Cada app muestra su cuenta regresiva ⏳; a las 2 h aparece «Desbloquear». Cambiar la contraseña pide la actual.
- **Todo vive en Android, no en la base:** así «Empezar de cero» o pasar los datos no lo borran. La regla la decide Android (`Bloqueo.java`); la pantalla solo la muestra.
- Archivos: `pantallas/bloqueadas.html` + `bloqueadas.js` (pantalla), `pantallas/bloqueo-cuentas.js` (cuentas puras de la cuenta regresiva y los textos, con pruebas).
- Android (`android/app/src/main/java/ar/sek/app/`): `Bloqueo.java` (lista, intentos, contraseña con PBKDF2), `BloqueoActivity.java` (la pantalla de bloqueo), `VigiaServicio.java` (mira cada 0,7 s qué app pasó adelante), plugin `Sek`: `bloqueoEstado`, `bloqueoAgregar`, `bloqueoQuitar`, `bloqueoClave`, `vigiaPermiso({ cual: 'bateria' })`.
- Permisos: uso de apps y mostrar encima (los mismos de «Apps que te atrapan») y, recomendado, sin ahorro de batería. Si se quitan en Ajustes de Android o se desinstala SEK, el bloqueo se cae.
- En el navegador se puede simular Android con `window.SEK_BLOQUEO_PRUEBA(metodo, opciones)`.

## Qué módulos usa

Ninguno. Solo `comun/`. Los feriados le llegan de **dia** por `conectar` (en `app.js`).

## Pendiente (de la app vieja)

- «Mis juegos del celu» (lo cuenta Android solo): llega con el módulo **celular**.
