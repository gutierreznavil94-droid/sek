'use strict'
/** Direcciones web del módulo avisos (Más → Alarmas). Reciben el pedido, llaman a la ventanilla y responden. */
const v = require('./ventanilla')
const { requiereUsuario } = require('../../comun/sesion')
const { pagina } = require('../../comun/pantalla/servir')

const HORA = { type: ['string', 'null'], maxLength: 5 }
const MODO = { type: 'string', enum: ['notificacion', 'alarma', 'nada'] }
const PROPIO = { type: 'object', required: ['nombre', 'hora', 'dias', 'modo'], properties: {
  nombre: { type: 'string', maxLength: 60 }, hora: { type: 'string', maxLength: 5 }, modo: MODO, vibrar: { type: 'boolean' },
  dias: { type: 'array', maxItems: 7, items: { type: 'integer', minimum: 0, maximum: 6 } },
} }

module.exports = async function rutasAvisos(app) {
  const conUsuario = { preHandler: requiereUsuario }

  app.get('/alarmas', conUsuario, async (pedido, respuesta) => pagina(respuesta, 'avisos', 'alarmas.html'))
  app.get('/api/avisos', conUsuario, async (pedido) => v.pantalla(pedido.usuario.id))
  app.put('/api/avisos/:tipo', {
    ...conUsuario,
    schema: { body: { type: 'object', properties: { modo: MODO, hora: HORA, vibrar: { type: 'boolean' }, porcentaje: { type: 'integer' } } } },
  }, async (pedido) => v.guardarAviso(pedido.usuario.id, pedido.params.tipo, pedido.body || {}))
  app.post('/api/avisos/propios', { ...conUsuario, schema: { body: PROPIO } }, async (pedido) => v.guardarPropio(pedido.usuario.id, pedido.body))
  app.put('/api/avisos/propios/:id', { ...conUsuario, schema: { body: PROPIO } }, async (pedido) => v.guardarPropio(pedido.usuario.id, { ...pedido.body, id: pedido.params.id }))
  app.delete('/api/avisos/propios/:id', conUsuario, async (pedido) => v.borrarPropio(pedido.usuario.id, pedido.params.id))
  // Lo que la pantalla le pasa a Android: los próximos 7 días (más los de Juego si estás jugando) y solo los de Juego.
  app.get('/api/avisos/proximos', conUsuario, async (pedido) => ({ avisos: await v.proximos(pedido.usuario.id) }))
  app.get('/api/avisos/juego', conUsuario, async (pedido) => ({ avisos: await v.avisosJuego(pedido.usuario.id) }))
}
