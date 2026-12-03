# Módulo organizacion

**Qué hace:** tareas por **frentes**, simple (0.35, «Organización simple» que armó Navil paso a paso): el + verde anota directo en Sueltas o en el frente elegido (con fecha y «necesito a alguien» opcionales), la cajita «Hoy» cuenta y filtra lo de hoy, el círculo verde marca hecha sin entrar, las hechas se esconden («Ver» / «Vaciar»), frentes que se crean, finalizan, reabren y eliminan, y Deshacer. Ya no hay Bandeja, Clasificar, sugerir frente, importancia, rapidez ni dónde. Traído de `src/organizacion/` de la app vieja (su `CONTRATO.md` pasó a ser este LEEME). Las tareas **no dan XP**.

## Lo que ofrece su ventanilla

| Función | Para qué |
|---|---|
| `leer(usuarioId)` | `{ datos, actualizado, hoy }`. Si no guardó nada, arranca con Sueltas y Personal. |
| `guardar(usuarioId, datos, antes?)` | Guarda todo el JSON (lo manda la pantalla). Lo valida con `normalizar`. Si `antes` no coincide con lo guardado (otro teléfono guardó en el medio), no pisa: error 409. Avisa `organizacion.tarea.hecha` por cada tarea que recién pasó a hecha. |
| `resumenHoy(usuarioId)` | Para la tira «Hoy me toca a mí» de la pantalla Hoy (módulo **dia**): `{ hoy, limite, tareas: [{ frente, tarea }], meToca, bandeja, hechas, total, porcentaje }`. `bandeja` queda siempre en 0. |
| `marcarHecha(usuarioId, frenteId, tareaId)` | El ✓ de la tira de Hoy. Devuelve `resumenHoy`. |
| `importar(usuarioId, viejo)` | Trae la tabla `organizacion` de «Copiar todo como texto» de la app vieja (o el objeto de datos). Reemplaza lo que haya. Lo usa el módulo **copia**. |
| `exportar(usuarioId)` | Los datos de Organización, con la forma que recibe `importar`. Lo usa **copia**. |

Todas aceptan `tx` opcional al final (transacción compartida). «Hoy» es el día en la zona horaria de la persona (`comun/ajustes.js`).

## Avisos que emite (`comun/eventos.js`)

- `organizacion.tarea.hecha` → `{ usuarioId, frente: { id, nombre }, tarea }`

## Rutas

- `GET /organizacion` la pantalla. `?abrir=anotar` o `?abrir=<id de frente>` abre esa hoja al entrar (para accesos directos y widgets).
- `GET /api/organizacion` → `{ datos, actualizado, hoy, nombre }`.
- `PUT /api/organizacion` con `{ datos, antes }` → `{ datos, actualizado, hoy }`.
- `GET /m/organizacion/modelo.js` las reglas, para la pantalla.

## Datos

- tabla `organizacion_datos`: una fila por persona con todo en un JSON (`datos`) y `actualizado` (ms). Migración `005-organizacion.sql`.

Formato 1 + `formato_simple: 2` (las migraciones van en `normalizar()` → `simplificar()`):

```
{
  formato: 1, formato_simple: 2,
  frentes: Frente[],      // el primero suele ser «Sueltas» (tipo: 'sueltas')
  archivados: Frente[],   // finalizados (se pueden reabrir)
  bandeja: [],            // ya no se usa: lo que había pasa a Sueltas (o a su frente) al leer
  ajustes: { limiteHoy: 3, sugerir, vista }   // sugerir y vista ya no se usan
}
Frente = { id, nombre, tipo?: 'sueltas', icono, color, sub?, nota?, movido: 'AAAA-MM-DD', tareas: Tarea[], finalizado? }
Tarea  = { id, texto, estado: 'por_hacer' | 'hecho', quien: 'yo' | 'alguien', fecha?: 'AAAA-MM-DD',
           verdadera?: true,   // solo en Sueltas: suelta «de verdad» (círculo con ↻); sin esto = anotada rápido (círculo liso)
           idea?: true,        // 💡 idea (0.37): sin fecha, no cuenta para Hoy, el avance ni el %
           creada: ms, hecha?: ms }
```

Al pasar a formato_simple 2 (pedido por Navil, 2026-12-03): lo que ya estaba en Sueltas queda como suelta de verdad, la Bandeja pasa a Sueltas como anotada rápido, **se borran** `imp`, `rapidez`, `donde` y `quienNombre`, y «Delegar» pasa a «Necesito a alguien».

Sin `fecha` = libre.

## Archivos

- `modelo.js`: las reglas (antes `modelo.ts`). Ofrece `anotar(d, texto, { frente, fecha, alguien, verdadera, idea })`, `tareasDe`/`ideasDe`, `borrarTarea`, `vaciarHechas`, `marcar`, `cambiarTarea`, `moverTarea` y lo de frentes. **El mismo archivo** corre en el servidor (`require`) y en la pantalla (`window.OrgModelo`).
- `pantallas/organizacion.html` + `organizacion.js` + `estilo.css`: la pantalla (antes `vista.ts` + `estilos.css`). Guarda con `PUT` después de cada cambio, de a uno y en orden.

## Lo visual (Organización simple, 0.35)

- Sin la cabecera de la app: arriba «陣 Organización», el lápiz ✏ (personalizar) y «Día 10 · jueves 3 de diciembre» (`SEK.v88.textoMini`). Nubes de tinta de fondo (`lluvia.js`, perfil `organizacion`).
- Dos cajitas: «今 Hoy» (más ancha; roja si hay algo, verde «0 · todo listo ✓» si no; tocarla muestra solo lo de hoy) y «済 hecho» (%).
- Sueltas en papel; cada tarea: círculo izquierdo (liso = anotada rápido, ↻ = suelta de verdad; se toca para cambiar), texto, círculo verde a la derecha (hecha). Abajo «✓ N hechas · Ver» y «🧹 Vaciar».
- Frentes en filas finas: ícono, nombre en negrita, descripción en Pincel, «sigue: …» y «✓ N hechas», ensō chico.
- Ideas (0.37): botoncito 💡 a la derecha del texto en las dos hojas; prendido esconde «Cuándo». En la lista van juntas abajo en «💡 Ideas · N» (se despliega), con 💡 en lugar de los círculos; en los frentes «💡 N ideas». Al tocar una idea: «Convertir en tarea».
- Suelta de verdad (↻) en la hoja: se esconde «Frente» (quedan Cuándo y Quién).
- Lo de hoy (cajita «Hoy», `meToca`, `resumenHoy`): tareas con fecha de hoy o vencida, no hechas, también las de «Necesito a alguien»; las ideas no (0.39). En la pantalla Hoy (módulo dia) se ve como una sola línea chiquita, como Comida (0.40, modelo C): «陣 Organización», cajita «今 N hoy» (roja; verde «今 listo ✓» si no queda nada) y cajita «済 %». Tocándola entrás a Organización.
- En la hoja de un frente, «+ Agregar» abre la hoja de Anotar con ese frente fijo y «← frente»; al guardar vuelve al frente (0.39). La hoja del frente ya no tiene «Nota rápida» (0.40); la `nota` vieja queda guardada en los datos pero no se muestra.
- Adentro de un frente se anota con el mismo formulario (💡, Cuándo, Quién; sin la tira Frente). El formulario se repinta en el lugar y los botones no le sacan el foco al texto, así el teclado del celu no se cierra a cada toque (0.38).
- Hoja de Anotar y hoja de una tarea: iguales, más juntas, en tiras con borde rojo (組 Frente en cuadros iguales, 日 Cuándo Hoy · Mañana · 📅 Elegir, 人 Quién «Necesito a alguien»). La de la tarea suma «Marcar hecha» arriba y «Borrar tarea» abajo.
- Colores con variables `--fr-*` (de `comun/pantalla/estilo.css`), kanjis con `SEK.icono(nombre)` (con respaldo 今 済 組 日 人), eventos `completar`, `aparecer`, `logro`.

## Decisiones de Navil (maqueta paso a paso, 2026-12-02/03)

- Sin Bandeja ni Clasificar: todo lo anotado cae en Sueltas; para pasarlo a un frente se toca la tarea.
- Sin importancia, rapidez, dónde, ni «¿Qué significa cada ícono?» (información de más que frena). Delegar sale: queda «Necesito a alguien».
- Sin «Hoy me toca a mí» ni «Todo / Me toca a mí»: la cajita «Hoy» hace de filtro.
- Las hechas se esconden; «Vaciar» las borra (con Deshacer).
- Frentes: se eliminan con confirmación y Deshacer; al eliminar se borran sus tareas. Sueltas no se finaliza ni se elimina.
- Pendiente: repasar la hoja de cada frente abierto (quedó como antes, con lo nuevo de las tareas).

## Qué módulos usa

Ninguno. Solo `comun/`.

## Pendiente

- La tira «Hoy me toca a mí» en la pantalla Hoy la arma el módulo **dia** con `resumenHoy` y `marcarHecha` (sigue igual).
- Íconos SVG y animaciones de los eventos: llegan con el módulo **temas** (que escuche `sek-evento`).
- Widget de Organización en el APK (módulo **celular**). Exportar e importar solo Organización; vista semana; arrastrar para ordenar (hoy usa ↑↓).
