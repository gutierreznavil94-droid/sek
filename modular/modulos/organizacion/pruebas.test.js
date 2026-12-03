'use strict'
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { prepararBase, personaDePrueba, terminar } = require('../../comun/prueba')
const eventos = require('../../comun/eventos')
const { guardarAjustes } = require('../../comun/ajustes')
const M = require('./modelo')
const org = require('./ventanilla')
const { crearApp } = require('../../app')

const HOY = '2026-11-23' // la hora fija de las pruebas: lunes 23 nov 2026, 10:00 en Córdoba
before(prepararBase)
after(terminar)

const tarea = (id, extra = {}) => ({ id, texto: 'tarea ' + id, estado: 'por_hacer', quien: 'yo', creada: 1, ...extra })

// ---------- Reglas (modelo.js, las mismas que usa la pantalla) ----------

test('modelo: arranca con Sueltas y Personal, y normalizar agrega Sueltas si falta', () => {
  const d = M.datosIniciales(HOY)
  assert.deepEqual(d.frentes.map((f) => f.id), ['sueltas', 'personal'])
  const viejo = M.normalizar({ frentes: [{ id: 'x', nombre: 'X', icono: '', color: '#fff', tareas: [{ id: 'a', texto: 'algo', estado: 'esperando' }] }] }, HOY)
  assert.equal(viejo.frentes[0].tipo, 'sueltas')
  assert.equal(viejo.frentes[1].tareas[0].estado, 'por_hacer')
  assert.equal(viejo.frentes[1].tareas[0].quien, 'yo')
  assert.equal(viejo.ajustes.limiteHoy, 3)
  assert.equal(M.normalizar('basura', HOY).frentes.length, 2)
})

test('modelo: Anotar va directo a Sueltas (o al frente elegido), con fecha, «necesito a alguien» y suelta de verdad', () => {
  const d = M.datosIniciales(HOY)
  const r = M.anotar(d, '  Pagar la luz ', {}, HOY)
  assert.equal(r.f.id, 'sueltas')
  assert.equal(r.t.texto, 'Pagar la luz')
  assert.equal(r.t.verdadera, undefined)
  const v = M.anotar(d, 'Regar', { verdadera: true, fecha: HOY }, HOY)
  assert.equal(v.t.verdadera, true)
  assert.equal(M.meToca(d, HOY).length, 1)
  const p = M.anotar(d, 'Llamar a Facu', { frente: 'personal', alguien: true, verdadera: true }, HOY)
  assert.equal(p.f.id, 'personal')
  assert.equal(p.t.quien, 'alguien')
  assert.equal(p.t.verdadera, undefined, 'solo las de Sueltas pueden ser sueltas de verdad')
  assert.equal(M.anotar(d, '   '), null)
  assert.equal(d.bandeja.length, 0)
  // pasar a un frente le saca lo de «suelta de verdad»
  assert.ok(M.moverTarea(d, 'sueltas', v.t.id, 'personal', HOY))
  assert.equal(v.t.verdadera, undefined)
})

test('modelo: las ideas no llevan fecha ni cuentan para Hoy, el avance ni el %; se convierten en tarea', () => {
  const d = M.datosIniciales(HOY)
  const i = M.anotar(d, 'Widget de tareas', { idea: true, fecha: HOY, frente: 'personal', alguien: true }, HOY)
  assert.equal(i.t.idea, true)
  assert.equal(i.t.fecha, undefined)
  assert.equal(i.t.quien, 'alguien')
  M.anotar(d, 'Llamar', { frente: 'personal', fecha: HOY }, HOY)
  assert.equal(M.ideasDe(d.frentes[1]).length, 1)
  assert.equal(M.tareasDe(d.frentes[1]).length, 1)
  assert.equal(M.resumen(d, HOY).total, 1)
  i.t.fecha = HOY
  assert.equal(M.toca(i.t, HOY), false)
  M.cambiarTarea(d, 'personal', i.t.id, { idea: false, fecha: HOY }, HOY)
  assert.equal(i.t.idea, undefined)
  assert.equal(i.t.fecha, HOY)
  assert.equal(M.resumen(d, HOY).total, 2, 'ya cuenta como tarea')
  M.cambiarTarea(d, 'personal', i.t.id, { idea: true }, HOY)
  assert.equal(i.t.fecha, undefined, 'pasar a idea le saca la fecha')
})

test('modelo: borrar una tarea y vaciar las hechas de un frente', () => {
  const d = M.datosIniciales(HOY)
  d.frentes[1].tareas.push(tarea('a', { estado: 'hecho' }), tarea('b', { estado: 'hecho' }), tarea('c'))
  assert.equal(M.vaciarHechas(d, 'personal'), 2)
  assert.deepEqual(d.frentes[1].tareas.map((t) => t.id), ['c'])
  assert.equal(M.borrarTarea(d, 'personal', 'c').id, 'c')
  assert.equal(d.frentes[1].tareas.length, 0)
  assert.equal(M.borrarTarea(d, 'personal', 'no'), null)
})

test('modelo: lo de hoy son las tareas con fecha de hoy o vencida (también «necesito a alguien»), sin ideas', () => {
  const d = M.datosIniciales(HOY)
  d.frentes[1].tareas.push(
    tarea('1', { fecha: HOY }), tarea('2', { fecha: '2026-11-01' }), tarea('3', { fecha: '2026-11-24' }),
    tarea('4', { quien: 'delegar', quienNombre: 'Facu', fecha: HOY }), tarea('5', { estado: 'hecho', fecha: HOY }), tarea('6'),
  )
  d.frentes[1].tareas.push(tarea('7', { idea: true, fecha: HOY }))
  assert.deepEqual(M.meToca(d, HOY).map((x) => x.t.id), ['2', '1', '4'])
})

test('modelo: eliminar borra el frente con sus tareas; Sueltas no se elimina ni se finaliza', () => {
  const d = M.datosIniciales(HOY)
  const f = M.nuevoFrente(d, HOY, 'Tumi')
  f.tareas.push(tarea('a'))
  assert.equal(M.eliminarFrente(d, 'sueltas'), null)
  assert.equal(M.finalizarFrente(d, 'sueltas', HOY), null)
  assert.equal(M.eliminarFrente(d, f.id).nombre, 'Tumi')
  assert.equal(d.frentes.some((x) => x.id === f.id), false)
})

test('modelo: lo viejo se simplifica (Bandeja → Sueltas, sin importancia/rapidez/dónde, Delegar → Necesito a alguien)', () => {
  const viejo = {
    formato: 1,
    frentes: [
      { id: 'sueltas', nombre: 'Sueltas', tipo: 'sueltas', tareas: [tarea('s', { imp: 'alta' })] },
      { id: 'tumi', nombre: 'Tumi', tareas: [tarea('t', { quien: 'delegar', quienNombre: 'Facu', imp: 'baja', rapidez: 'lenta', donde: 'calle' })] },
    ],
    bandeja: [{ id: 'b1', texto: 'idea suelta', creada: 5 }, { id: 'b2', texto: 'para Tumi', frente: 'tumi', creada: 6 }],
  }
  const d = M.normalizar(viejo, HOY)
  assert.equal(d.bandeja.length, 0)
  const [su, tumi] = d.frentes
  assert.deepEqual(su.tareas.map((t) => [t.texto, !!t.verdadera]), [['tarea s', true], ['idea suelta', false]])
  assert.deepEqual(tumi.tareas.map((t) => t.texto), ['tarea t', 'para Tumi'])
  const t = tumi.tareas[0]
  assert.equal(t.quien, 'alguien')
  for (const k of ['imp', 'rapidez', 'donde']) assert.equal(t[k], undefined, k)
  // Normalizar otra vez no cambia nada (lo anotado rápido en Sueltas sigue liso).
  assert.deepEqual(M.normalizar(JSON.parse(JSON.stringify(d)), HOY), d)
})

test('modelo: el límite va de 1 a 9 y las fechas se cuentan bien', () => {
  const d = M.datosIniciales(HOY)
  for (let i = 0; i < 20; i++) M.cambiarLimite(d, 1)
  assert.equal(d.ajustes.limiteHoy, 9)
  for (let i = 0; i < 20; i++) M.cambiarLimite(d, -1)
  assert.equal(d.ajustes.limiteHoy, 1)
  assert.equal(M.sumarDias('2026-11-30', 1), '2026-12-01')
  assert.equal(M.cuando('2026-11-22', HOY), 'atrasada')
  assert.equal(M.cuando('2026-11-24', HOY), 'mañana')
})

// ---------- Ventanilla (base) ----------

test('leer sin nada guardado da Sueltas y Personal; guardar y volver a leer', async () => {
  const id = await personaDePrueba()
  const r = await org.leer(id)
  assert.equal(r.hoy, HOY)
  assert.equal(r.actualizado, 0)
  const d = r.datos
  M.anotar(d, 'Pagar la luz')
  const g = await org.guardar(id, d)
  assert.ok(g.actualizado > 0)
  const otra = await org.leer(id)
  assert.equal(otra.datos.frentes[0].tareas[0].texto, 'Pagar la luz')
  assert.equal(otra.actualizado, g.actualizado)
})

test('guardar avisa organizacion.tarea.hecha solo por las que recién se hicieron', async () => {
  const id = await personaDePrueba()
  const { datos: d } = await org.leer(id)
  d.frentes[1].tareas.push(tarea('a', { fecha: HOY }), tarea('b', { fecha: HOY }))
  let g = await org.guardar(id, d)
  const avisos = []
  const soltar = eventos.escuchar('organizacion.tarea.hecha', async (x) => { avisos.push(x) })
  M.marcar(d, 'personal', 'a', 'hecho', HOY)
  g = await org.guardar(id, d, g.actualizado)
  await org.guardar(id, d, g.actualizado) // guardar lo mismo otra vez no vuelve a avisar
  soltar()
  assert.equal(avisos.length, 1)
  assert.equal(avisos[0].usuarioId, id)
  assert.equal(avisos[0].tarea.id, 'a')
  assert.equal(avisos[0].frente.nombre, 'Personal')
})

test('si otro teléfono guardó en el medio, no pisa (409)', async () => {
  const id = await personaDePrueba()
  const { datos: d } = await org.leer(id)
  const a = await org.guardar(id, d)
  await org.guardar(id, d, a.actualizado)
  await assert.rejects(org.guardar(id, d, a.actualizado), (e) => e.estado === 409)
  await assert.rejects(org.guardar(id, { nada: 1 }), /vinieron mal/)
})

test('resumenHoy y marcarHecha (para la tira de Hoy), con la zona de la persona', async () => {
  const id = await personaDePrueba()
  const { datos: d } = await org.leer(id)
  d.frentes[1].tareas.push(tarea('a', { fecha: HOY }), tarea('b', { fecha: '2026-11-24' }))
  await org.guardar(id, d)
  let r = await org.resumenHoy(id)
  assert.deepEqual(r.tareas.map((x) => x.tarea.id), ['a'])
  assert.equal(r.tareas[0].frente.nombre, 'Personal')
  assert.equal(r.limite, 3)
  // En Kiritimati (UTC+14) ya es martes 24: también le toca la «b».
  await guardarAjustes(id, { zonaHoraria: 'Pacific/Kiritimati' })
  r = await org.resumenHoy(id)
  assert.equal(r.hoy, '2026-11-24')
  assert.equal(r.meToca, 2)
  const avisos = []
  const soltar = eventos.escuchar('organizacion.tarea.hecha', async (x) => { avisos.push(x.tarea.id) })
  r = await org.marcarHecha(id, 'personal', 'a')
  soltar()
  assert.deepEqual(avisos, ['a'])
  assert.equal(r.meToca, 1)
  assert.equal(r.hechas, 1)
  await assert.rejects(org.marcarHecha(id, 'personal', 'no-existe'), /no existe/)
})

test('importa Organización de una copia de la app vieja (tabla o datos sueltos)', async () => {
  const id = await personaDePrueba()
  const viejo = { formato: 1, frentes: [{ id: 'tumi', nombre: 'Tumi', icono: '🗺', color: '#3fb0ac', movido: '2026-11-10', tareas: [tarea('x', { fecha: '2026-11-20' })] }], bandeja: [{ id: 'b1', texto: 'algo', creada: 5 }] }
  assert.equal(await org.importar(id, [{ id: 'datos', datos: viejo, actualizado: 9 }]), 1)
  const { datos: d } = await org.leer(id)
  assert.deepEqual(d.frentes.map((f) => f.id), ['sueltas', 'tumi'])
  assert.equal(d.bandeja.length, 0)
  assert.equal(d.frentes[0].tareas[0].texto, 'algo', 'lo de la Bandeja pasa a Sueltas')
  assert.equal((await org.resumenHoy(id)).meToca, 1)
  assert.equal(await org.importar(id, viejo), 1)
  assert.equal(await org.importar(id, []), 0)
  assert.equal(await org.importar(id, null), 0)
})

test('cada persona ve solo lo suyo', async () => {
  const a = await personaDePrueba('Ana')
  const b = await personaDePrueba('Beto')
  const { datos: d } = await org.leer(a)
  M.anotar(d, 'secreto de Ana')
  await org.guardar(a, d)
  assert.equal((await org.leer(b)).datos.frentes[0].tareas.length, 0)
  assert.equal((await org.leer(a)).datos.frentes[0].tareas.length, 1)
})

// ---------- Web ----------

test('web: la pantalla y la API de organización piden sesión y funcionan', async () => {
  const app = crearApp({ logger: false })
  assert.equal((await app.inject({ url: '/api/organizacion' })).statusCode, 401)
  const r = await app.inject({ method: 'POST', url: '/api/sesion/crear-cuenta', payload: { nombre: 'Navil', email: 'org@prueba.com', clave: 'clave-segura' } })
  const cookie = r.headers['set-cookie'].split(';')[0]
  assert.equal((await app.inject({ url: '/organizacion', headers: { cookie } })).statusCode, 200)
  for (const f of ['organizacion.js', 'estilo.css', 'modelo.js']) {
    assert.equal((await app.inject({ url: '/m/organizacion/' + f, headers: { cookie } })).statusCode, 200, f)
  }
  const g = await app.inject({ url: '/api/organizacion', headers: { cookie } })
  const { datos, actualizado, nombre, hoy } = g.json()
  assert.equal(nombre, 'Navil')
  assert.equal(hoy, HOY)
  M.anotar(datos, 'Comprar yerba')
  const p = await app.inject({ method: 'PUT', url: '/api/organizacion', headers: { cookie }, payload: { datos, antes: actualizado } })
  assert.equal(p.statusCode, 200)
  assert.equal(p.json().datos.frentes[0].tareas[0].texto, 'Comprar yerba')
  const viejo = await app.inject({ method: 'PUT', url: '/api/organizacion', headers: { cookie }, payload: { datos, antes: actualizado } })
  assert.equal(viejo.statusCode, 409)
  const mal = await app.inject({ method: 'PUT', url: '/api/organizacion', headers: { cookie }, payload: { otra: 1 } })
  assert.equal(mal.statusCode, 400)
  await app.close()
})

// ---------- La pantalla arranca sin errores (antes faltaba `H` y quedaba en negro) ----------

test('pantalla: organizacion.js se carga sin errores de nombres sin definir', () => {
  const vm = require('node:vm')
  const fs = require('node:fs')
  const path = require('node:path')
  const codigo = fs.readFileSync(path.join(__dirname, 'pantallas', 'organizacion.js'), 'utf8')
  const SEK = { v88: { montar() {} }, api: () => new Promise(() => {}), mensaje() {} }
  const ctx = { window: { OrgModelo: M }, SEK, document: { body: { classList: { add() {} } }, getElementById: () => null }, location: { search: '' }, URLSearchParams }
  ctx.window.SEK = SEK
  assert.doesNotThrow(() => vm.runInNewContext(codigo, ctx))
})

test('pantalla: esconder la cabecera es solo de Organización (Hoy también carga estilo.css)', () => {
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, 'pantallas', 'estilo.css'), 'utf8')
  for (const linea of css.split('\n')) if (/\.cabecera|\.dia-mini|main\.contenido/.test(linea) && /[{]/.test(linea)) assert.match(linea, /^\.org-pagina /, linea)
})

test('0.40: Hoy muestra solo el resumen chiquito (陣 + 今 + 済) y el frente no tiene «Nota rápida»', () => {
  const fs = require('fs'); const path = require('path')
  const hoy = fs.readFileSync(path.join(__dirname, '..', 'dia', 'pantallas', 'hoy.js'), 'utf8')
  assert.match(hoy, /fr-cajita-mini/)
  assert.match(hoy, /今 \$\{n\} hoy/)
  assert.match(hoy, /済 \$\{o\.porcentaje/)
  assert.doesNotMatch(hoy, /fr-mini-lista/)
  const org = fs.readFileSync(path.join(__dirname, 'pantallas', 'organizacion.js'), 'utf8')
  assert.doesNotMatch(org, /Nota rápida/)
})
