'use strict'
/**
 * Avisos · datos. No tiene tablas propias: lo guarda en los ajustes de la persona (comun/ajustes.js):
 * `avisos` (cada aviso: modo, hora, vibrar), `avisosPropios` y `avisoJuegoPorcentaje` (el % del primer aviso de Juego).
 * Solo lo usa su ventanilla.
 */
const { obtenerAjustes, guardarAjustes } = require('../../comun/ajustes')

const leer = (usuarioId, tx = null) => obtenerAjustes(usuarioId, tx)
const guardar = (usuarioId, cambios, tx = null) => guardarAjustes(usuarioId, cambios, tx)

module.exports = { leer, guardar }
