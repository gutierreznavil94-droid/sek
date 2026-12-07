// Cuentas puras de «Apps bloqueadas» (sin pantalla ni Android): las usa bloqueadas.js y las prueba pruebas.test.js.
// La regla de verdad (contraseña + 2 h sin intentos) la hace Android (Bloqueo.java); esto es solo para mostrarla.
;(function (raiz) {
  'use strict'
  const ESPERA_MS = 2 * 60 * 60 * 1000

  /** Milisegundos que faltan para poder desbloquear (0 = ya se puede). Sin intentos nunca = 0. */
  function falta(ultimo, ahora) {
    if (!ultimo || ultimo <= 0) return 0
    return Math.max(0, ultimo + ESPERA_MS - ahora)
  }

  /** «1 h 48 min», «12 min», «1 h». Redondea para arriba (nunca dice 0 min si falta algo). */
  function duracion(ms) {
    const min = Math.max(0, Math.ceil(ms / 60000))
    const h = Math.floor(min / 60)
    const m = min % 60
    if (!h) return `${m} min`
    return m ? `${h} h ${m} min` : `${h} h`
  }

  /** Corto para el botón: «1 h 48», «12 min». */
  function corto(ms) {
    const min = Math.max(0, Math.ceil(ms / 60000))
    const h = Math.floor(min / 60)
    const m = min % 60
    if (!h) return `${m} min`
    return `${h} h ${String(m).padStart(2, '0')}`
  }

  /** «hoy 22:20», «ayer 09:05» o «3 dic 14:00». */
  function cuando(ms, ahora) {
    const d = new Date(ms)
    const hoy = new Date(ahora)
    const hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    const mismoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
    if (mismoDia(d, hoy)) return `hoy ${hora}`
    const ayer = new Date(ahora); ayer.setDate(ayer.getDate() - 1)
    if (mismoDia(d, ayer)) return `ayer ${hora}`
    const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
    return `${d.getDate()} ${MES[d.getMonth()]} ${hora}`
  }

  /** La línea de abajo del nombre de cada app. */
  function linea(app, ahora) {
    const f = falta(app.ultimo, ahora)
    if (f > 0) return `Último intento: ${cuando(app.ultimo, ahora)} · faltan ${duracion(f)}`
    if (app.ultimo > 0) return `Sin intentos hace ${duracion(ahora - app.ultimo)}`
    return 'Sin intentos desde que la bloqueaste'
  }

  const api = { ESPERA_MS, falta, duracion, corto, cuando, linea }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.SEK = { ...(raiz.SEK || {}), bloqueo: api }
})(typeof window !== 'undefined' ? window : globalThis)
