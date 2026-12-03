'use strict'
/**
 * Avisos · la única puerta del módulo.
 * Más → Alarmas: cada aviso como Notificación, Alarma o Nada, su hora, el % de Juego, vibrar y avisos propios.
 * Calcula qué tiene que sonar en los próximos días; la pantalla se lo pasa a Android (plugin Sek: programarAlarma).
 * No tiene tablas: lo guarda en los ajustes (`avisos`, `avisosPropios`, `avisoJuegoPorcentaje`).
 * Todas las funciones aceptan `tx` opcional al final.
 */
const datos = require('./datos')
const calculo = require('./calculo')
const dia = require('../dia/ventanilla')
const sueno = require('../sueno/ventanilla')
const juego = require('../juego/ventanilla')
const { anotar } = require('../../comun/historial')
const { ahora } = require('../../comun/reloj')
const { fechaDe, sumarDias, esHoraValida, diaSemanaDe } = require('../../comun/fechas')
const { datoInvalido, noEncontrado } = require('../../comun/errores')

/** Lo que el día necesita para calcular sus avisos: entreno, revisión y franjas de Mi horario. */
async function entradaDelDia(usuarioId, fecha, acciones, a, tx) {
  const { bloques } = await dia.horarioDelDia(usuarioId, fecha, tx)
  const prendidos = bloques.filter((b) => !b.apagado)
  const be = prendidos.find((b) => b.origen === 'entreno')
  const accion = acciones.find((x) => x.id === 'entrenamiento')
  let entreno = null
  if (be && accion) {
    let estado = null
    if (fecha === fechaDe(ahora(), a.zonaHoraria)) {
      const c = (await dia.compromisosDelDia(usuarioId, fecha, tx)).find((x) => x.accionId === 'entrenamiento')
      estado = c ? c.estado : null
    }
    const aviso = accion.avisoInicio && accion.avisoInicio.activo !== false && esHoraValida(accion.avisoInicio.hora) ? accion.avisoInicio.hora : null
    entreno = { hora: be.desde, avisoHora: aviso, limite: be.limite || null, minutos: accion.duracionMinutos || accion.minutosMinimos || 42, estado }
  }
  const rev = acciones.find((x) => x.id === 'revision_diaria')
  const ds = diaSemanaDe(fecha)
  const revision = rev && rev.activa && (rev.dias || []).includes(ds) && esHoraValida(rev.horaLimite || rev.hora) ? { hora: rev.horaLimite || rev.hora } : null
  const franjas = prendidos.filter((b) => b.origen === 'bloque').map((b) => ({ id: b.id, nombre: b.nombre, desde: b.desde, hasta: b.hasta }))
  return { entreno, revision, bloques: franjas }
}

/** Todo lo de la pantalla Más → Alarmas. */
async function pantalla(usuarioId, tx = null) {
  const a = await datos.leer(usuarioId, tx)
  const hoy = fechaDe(ahora(), a.zonaHoraria)
  const e = await entradaDelDia(usuarioId, hoy, await dia.acciones(usuarioId, tx), a, tx)
  const entrada = calculo.horasDeEntrada(a, e)
  return {
    avisos: calculo.AVISOS.map((d) => {
      const c = calculo.configDe(a, d.tipo)
      return { ...d, modo: c.modo, vibrar: c.vibrar, porcentaje: d.conPorcentaje ? c.porcentaje : undefined,
        horaEntrada: entrada[d.tipo] || null, hora: d.horaEditable ? (c.hora || entrada[d.tipo] || null) : null, cambiada: !!(d.horaEditable && c.hora) }
    }),
    propios: a.avisosPropios || [],
  }
}

/** Cambia un aviso: { modo, hora (null = volver a la de la app), vibrar, porcentaje (solo juego-mitad) }. */
async function guardarAviso(usuarioId, tipo, cambio = {}, tx = null) {
  const def = calculo.AVISOS.find((x) => x.tipo === tipo)
  if (!def) throw noEncontrado('Ese aviso no existe.')
  const a = await datos.leer(usuarioId, tx)
  const previo = { ...((a.avisos || {})[tipo] || {}) }
  const nuevo = { ...previo }
  if (cambio.modo !== undefined) {
    if (!calculo.MODOS.includes(cambio.modo)) throw datoInvalido('Elegí Notificación, Alarma o Nada.')
    nuevo.modo = cambio.modo
  }
  if (cambio.vibrar !== undefined) nuevo.vibrar = !!cambio.vibrar
  if (cambio.hora !== undefined) {
    if (!def.horaEditable) throw datoInvalido('A este aviso no se le cambia la hora.')
    if (cambio.hora === null || cambio.hora === '') delete nuevo.hora
    else if (!esHoraValida(cambio.hora)) throw datoInvalido('La hora va como HH:MM.')
    else nuevo.hora = cambio.hora
  }
  const extra = {}
  if (cambio.porcentaje !== undefined) {
    if (!def.conPorcentaje) throw datoInvalido('Este aviso no tiene porcentaje.')
    const n = Number(cambio.porcentaje)
    if (!Number.isInteger(n) || n < 10 || n > 99) throw datoInvalido('El porcentaje va de 10 a 99.')
    extra.avisoJuegoPorcentaje = n
  }
  await datos.guardar(usuarioId, { avisos: { ...(a.avisos || {}), [tipo]: nuevo }, ...extra }, tx)
  await anotar(usuarioId, 'avisos', 'aviso', { tipo, antes: previo, despues: nuevo, ...extra }, tx)
  return pantalla(usuarioId, tx)
}

function revisarPropio(p) {
  const nombre = String(p.nombre || '').trim().slice(0, 60)
  if (!nombre) throw datoInvalido('Ponele un nombre.')
  if (!esHoraValida(p.hora)) throw datoInvalido('La hora va como HH:MM.')
  const dias = [...new Set((p.dias || []).map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort()
  if (!dias.length) throw datoInvalido('Elegí al menos un día.')
  if (!calculo.MODOS.includes(p.modo)) throw datoInvalido('Elegí Notificación, Alarma o Nada.')
  return { nombre, hora: p.hora, dias, modo: p.modo, vibrar: p.vibrar !== false }
}

/** Crea (sin id) o cambia (con id) un aviso propio. */
async function guardarPropio(usuarioId, p = {}, tx = null) {
  const a = await datos.leer(usuarioId, tx)
  const lista = [...(a.avisosPropios || [])]
  const limpio = revisarPropio(p)
  if (p.id) {
    const i = lista.findIndex((x) => x.id === p.id)
    if (i < 0) throw noEncontrado('Ese aviso no existe.')
    lista[i] = { ...limpio, id: p.id }
  } else {
    if (lista.length >= 30) throw datoInvalido('Llegaste a 30 avisos propios.')
    lista.push({ ...limpio, id: `propio-${ahora().toString(36)}` })
  }
  await datos.guardar(usuarioId, { avisosPropios: lista }, tx)
  await anotar(usuarioId, 'avisos', p.id ? 'propio-cambiado' : 'propio-nuevo', limpio, tx)
  return pantalla(usuarioId, tx)
}

async function borrarPropio(usuarioId, id, tx = null) {
  const a = await datos.leer(usuarioId, tx)
  const lista = a.avisosPropios || []
  const x = lista.find((p) => p.id === id)
  if (!x) throw noEncontrado('Ese aviso no existe.')
  await datos.guardar(usuarioId, { avisosPropios: lista.filter((p) => p.id !== id) }, tx)
  await anotar(usuarioId, 'avisos', 'propio-borrado', x, tx)
  return pantalla(usuarioId, tx)
}

/** Los avisos de Juego si el temporizador está andando (en pausa o sin sesión: ninguno). */
async function avisosJuego(usuarioId, tx = null) {
  const r = await juego.resumen(usuarioId, tx)
  if (!r.activa || r.pausada) return []
  const a = await datos.leer(usuarioId, tx)
  return calculo.avisosJuego({ a, t: ahora(), minutosHoy: r.minutosHoy, limiteHoy: r.limiteHoy })
}

/** Lo que tiene que sonar de ahora a `dias` días (y los de Juego si estás jugando), sin lo que ya pasó. */
async function proximos(usuarioId, dias = 7, tx = null) {
  const a = await datos.leer(usuarioId, tx)
  const t = ahora()
  const hoy = fechaDe(t, a.zonaHoraria)
  const acciones = await dia.acciones(usuarioId, tx)
  const lista = []
  for (let i = 0; i < dias; i++) {
    const fecha = sumarDias(hoy, i)
    const e = await entradaDelDia(usuarioId, fecha, acciones, a, tx)
    lista.push(...calculo.avisosDelDia({ a, fecha, ...e, frase: await sueno.fraseDormir(usuarioId, fecha, tx) }))
  }
  lista.push(...(await avisosJuego(usuarioId, tx)))
  return lista.filter((x) => x.instante > t).sort((x, y) => x.instante - y.instante)
}

module.exports = { pantalla, guardarAviso, guardarPropio, borrarPropio, proximos, avisosJuego }
