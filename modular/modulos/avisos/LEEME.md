# Módulo avisos

**Qué hace:** Más → **Alarmas** (cuadro 鐘 en «Tu plan»). Cada aviso de la app se elige como **Notificación** (el aviso normal de arriba, con el logo de SEK; respeta No molestar), **Alarma** (suena y vibra con la pantalla completa del samurái aunque el celu esté bloqueado, hasta 止 Apagar o 延 Posponer 5 min) o **Nada**. Calcula qué tiene que sonar y la pantalla se lo pasa a Android.

Los 8 avisos (valores de entrada de la v0.88; «Dejo celu» no es un aviso, se marca):

| Grupo | Aviso | Cuándo | De entrada |
|---|---|---|---|
| Juego | Primer aviso | al `avisoJuegoPorcentaje` % del tiempo de hoy | Notificación |
| Juego | Tiempo cumplido | al 100 % | Alarma |
| Noche | Alistarse para dormir | hora de alistarse de Sueño (20:50) · «Dejo celu en N min» + frase de la noche | Alarma |
| Noche | A dormir | hora de dormido (21:20) | Notificación |
| Día | Entreno | hora del entreno de ese día (Mi horario) | Notificación |
| Día | Empezá el entreno | `avisoInicio` del pilar (19:05), solo si no empezaste | Notificación |
| Día | Revisión diaria | hora límite de la revisión (20:50) | Notificación |
| Día | Mi horario | al empezar cada franja | Notificación |

Más las **alarmas propias** («+ Agregar alarma propia»: nombre, hora, días, modo, vibrar). A los de hora se les puede cambiar la hora a mano; si no, siguen la de la app (si cambia en Sueño o Mi horario, se actualiza sola).

## Lo que ofrece su ventanilla

| Función | Para qué |
|---|---|
| `pantalla(u)` | Lo de Más → Alarmas: `{ avisos: [{ tipo, grupo, nombre, modo, hora, horaEntrada, cambiada, vibrar, porcentaje? }], propios }`. |
| `guardarAviso(u, tipo, { modo?, hora?, vibrar?, porcentaje? })` | Cambia uno. `hora: null` vuelve a la de la app. El % (10–99) es solo de `juego-mitad`. Queda en el historial. |
| `guardarPropio(u, { id?, nombre, hora, dias, modo, vibrar })` / `borrarPropio(u, id)` | Alarmas propias (hasta 30). |
| `proximos(u, dias = 7)` | Lo que tiene que sonar de ahora a 7 días, más los de Juego si el temporizador anda: `[{ id, tipo, titulo, cuerpo, instante, modo, vibrar }]`. Ids `aviso:<tipo>:<fecha>[:x]` y `juego:mitad|limite`. |
| `avisosJuego(u)` | Solo los 2 de Juego según lo que queda hoy (vacío en pausa o sin sesión). |

Todas aceptan `tx` opcional al final.

## Pantallas

- `pantallas/alarmas.html` + `alarmas.js` + `estilo.css`: `/alarmas`. Filas por grupo con el selector Notif. · Alarma · Nada en la misma fila; tocar el nombre abre hora / % / vibrar; «+ Agregar alarma propia»; «Probar alarma»; aviso si falta un permiso de Android (alarmas exactas, pantalla completa o notificaciones).
- `pantallas/programar.js` (`SEK.avisos`): `programar(forzar)` cancela `aviso:*` y `juego:*` y programa `/api/avisos/proximos` con el plugin Sek (`programarAlarma` con `modo`); `juego()` reprograma solo los de Juego. Lo cargan **Hoy** (al abrir, como mucho cada 10 min), **Juego** (iniciar, pausar, seguir, terminar, cambiar límites) y **Alarmas** (al cambiar algo). En la web no hace nada.

## Android (carpeta `android/` del repo)

`Alarmas.java` (AlarmManager), `AlarmaReceptor` (con `modo: notificacion` muestra `Alarmas.notificar`: logo de SEK, título y frase; si no, arranca `AlarmaServicio`), `AlarmaActivity` + `layout/activity_alarma.xml` (la pantalla original con dos sellos redondos: 延 Posponer 5 min y 止 Apagar, fuente `font/sello.ttf` = Yuji Syuku solo con esos 2 kanji, OFL). Si el celu se reinicia, Android vuelve a programar lo pendiente. Si no abrís la app en 7 días, se acaban los avisos programados.

## Datos

Sin tablas propias. En los ajustes (`comun/ajustes.js`): `avisos`, `avisosPropios`, `avisoJuegoPorcentaje`.

## Qué módulos usa

- **dia** (por su ventanilla): `horarioDelDia` (entreno y franjas de Mi horario), `acciones` (aviso de inicio del entreno, revisión), `compromisosDelDia` (si ya empezaste el entreno hoy).
- **sueno**: `fraseDormir` (la frase de Alistarse).
- **juego**: `resumen` (minutos de hoy, límite, si está andando o en pausa).

Nadie usa a avisos (va en un solo sentido).
