/**
 * Organización · las reglas, sin pantalla y sin base. Traído de src/organizacion/modelo.ts y sugerir.ts.
 *
 * Corre en los dos lados con el mismo código:
 *   - en el servidor: `require('./modelo')` (lo usa ventanilla.js para validar, «Hoy me toca a mí» y los avisos);
 *   - en el navegador: `<script src="/m/organizacion/modelo.js">` deja `window.OrgModelo` (lo usa la pantalla).
 *
 * Las funciones que cambian algo modifican los datos que reciben (quien llama guarda después).
 * Formato de los datos: ver LEEME.md.
 */
;(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica()
  else raiz.OrgModelo = fabrica()
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict'

  const LIMITE_SUELTAS = 5
  const COLORES = ['#C8102E', '#78BD97', '#e0a23a', '#9b7bd4', '#3fb0ac', '#d9822b', '#c9a227', '#e06c9f']
  const ICONOS_FRENTE = ['💡', '🗺', '🏢', '🎨', '🧮', '🙋', '📦', '🏠', '📚', '🔷']
  const AJUSTES = { limiteHoy: 3, sugerir: true, vista: 'todo' }

  // ---------- Fechas (días «AAAA-MM-DD») ----------

  function diaLocal(d = new Date()) {
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const n = String(d.getDate()).padStart(2, '0')
    return `${d.getFullYear()}-${m}-${n}`
  }

  function sumarDias(dia, n) {
    const [a, m, d] = dia.split('-').map(Number)
    const x = new Date(Date.UTC(a, m - 1, d + n))
    return x.toISOString().slice(0, 10)
  }

  /** Días entre dos fechas (b − a). */
  function diasEntre(a, b) {
    const [a1, m1, d1] = a.split('-').map(Number)
    const [a2, m2, d2] = b.split('-').map(Number)
    return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 864e5)
  }

  /** «atrasada», «hoy», «mañana», «en 5 días». */
  function cuando(fecha, hoy) {
    const d = diasEntre(hoy, fecha)
    return d < 0 ? 'atrasada' : d === 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${d} días`
  }

  function nuevoId(prefijo = 't') {
    return prefijo + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  }

  // ---------- Datos ----------

  function frenteSueltas(hoy) {
    return { id: 'sueltas', nombre: 'Sueltas', tipo: 'sueltas', icono: '', color: '#C8102E', sub: 'Cosas sin proyecto', movido: hoy, tareas: [] }
  }

  /** Lo que ve alguien la primera vez: Sueltas y Personal, vacíos. */
  function datosIniciales(hoy) {
    return {
      formato: 1,
      frentes: [frenteSueltas(hoy), { id: 'personal', nombre: 'Personal', icono: '🙋', color: '#78BD97', sub: 'Cosas mías', movido: hoy, tareas: [] }],
      archivados: [],
      bandeja: [],
      ajustes: { ...AJUSTES },
    }
  }

  const esObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x)

  /**
   * Toma lo que haya guardado (o nada) y devuelve datos válidos. Acá van las migraciones:
   * solo suman lo que falta, nunca borran lo cargado. `ahora` (ms) es para las tareas sin fecha de creación.
   */
  function normalizar(x, hoy, ahora = Date.now()) {
    if (!esObj(x) || !Array.isArray(x.frentes)) return datosIniciales(hoy)
    const d = x
    d.formato = 1
    d.frentes = d.frentes.filter(esObj)
    d.archivados = Array.isArray(d.archivados) ? d.archivados.filter(esObj) : []
    d.bandeja = Array.isArray(d.bandeja) ? d.bandeja.filter((it) => esObj(it) && typeof it.texto === 'string') : []
    d.ajustes = { ...AJUSTES, ...(esObj(d.ajustes) ? d.ajustes : {}) }
    for (const f of [...d.frentes, ...d.archivados]) {
      f.id = String(f.id || nuevoId('f'))
      f.nombre = typeof f.nombre === 'string' && f.nombre.trim() ? f.nombre : 'Frente'
      f.tareas = Array.isArray(f.tareas) ? f.tareas.filter(esObj) : []
      f.movido = f.movido || hoy
      for (const t of f.tareas) {
        t.id = String(t.id || nuevoId())
        t.texto = typeof t.texto === 'string' ? t.texto : ''
        t.quien = t.quien || 'yo'
        t.estado = t.estado === 'hecho' ? 'hecho' : 'por_hacer'
        t.creada = t.creada || ahora
      }
    }
    if (!d.frentes.some((f) => f.tipo === 'sueltas')) d.frentes.unshift(frenteSueltas(hoy))
    simplificar(d, ahora)
    return d
  }

  /**
   * Organización simple (0.35, formato 2), pedido por Navil:
   * - No hay más Bandeja: lo que había pasa a Sueltas (o al frente que tenía elegido) como «anotada rápido».
   * - Lo que ya estaba en Sueltas antes del cambio era suelta «de verdad» (verdadera: true, el ícono ↻).
   * - Se borran importancia, rapidez y dónde. «Delegar» pasa a «Necesito a alguien».
   */
  function simplificar(d, ahora) {
    const SU = d.frentes.find((f) => f.tipo === 'sueltas')
    if ((d.formato_simple || 0) < 2) for (const t of SU.tareas) if (t.verdadera === undefined) t.verdadera = true
    for (const it of d.bandeja) {
      const f = (it.frente && d.frentes.find((x) => x.id === it.frente)) || SU
      f.tareas.push({ id: nuevoId(), texto: String(it.texto).trim(), estado: 'por_hacer', quien: 'yo', creada: it.creada || ahora })
    }
    d.bandeja = []
    d.formato_simple = 2
    for (const f of [...d.frentes, ...d.archivados]) for (const t of f.tareas) {
      delete t.imp; delete t.rapidez; delete t.donde
      if (t.quien === 'delegar') t.quien = 'alguien'
      if (t.quien !== 'yo' && t.quien !== 'alguien') t.quien = 'yo'
      if (t.verdadera !== true) delete t.verdadera
      if (t.idea !== true) delete t.idea
      else delete t.fecha
    }
  }

  // ---------- Consultas ----------

  const buscarFrente = (d, id) => d.frentes.find((f) => f.id === id) || d.archivados.find((f) => f.id === id)

  function buscarTarea(d, fid, tid) {
    const f = buscarFrente(d, fid)
    const t = f && f.tareas.find((x) => x.id === tid)
    return f && t ? { f, t } : null
  }

  /**
   * Lo de hoy: tareas (no ideas) con fecha de hoy o vencida, y no hechas. Desde 0.39 también las de
   * «Necesito a alguien»: ya no hay Delegar, así que siguen siendo tuyas (Navil, 2026-12-03).
   */
  function toca(t, hoy) {
    return !t.idea && t.estado !== 'hecho' && !!t.fecha && t.fecha <= hoy
  }

  function meToca(d, hoy) {
    const r = []
    for (const f of d.frentes) for (const t of f.tareas) if (toca(t, hoy)) r.push({ f, t })
    return r.sort((a, b) => (a.t.fecha < b.t.fecha ? -1 : a.t.fecha > b.t.fecha ? 1 : 0))
  }

  /** Las ideas no son tareas: no cuentan para el avance, Hoy ni el %. */
  const tareasDe = (f) => f.tareas.filter((t) => !t.idea)
  const ideasDe = (f) => f.tareas.filter((t) => t.idea)

  function avance(f) {
    const ts = tareasDe(f)
    return ts.length ? Math.round((100 * ts.filter((t) => t.estado === 'hecho').length) / ts.length) : 0
  }

  /** Lo que sigue en un frente: primero lo que toca hoy, después lo que tiene fecha, después el resto. */
  function proxima(f, hoy) {
    const peso = (t) => (toca(t, hoy) ? 0 : t.fecha ? 1 : 2)
    return tareasDe(f).filter((t) => t.estado !== 'hecho').sort((a, b) => peso(a) - peso(b) || (a.fecha || '9').localeCompare(b.fecha || '9'))[0]
  }

  function resumen(d, hoy) {
    const total = d.frentes.reduce((a, f) => a + tareasDe(f).length, 0)
    const hechas = d.frentes.reduce((a, f) => a + tareasDe(f).filter((t) => t.estado === 'hecho').length, 0)
    return { meToca: meToca(d, hoy).length, bandeja: d.bandeja.length, hechas, total, porcentaje: total ? Math.round((100 * hechas) / total) : 0 }
  }

  /** Tareas que están hechas en `despues` y no lo estaban en `antes` (para avisar 'organizacion.tarea.hecha'). */
  function recienHechas(antes, despues) {
    const ya = new Set()
    for (const f of [...antes.frentes, ...antes.archivados]) for (const t of f.tareas) if (t.estado === 'hecho') ya.add(t.id)
    const r = []
    for (const f of [...despues.frentes, ...despues.archivados]) for (const t of f.tareas) if (t.estado === 'hecho' && !ya.has(t.id)) r.push({ f, t })
    return r
  }

  // ---------- Cambios ----------

  /**
   * Anotar (el + verde): la tarea va directo al frente elegido, o a Sueltas.
   * op: { frente?, fecha?: 'AAAA-MM-DD', alguien?: true, verdadera?: true (suelta de verdad, ↻), idea?: true (💡, sin fecha) }
   */
  function anotar(d, texto, op = {}, hoy) {
    const tx = String(texto || '').trim()
    if (!tx) return null
    const f = (op.frente && d.frentes.find((x) => x.id === op.frente)) || d.frentes.find((x) => x.tipo === 'sueltas')
    const t = { id: nuevoId(), texto: tx, estado: 'por_hacer', quien: op.alguien ? 'alguien' : 'yo', creada: Date.now() }
    if (op.idea) t.idea = true
    else if (op.fecha) t.fecha = op.fecha
    if (op.verdadera && f.tipo === 'sueltas') t.verdadera = true
    f.tareas.push(t)
    if (hoy) f.movido = hoy
    return { f, t }
  }

  function borrarTarea(d, fid, tid) {
    const x = buscarTarea(d, fid, tid)
    if (!x) return null
    x.f.tareas = x.f.tareas.filter((t) => t !== x.t)
    return x.t
  }

  /** «Vaciar»: borra las hechas de un frente (limpieza). Devuelve cuántas borró. */
  function vaciarHechas(d, fid) {
    const f = buscarFrente(d, fid)
    if (!f) return 0
    const n = f.tareas.filter((t) => t.estado === 'hecho').length
    f.tareas = f.tareas.filter((t) => t.estado !== 'hecho')
    return n
  }

  function marcar(d, fid, tid, estado, hoy, ahora = Date.now()) {
    const x = buscarTarea(d, fid, tid)
    if (!x) return null
    x.t.estado = estado
    if (estado === 'hecho') x.t.hecha = ahora
    else delete x.t.hecha
    x.f.movido = hoy
    return x.t
  }

  const CAMPOS_TAREA = ['texto', 'quien', 'fecha', 'verdadera', 'idea']

  /** Cambia campos de una tarea. Un valor vacío ('' o undefined o false) borra el campo (sin fecha = libre). */
  function cambiarTarea(d, fid, tid, cambios, hoy) {
    const x = buscarTarea(d, fid, tid)
    if (!x) return null
    for (const [k, v] of Object.entries(cambios)) {
      if (!CAMPOS_TAREA.includes(k)) continue
      if (k === 'texto') { if (v && v.trim()) x.t.texto = v.trim(); continue }
      if (v === undefined || v === '' || v === false) delete x.t[k]
      else x.t[k] = v
    }
    if (x.t.quien !== 'alguien') x.t.quien = 'yo'
    if (x.t.idea) delete x.t.fecha
    delete x.t.quienNombre
    x.f.movido = hoy
    return x.t
  }

  function moverTarea(d, fid, tid, destino, hoy) {
    const x = buscarTarea(d, fid, tid)
    const g = d.frentes.find((f) => f.id === destino)
    if (!x || !g || g === x.f) return false
    x.f.tareas = x.f.tareas.filter((t) => t !== x.t)
    g.tareas.push(x.t)
    if (g.tipo !== 'sueltas') delete x.t.verdadera
    x.f.movido = hoy
    g.movido = hoy
    return true
  }

  function nuevoFrente(d, hoy, nombre = 'Frente nuevo') {
    const f = { id: nuevoId('f'), nombre, icono: '💡', color: COLORES[d.frentes.length % COLORES.length], sub: '', movido: hoy, tareas: [] }
    d.frentes.push(f)
    return f
  }

  function cambiarFrente(d, fid, cambios) {
    const f = buscarFrente(d, fid)
    if (!f) return
    const ok = {}
    for (const k of ['nombre', 'icono', 'color', 'sub', 'nota']) if (cambios[k] !== undefined) ok[k] = cambios[k]
    if (ok.nombre !== undefined && !String(ok.nombre).trim()) delete ok.nombre
    Object.assign(f, ok)
  }

  function finalizarFrente(d, fid, hoy) {
    const i = d.frentes.findIndex((f) => f.id === fid)
    if (i < 0 || d.frentes[i].tipo === 'sueltas') return null
    const [f] = d.frentes.splice(i, 1)
    f.finalizado = hoy
    d.archivados.push(f)
    return f
  }

  function reabrirFrente(d, fid, hoy) {
    const i = d.archivados.findIndex((f) => f.id === fid)
    if (i < 0) return null
    const [f] = d.archivados.splice(i, 1)
    delete f.finalizado
    f.movido = hoy
    d.frentes.push(f)
    return f
  }

  /** Elimina el frente y sus tareas (lo confirmó Navil). Sueltas no se elimina. */
  function eliminarFrente(d, fid) {
    const f = buscarFrente(d, fid)
    if (!f || f.tipo === 'sueltas') return null
    d.frentes = d.frentes.filter((x) => x.id !== fid)
    d.archivados = d.archivados.filter((x) => x.id !== fid)
    return f
  }

  function moverFrente(d, fid, dir) {
    const i = d.frentes.findIndex((f) => f.id === fid)
    const j = i + dir
    if (i < 0 || j < 0 || j >= d.frentes.length) return
    ;[d.frentes[i], d.frentes[j]] = [d.frentes[j], d.frentes[i]]
  }

  function cambiarLimite(d, delta) {
    d.ajustes.limiteHoy = Math.min(9, Math.max(1, (d.ajustes.limiteHoy || 3) + delta))
    return d.ajustes.limiteHoy
  }

  return {
    LIMITE_SUELTAS, COLORES, ICONOS_FRENTE,
    diaLocal, sumarDias, diasEntre, cuando, nuevoId,
    datosIniciales, normalizar,
    buscarFrente, buscarTarea, toca, meToca, tareasDe, ideasDe, avance, proxima, resumen, recienHechas,
    anotar, borrarTarea, vaciarHechas, marcar, cambiarTarea, moverTarea,
    nuevoFrente, cambiarFrente, finalizarFrente, reabrirFrente, eliminarFrente, moverFrente, cambiarLimite,
  }
})
