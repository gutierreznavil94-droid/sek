'use strict'
/**
 * SEK · arma la app (el enrutador de comun/) y registra las rutas de cada módulo. Corre en el celu.
 * Para sumar un módulo: requerir su rutas.js y registrarlo abajo (y, si necesita datos al crear
 * una cuenta, anotar su función en sesion.alCrearCuenta).
 */
const { crearEnrutador } = require('./comun/enrutador')
const errores = require('./comun/errores')
const sesion = require('./comun/sesion')
const servir = require('./comun/pantalla/servir')

// Módulos
const juego = require('./modulos/juego/rutas')
const cuentas = require('./modulos/cuentas/rutas')
const xp = require('./modulos/xp/rutas')
const organizacion = require('./modulos/organizacion/rutas')
const ciclo = require('./modulos/ciclo/rutas')
const cicloVentanilla = require('./modulos/ciclo/ventanilla')
const dia = require('./modulos/dia/rutas')
const diaVentanilla = require('./modulos/dia/ventanilla')

// Datos iniciales de cada cuenta nueva (una sola vez, al cargar app.js).
sesion.alCrearCuenta.push((usuarioId, tx) => cicloVentanilla.sembrar(usuarioId, tx))
const sueno = require('./modulos/sueno/rutas')
const habitos = require('./modulos/habitos/rutas')
const habitosVentanilla = require('./modulos/habitos/ventanilla')

// Datos iniciales al crear una cuenta
sesion.alCrearCuenta.push((id, tx) => habitosVentanilla.sembrar(id, tx))
const comida = require('./modulos/comida/rutas')
const comidaVentanilla = require('./modulos/comida/ventanilla')
const temas = require('./modulos/temas/rutas')
const entreno = require('./modulos/entreno/rutas')
const desafios = require('./modulos/desafios/rutas')
const entrenoVentanilla = require('./modulos/entreno/ventanilla')
const progreso = require('./modulos/progreso/rutas')
const copia = require('./modulos/copia/rutas')
const avisos = require('./modulos/avisos/rutas')

// Datos iniciales al crear una cuenta.
sesion.alCrearCuenta.push((id, tx) => entrenoVentanilla.sembrar(id, tx))
sesion.alCrearCuenta.push((usuarioId, tx) => diaVentanilla.sembrar(usuarioId, tx))

// dia escucha los avisos de ciclo, sueno y entreno (pilares) y usa lo que le conectan los módulos que llegan después.
diaVentanilla.conectar({ planComida: comidaVentanilla.planDelDia, faltantesSeries: entrenoVentanilla.faltantesDelDia })
diaVentanilla.escucharAvisos()
// Los feriados (dia) usan el límite de juego de finde. juego no requiere dia: se lo conecta acá.
require('./modulos/juego/ventanilla').conectar({ esFeriado: diaVentanilla.esFeriado })
// Botones Tensión y No cumplí de Hoy (los da desafios; dia no lo requiere).
diaVentanilla.conectar({ desafiosHoy: require('./modulos/desafios/ventanilla').pendientes })

/** Modo sueño: ninguna pantalla se ve (salvo la del modo); manda a /sueno/modo. La regla está en dia (tablero.js). */
async function bloqueoSueno(pedido, respuesta) {
  if (pedido.method !== 'GET' || !diaVentanilla.esPaginaBloqueable(pedido.url)) return
  const usuario = await sesion.usuarioDeToken(sesion.leerCookie(pedido))
  if (usuario && await diaVentanilla.enModoSueno(usuario.id)) return respuesta.redirect('/sueno/modo')
}

function crearApp(opciones = {}) {
  const app = crearEnrutador({ logger: opciones.logger ?? true })
  app.setErrorHandler(errores.manejador)
  app.addHook('preHandler', bloqueoSueno)

  // Lo común
  app.register(servir.rutas)
  app.register(sesion.rutas)
  app.get('/', async (pedido, respuesta) => respuesta.redirect('/hoy'))
  app.get('/entrar', async (pedido, respuesta) => servir.paginaComun(respuesta, 'entrar.html'))

  // Módulos
  app.register(juego)
  app.register(cuentas)
  app.register(xp)
  app.register(organizacion)
  app.register(ciclo)
  app.register(sueno)
  app.register(habitos)
  app.register(comida)
  app.register(temas)
  app.register(entreno)
  app.register(dia)
  app.register(desafios)
  app.register(progreso)
  app.register(copia)
  app.register(avisos)

  return app
}

module.exports = { crearApp }
