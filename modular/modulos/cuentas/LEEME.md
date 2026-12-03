# Módulo cuentas

**Qué hace:** la pantalla **Más**: la lista de secciones (con buscador), los ajustes de la persona (zona horaria, día en que empieza la semana, límites de juego), los nombres (de la app, de la persona y de las fases del ciclo; se editan en la pantalla Tema y nombres del módulo temas) y el historial de cambios. La pantalla **Ajustes** junta, igual que la v0.88.27, la lluvia (temas), «lo no cumplido resta» (xp) y la forja (habitos), cada una por la ruta de su módulo.

## Pantallas

| Dirección | Archivos | Qué muestra |
|---|---|---|
| `/mas` | `mas.html` + `mas.js` | Solo lo que se **configura** (Navil, 0.22), en tres grupos de cuadros (lista `GRUPOS` de `mas.js`): **Tu camino** (Identidad, Atributos, Objetivos y fases), **Tu plan** (Mi horario, Contadores, Desafíos, Alarmas) y **La app** (Tema, Ajustes, Copia, Historial, Nuevo ciclo, **零 Empezar de cero**). Buscador (usa nombre, descripción y claves) y aviso de copia. Lo que ya se abre desde otra pantalla NO va acá: Metas (Hoy, Progreso), Sueño (barra), Nivel y XP (Progreso), Organización (Hoy), Mi código (Progreso), Comida (Hoy), Mis rutinas (mantener apretado el pilar Entrenamiento en Hoy) y Apps que te atrapan (⚙ de Juego, desde la 0.33). |
| `/mas/historial` | `historial.html` + `historial.js` | Historial de cambios (lo que anotan los módulos con `comun/historial.js`), con filtros, como la v0.88.27. |
| `/mas/ajustes` | `ajustes.html` + `ajustes.js` | Zona horaria, inicio de semana, límites de juego. |

Las pantallas usan `comun/v88.css` (estilo de la v0.88.27). La API de contraseña sigue (`/api/cuentas/clave`), sin pantalla: en el celu no hay cuenta. Suma el botón **Más** (他) a la barra de abajo (`comun/pantalla/marco.js`).

## Direcciones de la API

- `GET /api/cuentas` → `{ usuario, ajustes, zonas }`
- `PUT /api/cuentas/ajustes` → guarda los campos que vengan; devuelve `{ ajustes }`
- `POST /api/cuentas/clave` `{ actual, nueva, repetir }`
- `POST /api/cuentas/empezar-de-cero` `{ confirmar: 'empezar-de-cero' }` → borra todo y deja la cuenta como nueva (sin `confirmar` responde 400).
- Salir usa `POST /api/sesion/salir` (de `comun/sesion.js`).

## Lo que ofrece su ventanilla

| Función | Para qué |
|---|---|
| `ajustes(usuarioId)` | Los ajustes completos de la persona. |
| `guardar(usuarioId, cambios)` | Guarda solo los campos que maneja cuentas, revisando cada uno; si uno está mal no guarda nada. Anota en el historial `antes → después`. |
| `cambiarClave(usuarioId, { actual, nueva, repetir }, tokenQueQueda)` | Pide la actual, mínimo 8 letras, y cierra las demás sesiones. |
| `empezarDeCero(usuarioId, tokenQueQueda)` | Borra **todo** lo de la persona en todos los módulos y la deja como recién creada (vuelve a sembrar), con el mismo id y la misma sesión. Todo o nada. Anota `empezar-de-cero` en el historial nuevo. Usa `sesion.empezarDeCero` de `comun/`. |
| `ZONAS` | Las zonas horarias que se ofrecen en la lista (se acepta cualquier zona válida). |

Ningún otro módulo la necesita: cada uno lee sus ajustes con `comun/ajustes.js`. Todas aceptan `tx` opcional al final.

Campos que cambia (y sus límites): `zonaHoraria` (zona válida), `diaInicioSemana` (1 lunes / 0 domingo), `limiteJuegoSemana` y `limiteJuegoFinde` (0 a 1440 min), `avisoJuegoPorcentaje` (10 a 100), `nombreApp` (1 a 20 letras), `nombrePersona` (hasta 40, puede quedar vacío), `nombresFases` (1 a 6, hasta 30 letras; vacía = nombre de siempre). Sumó `nombresFases` a `AJUSTES_INICIALES` de `comun/ajustes.js`.

## Datos

No tiene tablas propias. Usa la tabla común `ajustes` y, para la contraseña, `sesion.cambiarClave` de `comun/` (que toca `usuarios` y `sesiones`). Su `datos.js` solo pasa por esas funciones de `comun/`. La migración `003-cuentas.sql` está vacía a propósito, para mantener los números.

## Empezar de cero (0.41)

Cuadro rojo **零 Empezar de cero** en Más → La app, al lado de Nuevo ciclo (Navil eligió: A dónde, B confirmar, A después). Abre una hoja con qué se borra, **«写 Copiar todo como texto antes»** (usa `/api/copia/exportar`) y un botón que hay que **mantener apretado 3 segundos** (se llena de rojo; si soltás antes no pasa nada). Al terminar: `POST /api/cuentas/empezar-de-cero`, borra lo guardado en el navegador menos la sesión (`sek_token`; así Hoy vuelve a programar las alarmas de entrada) y abre **Hoy** (que pide «Empezar mi ciclo») con el aviso «零 Empezaste de cero» (`sek-aviso-pendiente`, lo muestra `SEK.v88.montar`).

Cómo borra: `DELETE FROM usuarios` y cada tabla de cada módulo se va sola por su `REFERENCES usuarios(id) ON DELETE CASCADE`; después vuelve a poner la persona y su sesión y corre `alCrearCuenta(id, tx)` (por eso esas funciones ahora reciben `tx`). Una prueba revisa que **toda** tabla con `usuario_id` tenga esa cascada: una tabla nueva sin ella hace fallar las pruebas. Otra prueba compara: después de empezar de cero, cada tabla tiene lo mismo que una cuenta recién creada.

## Historial

Anota en `comun/historial.js` con módulo `cuentas`: tipo `ajustes` (qué campo, antes y después) y tipo `clave` (sin datos) y tipo `empezar-de-cero` (sin datos).

## Qué módulos usa

Ninguno. Solo `comun/`.

## Del código viejo

`src/ui/paginas/Mas.tsx`, `Ajustes.tsx` (zona horaria y juego) y `TemaYNombres.tsx` (solo nombres).

## Pendiente (llega con otros módulos)

- Filas de Más para Organización, Copia, Historial, Identidad, Atributos, Metas, Objetivos, Pilares, Rutinas, Alarmas, etc.: cada módulo suma la suya en `SECCIONES` cuando exista.
- Ajustes de otros módulos que en la app vieja estaban en la misma pantalla (XP y niveles, resta, forja, racha, lluvia, brillo, frases, recordatorio para dormir, recomendaciones): los suma cada módulo en su propia pantalla de ajustes, o acá cuando Navil diga.
- Tema (elegir y subir): módulo **temas**. Aviso de copia de seguridad: módulo **copia**. Versión y «Buscar actualización»: módulo **celular**.
