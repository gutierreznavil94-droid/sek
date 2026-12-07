'use strict'
/** Direcciones web del módulo juego. Reciben el pedido, llaman a la ventanilla y responden. */
const v = require('./ventanilla')
const { requiereUsuario } = require('../../comun/sesion')
const { pagina } = require('../../comun/pantalla/servir')

module.exports = async function rutasJuego(app) {
  const conUsuario = { preHandler: requiereUsuario }

  app.get('/juego', conUsuario, async (pedido, respuesta) => pagina(respuesta, 'juego', 'juego.html'))

  app.get('/juego/apps', conUsuario, async (pedido, respuesta) => pagina(respuesta, 'juego', 'apps.html'))
  // «Apps bloqueadas»: todo vive en Android (plugin Sek: bloqueo*), así «Empezar de cero» no lo borra. Solo la página.
  app.get('/juego/bloqueadas', conUsuario, async (pedido, respuesta) => pagina(respuesta, 'juego', 'bloqueadas.html'))
  app.get('/api/juego/vigia', conUsuario, async (pedido) => ({ vigia: await v.vigia(pedido.usuario.id) }))
  app.put('/api/juego/vigia', {
    ...conUsuario,
    schema: { body: { type: 'object', required: ['activo', 'repetir', 'apps'], properties: {
      activo: { type: 'boolean' }, repetir: { type: 'integer' },
      apps: { type: 'array', maxItems: 60, items: { type: 'object', required: ['paquete'], properties: { paquete: { type: 'string', maxLength: 200 }, nombre: { type: 'string', maxLength: 80 }, minutos: { type: 'integer', minimum: 1, maximum: 600 } } } },
    } } },
  }, async (pedido) => ({ vigia: await v.guardarVigia(pedido.usuario.id, pedido.body) }))
  app.get('/api/juego', conUsuario, async (pedido) => v.resumen(pedido.usuario.id))
  // El ⚙ de la pantalla: los límites de juego (los mismos de Más → Ajustes).
  app.put('/api/juego/limites', {
    ...conUsuario,
    schema: { body: { type: 'object', required: ['limiteJuegoSemana', 'limiteJuegoFinde'], properties: { limiteJuegoSemana: { type: 'number' }, limiteJuegoFinde: { type: 'number' }, avisoJuegoPorcentaje: { type: 'number' } } } },
  }, async (pedido) => {
    await v.guardarLimites(pedido.usuario.id, pedido.body)
    return v.resumen(pedido.usuario.id)
  })
  app.get('/api/juego/historial', {
    ...conUsuario, schema: { querystring: { type: 'object', properties: { cantidad: { type: 'integer', minimum: 1, maximum: 3000 } } } },
  }, async (pedido) => ({ sesiones: await v.historial(pedido.usuario.id, pedido.query.cantidad || 30) }))
  app.post('/api/juego/empezar', conUsuario, async (pedido) => { await v.empezar(pedido.usuario.id); return v.resumen(pedido.usuario.id) })
  app.post('/api/juego/pausar', conUsuario, async (pedido) => { await v.pausar(pedido.usuario.id); return v.resumen(pedido.usuario.id) })
  app.post('/api/juego/seguir', conUsuario, async (pedido) => { await v.seguir(pedido.usuario.id); return v.resumen(pedido.usuario.id) })
  app.post('/api/juego/terminar', conUsuario, async (pedido) => {
    await v.terminar(pedido.usuario.id, (pedido.body && pedido.body.nota) || null)
    return v.resumen(pedido.usuario.id)
  })
  app.post('/api/juego/manual', {
    ...conUsuario,
    schema: { body: { type: 'object', required: ['inicio', 'fin'], properties: { inicio: { type: 'number' }, fin: { type: 'number' }, nota: { type: 'string' } } } },
  }, async (pedido) => {
    await v.agregarManual(pedido.usuario.id, pedido.body)
    return v.resumen(pedido.usuario.id)
  })
  app.put('/api/juego/sesiones/:id', {
    ...conUsuario,
    schema: { body: { type: 'object', required: ['inicio', 'fin', 'motivo'], properties: { inicio: { type: 'number' }, fin: { type: 'number' }, motivo: { type: 'string', maxLength: 300 } } } },
  }, async (pedido) => {
    await v.corregir(pedido.usuario.id, Number(pedido.params.id), pedido.body)
    return v.resumen(pedido.usuario.id)
  })
  app.delete('/api/juego/sesiones/:id', conUsuario, async (pedido) => {
    await v.borrar(pedido.usuario.id, Number(pedido.params.id), 'Borrada desde Juego')
    return v.resumen(pedido.usuario.id)
  })
}
