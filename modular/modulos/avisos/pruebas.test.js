'use strict'
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { prepararBase, personaDePrueba, terminar } = require('../../comun/prueba')
const reloj = require('../../comun/reloj')
const { AJUSTES_INICIALES, guardarAjustes, obtenerAjustes } = require('../../comun/ajustes')
const calculo = require('./calculo')
const avisos = require('./ventanilla')
const juego = require('../juego/ventanilla')
const { crearApp } = require('../../app')

const MIN = 60000
before(prepararBase)
after(terminar)

const base = { ...AJUSTES_INICIALES }

test('valores de entrada: Juego 100 % y Alistarse son Alarma; lo demás Notificación', () => {
  assert.equal(calculo.AVISOS.length, 8)
  assert.ok(!calculo.TIPOS.includes('celu'), 'Dejo celu no es un aviso')
  assert.equal(calculo.configDe(base, 'juego-limite').modo, 'alarma')
  assert.equal(calculo.configDe(base, 'alistarse').modo, 'alarma')
  assert.equal(calculo.configDe(base, 'dormido').modo, 'notificacion')
  assert.equal(calculo.configDe(base, 'juego-mitad').porcentaje, base.avisoJuegoPorcentaje)
})

test('un día: Alistarse dice cuánto falta para Dejo celu; Nada no suena; la hora cambiada a mano manda', () => {
  const a = { ...base, avisos: { dormido: { modo: 'nada' }, revision: { hora: '20:30' } } }
  const l = calculo.avisosDelDia({ a, fecha: '2026-11-23', revision: { hora: '20:50' }, bloques: [{ id: 'b1', nombre: 'Facultad', desde: '14:00', hasta: '18:00' }], frase: 'Buenas noches.' })
  const por = Object.fromEntries(l.map((x) => [x.tipo, x]))
  assert.equal(por.alistarse.modo, 'alarma')
  assert.equal(por.alistarse.hora, '20:50')
  assert.equal(por.alistarse.cuerpo, 'Dejo celu en 25 min. Buenas noches.')
  assert.equal(por.dormido, undefined)
  assert.equal(por.revision.hora, '20:30')
  assert.equal(por.horario.titulo, 'Ahora: Facultad')
  assert.deepEqual(l.map((x) => x.hora), [...l.map((x) => x.hora)].sort())
})

test('entreno: avisa a su hora y «Empezá» solo si no empezaste', () => {
  const entreno = { hora: '19:00', avisoHora: '19:05', limite: '19:35', minutos: 42, estado: null }
  const l = calculo.avisosDelDia({ a: base, fecha: '2026-11-23', entreno })
  assert.ok(l.find((x) => x.tipo === 'entrenamiento'))
  assert.equal(l.find((x) => x.tipo === 'entreno-aviso').cuerpo, 'Quedan 30 min: hasta las 19:35 el pilar cuenta.')
  const iniciado = calculo.avisosDelDia({ a: base, fecha: '2026-11-23', entreno: { ...entreno, estado: 'iniciado' } })
  assert.ok(!iniciado.find((x) => x.tipo === 'entreno-aviso'))
  const hecho = calculo.avisosDelDia({ a: base, fecha: '2026-11-23', entreno: { ...entreno, estado: 'cumplido' } })
  assert.ok(!hecho.find((x) => x.tipo === 'entrenamiento'))
})

test('alarmas propias: solo los días elegidos', () => {
  const a = { ...base, avisosPropios: [{ id: 'p1', nombre: 'Agua', hora: '10:30', dias: [1], modo: 'alarma', vibrar: true }] }
  assert.equal(calculo.avisosDelDia({ a, fecha: '2026-11-23' }).filter((x) => x.tipo === 'propio').length, 1) // lunes
  assert.equal(calculo.avisosDelDia({ a, fecha: '2026-11-24' }).filter((x) => x.tipo === 'propio').length, 0)
})

test('juego: el primer aviso al % y la alarma al 100 % según lo que queda', () => {
  const t = 1_000_000
  const l = calculo.avisosJuego({ a: { ...base, avisoJuegoPorcentaje: 50 }, t, minutosHoy: 10, limiteHoy: 60 })
  assert.deepEqual(l.map((x) => [x.id, x.modo, (x.instante - t) / MIN]), [['juego:mitad', 'notificacion', 20], ['juego:limite', 'alarma', 50]])
  assert.equal(calculo.avisosJuego({ a: base, t, minutosHoy: 70, limiteHoy: 60 }).length, 0)
})

test('guardar: modo, hora, % y vibrar; lo inválido no se guarda', async () => {
  const id = await personaDePrueba()
  let r = await avisos.guardarAviso(id, 'alistarse', { modo: 'notificacion', hora: '20:40', vibrar: false })
  const al = r.avisos.find((x) => x.tipo === 'alistarse')
  assert.deepEqual([al.modo, al.hora, al.vibrar, al.cambiada], ['notificacion', '20:40', false, true])
  r = await avisos.guardarAviso(id, 'alistarse', { hora: null })
  assert.equal(r.avisos.find((x) => x.tipo === 'alistarse').hora, '20:50')
  await avisos.guardarAviso(id, 'juego-mitad', { porcentaje: 40 })
  assert.equal((await obtenerAjustes(id)).avisoJuegoPorcentaje, 40)
  await assert.rejects(avisos.guardarAviso(id, 'alistarse', { modo: 'fuerte' }))
  await assert.rejects(avisos.guardarAviso(id, 'juego-limite', { hora: '10:00' }))
  await assert.rejects(avisos.guardarAviso(id, 'celu', { modo: 'nada' }))
  await assert.rejects(avisos.guardarAviso(id, 'juego-mitad', { porcentaje: 100 }))
})

test('alarmas propias: crear, cambiar y borrar', async () => {
  const id = await personaDePrueba()
  let r = await avisos.guardarPropio(id, { nombre: ' Agua ', hora: '10:30', dias: [1, 3, 3], modo: 'alarma' })
  const p = r.propios[0]
  assert.deepEqual([p.nombre, p.dias], ['Agua', [1, 3]])
  r = await avisos.guardarPropio(id, { ...p, modo: 'nada' })
  assert.equal(r.propios[0].modo, 'nada')
  await assert.rejects(avisos.guardarPropio(id, { nombre: 'X', hora: '25:00', dias: [1], modo: 'alarma' }))
  r = await avisos.borrarPropio(id, p.id)
  assert.equal(r.propios.length, 0)
})

test('próximos 7 días: solo lo que no pasó; con Juego andando suma sus avisos', async () => {
  const id = await personaDePrueba()
  await guardarAjustes(id, { limiteJuegoSemana: 60, avisoJuegoPorcentaje: 50 })
  const t = reloj.ahora()
  let l = await avisos.proximos(id)
  assert.ok(l.length >= 7 * 2)
  assert.ok(l.every((x) => x.instante > t))
  assert.equal(l.filter((x) => x.tipo === 'alistarse').length, 7)
  assert.ok(!l.some((x) => x.id.startsWith('juego:')))
  await juego.empezar(id)
  reloj.avanzar(10 * MIN)
  assert.deepEqual((await avisos.avisosJuego(id)).map((x) => x.id), ['juego:mitad', 'juego:limite'])
  await juego.pausar(id)
  assert.equal((await avisos.avisosJuego(id)).length, 0)
  await juego.terminar(id)
})

test('las rutas: pantalla, cambiar y próximos', async () => {
  const app = crearApp({ logger: false })
  const c = await app.inject({ method: 'POST', url: '/api/sesion/crear-cuenta', payload: { nombre: 'Alarmas', email: 'alarmas@prueba.com', clave: 'clave-segura' } })
  const cookie = c.headers['set-cookie'].split(';')[0]
  assert.equal((await app.inject({ url: '/alarmas', headers: { cookie } })).statusCode, 200)
  assert.equal((await app.inject({ url: '/m/avisos/programar.js', headers: { cookie } })).statusCode, 200)
  const r = await app.inject({ method: 'PUT', url: '/api/avisos/dormido', headers: { cookie }, payload: { modo: 'alarma' } })
  assert.equal(r.statusCode, 200)
  assert.equal(r.json().avisos.find((x) => x.tipo === 'dormido').modo, 'alarma')
  assert.equal((await app.inject({ method: 'PUT', url: '/api/avisos/dormido', headers: { cookie }, payload: { modo: 'fuerte' } })).statusCode, 400)
  const p = await app.inject({ url: '/api/avisos/proximos', headers: { cookie } })
  assert.equal(p.statusCode, 200)
  assert.ok(p.json().avisos.some((x) => x.tipo === 'dormido' && x.modo === 'alarma'))
})
