'use strict'
/**
 * Avisos · las cuentas puras (sin base): la lista de avisos, cómo está configurado cada uno y qué suena cada día.
 * Cada aviso se elige como Notificación, Alarma o Nada (Más → Alarmas).
 */
const { instanteDe, minutosDe, esHoraValida, diaSemanaDe } = require('../../comun/fechas')

const MODOS = ['notificacion', 'alarma', 'nada']

/** Los 8 avisos, en el orden de la pantalla (los valores de entrada son los de la v0.88). */
const AVISOS = [
  { tipo: 'juego-mitad', grupo: 'Juego', nombre: 'Primer aviso', modo: 'notificacion', conPorcentaje: true },
  { tipo: 'juego-limite', grupo: 'Juego', nombre: 'Tiempo cumplido', cuando: 'al 100 % del tiempo de hoy', modo: 'alarma' },
  { tipo: 'alistarse', grupo: 'Noche', nombre: 'Alistarse para dormir', modo: 'alarma', horaEditable: true },
  { tipo: 'dormido', grupo: 'Noche', nombre: 'A dormir', modo: 'notificacion', horaEditable: true },
  { tipo: 'entrenamiento', grupo: 'Día', nombre: 'Entreno', modo: 'notificacion', horaEditable: true },
  { tipo: 'entreno-aviso', grupo: 'Día', nombre: 'Empezá el entreno', cuando: 'si no empezaste', modo: 'notificacion', horaEditable: true },
  { tipo: 'revision', grupo: 'Día', nombre: 'Revisión diaria', modo: 'notificacion', horaEditable: true },
  { tipo: 'horario', grupo: 'Día', nombre: 'Mi horario', cuando: 'al empezar cada franja', modo: 'notificacion' },
]
const TIPOS = AVISOS.map((x) => x.tipo)

/** Cómo está un aviso: lo guardado o, si falta, lo de entrada. El % de Juego es `avisoJuegoPorcentaje` (el de siempre). */
function configDe(a, tipo) {
  const def = AVISOS.find((x) => x.tipo === tipo)
  const c = (a.avisos && a.avisos[tipo]) || {}
  return {
    modo: MODOS.includes(c.modo) ? c.modo : (def ? def.modo : 'notificacion'),
    hora: c.hora && esHoraValida(c.hora) ? c.hora : null,
    vibrar: c.vibrar !== false,
    porcentaje: Math.min(100, Math.max(10, Math.round(Number(a.avisoJuegoPorcentaje) || 50))),
  }
}

const dosDig = (n) => String(n).padStart(2, '0')
function horaMenos(hora, minutos) {
  const m = (((minutosDe(hora) - minutos) % 1440) + 1440) % 1440
  return `${dosDig(Math.floor(m / 60))}:${dosDig(m % 60)}`
}

/**
 * La hora que usa la app para cada aviso antes de cambiarla a mano.
 * `entreno`: { hora, avisoHora } del día (o null); `revision`: { hora } (o null).
 */
function horasDeEntrada(a, { entreno = null, revision = null } = {}) {
  return {
    alistarse: a.horaAlistarse && minutosDe(a.horaAlistarse) < minutosDe(a.horaDejarCelu) ? a.horaAlistarse : horaMenos(a.horaDejarCelu, a.minutosAvisoDormir || 30),
    dormido: a.horaDormido,
    entrenamiento: entreno ? entreno.hora : null,
    'entreno-aviso': entreno ? entreno.avisoHora : null,
    revision: revision ? revision.hora : null,
  }
}

/**
 * Lo que suena en una fecha. Entra:
 * - a: ajustes; fecha 'AAAA-MM-DD'
 * - entreno: { hora, avisoHora, limite, minutos, estado } si ese día hay entreno (estado del compromiso de hoy o null)
 * - revision: { hora } o null
 * - bloques: franjas de Mi horario [{ id, nombre, desde, hasta }]
 * - frase: la frase para dormir de esa noche
 * Sale: [{ id, tipo, titulo, cuerpo, instante, modo, vibrar }] sin los que están en Nada, ordenados.
 */
function avisosDelDia({ a, fecha, entreno = null, revision = null, bloques = [], frase = '' }) {
  const zona = a.zonaHoraria
  const entrada = horasDeEntrada(a, { entreno, revision })
  const lista = []
  const sumar = (tipo, idExtra, hora, titulo, cuerpo) => {
    const c = configDe(a, tipo)
    const h = (AVISOS.find((x) => x.tipo === tipo).horaEditable && c.hora) || hora
    if (c.modo === 'nada' || !h || !esHoraValida(h)) return
    lista.push({ id: `aviso:${tipo}:${fecha}${idExtra ? `:${idExtra}` : ''}`, tipo, titulo, cuerpo, instante: instanteDe(fecha, h, zona), hora: h, modo: c.modo, vibrar: c.vibrar })
  }
  const pendiente = !entreno || !entreno.estado || entreno.estado === 'pendiente'
  if (entreno && (pendiente || entreno.estado === 'iniciado')) {
    sumar('entrenamiento', '', entrada.entrenamiento, 'Entreno', `${entreno.minutos || 42} min. Tocá el pilar al terminar.`)
  }
  if (entreno && pendiente && entrada['entreno-aviso']) {
    const faltan = entreno.limite ? minutosDe(entreno.limite) - minutosDe(configDe(a, 'entreno-aviso').hora || entrada['entreno-aviso']) : null
    sumar('entreno-aviso', '', entrada['entreno-aviso'], 'Empezá el entreno', entreno.limite && faltan > 0 ? `Quedan ${faltan} min: hasta las ${entreno.limite} el pilar cuenta.` : 'Todavía no empezaste.')
  }
  if (revision) sumar('revision', '', entrada.revision, 'Revisión diaria', 'Menos de 3 min. Completala ahora.')
  const horaAlist = configDe(a, 'alistarse').hora || entrada.alistarse
  const faltanCelu = minutosDe(a.horaDejarCelu) - minutosDe(horaAlist)
  sumar('alistarse', '', entrada.alistarse, 'Alistarse para dormir', `${faltanCelu > 0 ? `Dejo celu en ${faltanCelu} min. ` : ''}${frase}`.trim())
  sumar('dormido', '', entrada.dormido, 'A dormir', 'Hora de estar dormido. Buenas noches.')
  for (const b of bloques) sumar('horario', b.id, b.desde, `Ahora: ${b.nombre}`, `Hasta las ${b.hasta}.`)
  const ds = diaSemanaDe(fecha)
  for (const p of a.avisosPropios || []) {
    if (!MODOS.includes(p.modo) || p.modo === 'nada' || !esHoraValida(p.hora) || !(p.dias || []).includes(ds)) continue
    lista.push({ id: `aviso:propio:${fecha}:${p.id}`, tipo: 'propio', titulo: p.nombre, cuerpo: '', instante: instanteDe(fecha, p.hora, zona), hora: p.hora, modo: p.modo, vibrar: p.vibrar !== false })
  }
  return lista.sort((x, y) => x.instante - y.instante)
}

/** Los 2 avisos de Juego según lo que queda hoy. Solo con el temporizador andando (no en pausa). */
function avisosJuego({ a, t, minutosHoy, limiteHoy }) {
  const lista = []
  if (!(limiteHoy > 0)) return lista
  const mitad = configDe(a, 'juego-mitad')
  const limite = configDe(a, 'juego-limite')
  const enMitad = (limiteHoy * mitad.porcentaje) / 100 - minutosHoy
  if (mitad.modo !== 'nada' && mitad.porcentaje < 100 && enMitad > 0) {
    lista.push({ id: 'juego:mitad', tipo: 'juego-mitad', titulo: `Juego: vas por el ${mitad.porcentaje} %`, cuerpo: `${Math.round((limiteHoy * mitad.porcentaje) / 100)} de ${limiteHoy} min de hoy.`, instante: t + Math.round(enMitad * 60000), modo: mitad.modo, vibrar: mitad.vibrar })
  }
  const enLimite = limiteHoy - minutosHoy
  if (limite.modo !== 'nada' && enLimite > 0) {
    lista.push({ id: 'juego:limite', tipo: 'juego-limite', titulo: 'Juego: tiempo cumplido', cuerpo: `Llegaste a los ${limiteHoy} min de hoy. Pausá o terminá la sesión.`, instante: t + Math.round(enLimite * 60000), modo: limite.modo, vibrar: limite.vibrar })
  }
  return lista
}

module.exports = { MODOS, AVISOS, TIPOS, configDe, horasDeEntrada, avisosDelDia, avisosJuego, horaMenos }
