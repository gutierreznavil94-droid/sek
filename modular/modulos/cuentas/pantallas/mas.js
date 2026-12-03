// Pantalla Más (0.22, ordenada por Navil): buscador, aviso de copia y tres grupos de cuadros, solo para configurar. Solo están las secciones que ya andan en la app nueva (lo que no
// funciona no se muestra). Cada pantalla es de su módulo: acá va solo el link.
(function () {
  'use strict'
  const { api, $, seguro } = SEK
  const { esc } = SEK.v88
  SEK.v88.montar({ activo: 'mas', companero: 'esquina' })

  /**
   * Más es solo para CONFIGURAR (Navil, 29/11): lo que ya se abre desde Hoy, Progreso o la barra no se repite acá
   * (Metas, Sueño, Nivel y XP, Organización, Mi código, Comida; Mis rutinas = mantener apretado el pilar
   * Entrenamiento en Hoy). Tres grupos de cuadros; la descripción no se ve, la usa el buscador.
   */
  const GRUPOS = [
    { titulo: 'Tu camino', sub: 'quién querés ser', items: [
      { a: '/ciclo/identidad', k: '心', t: 'Identidad', d: 'Visión y obstáculos', claves: 'identidad vision obstaculos quien soy' },
      { a: '/ciclo/atributos', k: '力', t: 'Atributos', d: 'Tus cinco áreas', claves: 'atributos areas stats fuerza' },
      { a: '/ciclo/objetivos', k: '段', t: 'Objetivos y fases', d: 'Qué buscás en cada etapa', claves: 'objetivos fases etapas 30 dias disciplina constancia' },
    ] },
    { titulo: 'Tu plan', sub: 'cómo lo hacés cada día', items: [
      { a: '/horario', k: '時', t: 'Mi horario', d: 'Bloques fijos de la semana', claves: 'horario bloques colegio facultad trabajo cursada semana' },
      { a: '/entreno/series', k: '数', t: 'Contadores', d: 'Flexiones y dominadas', claves: 'contadores flexiones dominadas series cuota extra' },
      { a: '/desafios', k: '挑', t: 'Desafíos', d: 'Tensión, No cumplí, 3·2·1 y Tajo', claves: 'desafios tension no cumpli caida duelo tajo 321 tres dos uno empezar frase' },
      { a: '/alarmas', k: '鐘', t: 'Alarmas', d: 'Notificación, alarma o nada', claves: 'alarmas avisos notificaciones despertador sonar vibrar alistarse dormir entreno juego revision horario' },
    ] },
    { titulo: 'La app', chica: true, items: [
      { a: '/temas', icono: 'icono-tema', k: '彩', t: 'Tema', d: 'Tema y nombres', claves: 'tema temas colores apariencia shinobi subir propio nombres nombre app fases disciplina constancia' },
      { a: '/mas/ajustes', icono: 'icono-ajustes', k: '設', t: 'Ajustes', d: 'Juego, forja, lluvia', claves: 'ajustes configuracion limite juego zona horaria semana lunes aviso minutos lluvia fondo resta no cumplido xp forja habitos' },
      { a: '/mas/copia', icono: 'icono-copia', k: '写', t: 'Copia', d: 'Exportar e importar', claves: 'copia seguridad backup exportar importar json texto guardar datos app vieja traer' },
      { a: '/mas/historial', icono: 'icono-historial', k: '歴', t: 'Historial', d: 'Lo que cambió', claves: 'historial cambios registro corregir anulado' },
      { a: '/ciclo', icono: 'icono-ciclo', k: '始', t: 'Nuevo ciclo', d: 'Día 1 y otros 90', claves: 'fecha inicio nuevo ciclo dia 1 empezar 90 dias reiniciar' },
      { cero: true, k: '零', t: 'Empezar de cero', d: 'Borrar todo y empezar desde 0', claves: 'empezar de cero borrar todo resetear reiniciar limpiar vaciar datos desde 0 nueva instalar' },
    ] },
  ]

  const normalizar = (x) => String(x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
  const coincide = (s, q) => !normalizar(q) || normalizar(q).split(/\s+/).every((p) => normalizar(`${s.t} ${s.d} ${s.claves}`).includes(p))
  const icono = (s) => { try { const i = SEK.icono && SEK.icono(s.icono); if (i && i !== s.icono) return i } catch (e) { /* respaldo */ } return s.k }

  let copiaPendiente = false
  const cuadro = (s) => s.cero
    ? `<button type="button" class="mas-sis cero" data-cero aria-label="${esc(s.t)}: ${esc(s.d)}"><span class="mas-sis-icono" aria-hidden="true">${s.k}</span><span class="mas-sis-nombre">${esc(s.t)}</span></button>`
    : `<a class="mas-sis ${s.a === '/mas/copia' && copiaPendiente ? 'pendiente' : ''}" href="${s.a}" aria-label="${esc(s.t)}: ${esc(s.d)}"><span class="mas-sis-icono" aria-hidden="true">${icono(s)}</span><span class="mas-sis-nombre">${esc(s.t)}</span></a>`
  function pintar() {
    const q = $('#buscar').value
    $('#borrar').hidden = !q
    const grupos = GRUPOS.map((g) => ({ ...g, items: g.items.filter((s) => coincide(s, q)) })).filter((g) => g.items.length)
    $('#aviso-copia').hidden = !copiaPendiente || !!q
    $('#grupos').innerHTML = grupos.map((g) => `<section class="mas-grupo"><h2 class="mas-grupo-titulo">${esc(g.titulo)}${g.sub ? ` <small>${esc(g.sub)}</small>` : ''}</h2><nav class="mas-sistema${g.chica ? ' chica' : ''}" aria-label="${esc(g.titulo)}">${g.items.map(cuadro).join('')}</nav></section>`).join('')
    $('#nada').hidden = grupos.length > 0
  }

  /**
   * Empezar de cero (0.41, Navil): hoja con qué se borra, «Copiar todo como texto antes» y un botón que hay que
   * MANTENER APRETADO 3 segundos (si soltás antes, no pasa nada). Al terminar: borra todo (POST
   * /api/cuentas/empezar-de-cero), limpia lo guardado en el navegador (menos la sesión) y abre Hoy con el aviso.
   */
  const MANTENER_MS = 3000
  function empezarDeCero() {
    const h = SEK.v88.hoja('¿Empezar de cero?', `
      <p class="chico texto-2">Se borra <b>todo</b> de este teléfono: XP, tareas, rutinas, entrenos, sueño, comida, alarmas y ajustes. SEK queda como recién instalada, en el día 0. <b>No se puede deshacer.</b></p>
      <button type="button" class="boton ancho" data-copiar>写 Copiar todo como texto antes</button>
      <textarea class="cero-copia" rows="4" readonly hidden></textarea>
      <button type="button" class="boton peligro ancho cero-mantener" data-mantener><span class="cero-relleno" aria-hidden="true"></span><span class="cero-texto">零 Mantené apretado 3 segundos</span></button>
      <p class="chico texto-2 centro" data-ayuda>Si soltás antes, no pasa nada.</p>`)
    const el = h.el
    const caja = el.querySelector('.cero-copia')
    el.querySelector('[data-copiar]').onclick = seguro(async () => {
      const texto = JSON.stringify(await api('/api/copia/exportar'))
      caja.value = texto
      caja.hidden = false
      try {
        await navigator.clipboard.writeText(texto)
        SEK.v88.avisar('Copia copiada. Pegala en un mail o una nota para guardarla.', { tipo: 'ok' })
      } catch (e) {
        caja.focus(); caja.select()
        SEK.v88.avisar('Seleccioná todo el texto y copialo.')
      }
    })
    caja.addEventListener('focus', () => caja.select())

    const boton = el.querySelector('[data-mantener]')
    const relleno = boton.querySelector('.cero-relleno')
    let inicio = 0
    let cuadroId = 0
    let listo = false
    const pintar = (p) => { relleno.style.width = `${Math.round(p * 100)}%` }
    const soltar = () => { if (listo || !inicio) return; inicio = 0; cancelAnimationFrame(cuadroId); pintar(0) }
    const avanzar = () => {
      const p = Math.min(1, (Date.now() - inicio) / MANTENER_MS)
      pintar(p)
      if (p < 1) { cuadroId = requestAnimationFrame(avanzar); return }
      listo = true
      borrarTodo()
    }
    boton.addEventListener('pointerdown', (e) => {
      if (listo) return
      e.preventDefault()
      try { boton.setPointerCapture(e.pointerId) } catch (err) { /* sin captura */ }
      inicio = Date.now()
      cuadroId = requestAnimationFrame(avanzar)
    })
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) boton.addEventListener(ev, soltar)
    boton.addEventListener('contextmenu', (e) => e.preventDefault())

    async function borrarTodo() {
      boton.disabled = true
      boton.querySelector('.cero-texto').textContent = 'Borrando…'
      try { if (navigator.vibrate) navigator.vibrate(60) } catch (e) { /* sin vibrar */ }
      try {
        await api('/api/cuentas/empezar-de-cero', { confirmar: 'empezar-de-cero' })
      } catch (err) {
        listo = false; boton.disabled = false; pintar(0)
        boton.querySelector('.cero-texto').textContent = '零 Mantené apretado 3 segundos'
        SEK.v88.avisar(err.message, { tipo: 'bajo' })
        return
      }
      // Lo guardado en el navegador (tema, compañero, alarmas programadas…) también vuelve a cero; la sesión queda.
      try {
        for (const k of Object.keys(localStorage)) if (k !== 'sek_token') localStorage.removeItem(k)
        localStorage.setItem('sek-aviso-pendiente', '零 Empezaste de cero. Todo limpio.')
      } catch (e) { /* sin almacenamiento */ }
      location.href = '/hoy'
    }
  }
  $('#grupos').addEventListener('click', (e) => { if (e.target.closest('[data-cero]')) empezarDeCero() })

  $('#buscar').addEventListener('input', pintar)
  $('#borrar').onclick = () => { $('#buscar').value = ''; pintar(); $('#buscar').focus() }
  $('#version').textContent = `v${SEK.v88.VERSION}`
  pintar()
  // Aviso de copia: si nunca exportaste, o hace 7 días o más.
  seguro(async () => {
    const r = await api('/api/copia')
    const dias = r.ultimaExportacion ? Math.floor((Date.now() - r.ultimaExportacion) / 86400000) : null
    copiaPendiente = dias === null || dias >= 7
    $('#aviso-copia-texto').textContent = dias === null ? 'Todavía no hiciste ninguna copia de seguridad.' : `Última copia hace ${dias} días.`
    pintar()
  })()
})()
