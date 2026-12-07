// Pantalla Hoy, igual que la v0.88.27 (Hoy.tsx de la app vieja) pero en HTML+JS.
// Pide todo a las rutas de los módulos: /api/dia/hoy (el tablero) y /api/series. Las metas se ven en Calendario (0.43).
// El marco (cabecera de papel, barra del horario, barra de abajo, avisos) lo arma SEK.v88 (comun/pantalla/v88.js).
(function () {
  'use strict'
  const { api, $, seguro } = SEK
  const { esc, brillo, fechaLegible, litros, avisar, hoja, cantimplora, manzana } = SEK.v88
  const marco = SEK.v88.montar({ activo: 'hoy', companero: 'pasea' })
  const idUrl = (id) => encodeURIComponent(id)
  const duracion = (min) => { const m = Math.max(0, Math.round(min)); const h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min` }
  const error = (e) => avisar(e.message || String(e), { tipo: 'bajo' })

  let d = null // /api/dia/hoy
  let series = null // /api/series

  const ICONO_321 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2.5 1.5M9 2h6"></path></svg>'
  const ICONO_REV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3 8-8M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"></path></svg>'
  const ICONO_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"></path></svg>'

  const tieneExtra = (a) => !!(a.minutosExtra && a.minutosMinimos && a.minutosExtra > a.minutosMinimos)
  function estadoBrilloPilar(p) {
    if (p.estado === 'pendiente') return 'pendiente'
    if (p.estado === 'cumplido' || p.estado === 'tarde') return tieneExtra(p.accion) ? (p.compromiso && p.compromiso.extra ? 'maximo' : 'parcial') : 'hecho'
    return null
  }
  const usadoHoy = (que) => { try { return !!localStorage.getItem(`usado-${que}:${d.hoy}`) } catch (e) { return false } }

  // ---------- Cabecera: Tensión y No cumplí ----------
  function botonesArriba() {
    const des = d.tarjetas.desafios
    const b = []
    if (des && des.tension && des.tension.activa !== false && des.tension.ruta) b.push(`<a class="boton-duda" href="${esc(des.tension.ruta)}" aria-label="Tensión: cinemática"><span class="boton-duda-kanji" aria-hidden="true">${esc(des.tension.kanji || '進')}</span>Tensión</a>`)
    if (des && des.noCumpli && des.noCumpli.ruta) b.push(`<a class="boton-duda rojo" href="${esc(des.noCumpli.ruta)}" aria-label="No cumplí mi palabra">No cumplí</a>`)
    marco.huecoExtra.innerHTML = b.length ? `<span class="hoy-arriba">${b.join('')}</span>` : ''
  }

  // ---------- Avisos de una línea ----------
  function avisos() {
    const l = []
    if (d.excepcion) l.push({ tono: 'ambar', texto: `Hoy no cuenta: ${esc(d.excepcion.motivo)}` })
    // Como la v0.88.27: el feriado, las fechas clave y lo que restaría se ven en Calendario, no acá.
    const ahora = Date.now()
    if (d.noche && !revisionHecha() && ahora >= d.noche.instanteAviso && ahora < d.noche.instanteCierre) l.push({ tono: 'rojo', texto: `Revisión diaria <b>ahora</b> · hasta las ${esc(d.noche.horaCierre)}`, accion: '<a href="/ciclo/revision" class="boton chico primario">Empezar</a>' })
    const des = d.tarjetas.desafios
    for (const p of (des && des.pendientes) || []) l.push({ tono: 'rojo', texto: esc(p.texto), accion: p.ruta ? `<a href="${esc(p.ruta)}" class="boton chico primario">Ir</a>` : '' })
    const el = $('#avisos')
    el.hidden = !l.length
    el.innerHTML = l.map((a) => `<div class="aviso-linea ${a.tono || ''}"><span class="crece">${a.texto}</span>${a.accion || ''}</div>`).join('')
  }

  // ---------- Pilares (0.43, pedido de Navil): el que toca arriba, los otros abajo, Dormir fijo al final ----------
  // Sin orden fijo: en un rato libre elegís qué pilar hacer. Arriba, a lo ancho, el que toca (今, borde que late);
  // tocar otro pendiente lo sube. Lo hecho queda en verde con ✓ y la hora. «Dormir a horario» es una franja fija abajo.
  const CLAVE_AHORA = () => `sek-ahora:${d.hoy}`
  const leerAhora = () => { try { return localStorage.getItem(CLAVE_AHORA()) } catch (e) { return null } }
  const guardarAhora = (id) => { try { localStorage.setItem(CLAVE_AHORA(), id) } catch (e) { /* sin almacenamiento */ } }
  const horaDe = (ms) => new Date(ms).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
  const hecho = (p) => p.estado === 'cumplido' || p.estado === 'tarde'

  /** «hasta 20:50», «sin hora», «en curso», «venció 19:35»… (lo que se elige al configurar el pilar). */
  function hastaPilar(p) {
    const a = p.accion
    const esEntreno = a.tipo === 'entrenamiento'
    const enCurso = esEntreno && d.tarjetas.entreno && !!d.tarjetas.entreno.enCurso
    if (p.ventanaCerrada) return 'ya no se registra'
    if (enCurso || (p.compromiso && p.compromiso.estado === 'iniciado')) return 'en curso'
    if (a.tipo === 'comida_plan') return 'se mide al cerrar el día'
    const limite = esEntreno ? a.horaLimiteInicio || p.horaLimite : p.horaLimite
    const min = a.minutosMinimos ? ` · ${a.minutosMinimos} min` : ''
    if (p.vencido) return `venció ${esc(limite || '')}${min}`
    return `${limite ? `hasta ${esc(limite)}` : 'sin hora'}${min}`
  }

  /** El que toca: el elegido si sigue pendiente; si no, el primero pendiente. */
  function elAhora(lista) {
    const pend = lista.filter((p) => p.estado === 'pendiente' && p.compromiso && !p.ventanaCerrada)
    return pend.find((p) => p.accion.id === leerAhora()) || pend[0] || null
  }

  /** 0.50 · Barrita mini de los pilares dobles (mínimo + extra), abajo adentro del borde: no agranda la tarjeta. */
  function barrita(p) {
    const a = p.accion
    if (!tieneExtra(a)) return ''
    const c = p.compromiso
    const min = hecho(p) ? 100 : Math.min(100, Math.round(((c && c.minutos) || 0) / a.minutosMinimos * 100))
    const ext = c && c.extra ? 100 : 0
    return `<span class="pc-barra" aria-hidden="true" style="--min:${a.minutosMinimos};--ext:${a.minutosExtra - a.minutosMinimos}"><i class="m"><b style="width:${min}%"></b></i><i class="x"><b style="width:${ext}%"></b></i></span>`
  }

  async function deshacerPilar(p) {
    const c = p.compromiso
    if (!c) return
    try {
      await api(`/api/dia/compromisos/${idUrl(c.id)}/deshacer`, {})
      avisar(`${p.accion.nombre}: deshecho`)
      await recargar()
    } catch (e) { error(e) }
  }

  /** «Ahora toca» sin botones (0.45, opción A de Navil): tocar = hecho (Entrenamiento abre la sesión); mantener = opciones. */
  function tarjetaAhora(p) {
    const pista = p.accion.tipo === 'entrenamiento' ? 'tocá para empezar' : p.accion.tipo === 'comida_plan' ? 'tocá para ver' : 'tocá cuando lo hiciste'
    return `<button type="button" class="ahora-toca" data-ahora aria-label="Ahora toca: ${esc(p.accion.nombre)}. ${pista}. Mantené apretado para más opciones">
      <span class="at-kanji" aria-hidden="true">今</span>
      <span class="at-texto"><span class="at-et">Ahora toca</span><b>${esc(p.accion.nombre)}</b><small>${hastaPilar(p)} · <span class="at-pista">${pista}</span></small></span>${barrita(p)}</button>`
  }

  function tarjetaChica(p, i) {
    const c = p.compromiso
    if (hecho(p)) {
      const extra = tieneExtra(p.accion) && c && !c.extra ? '<small class="pc-extra">¿+extra?</small>' : c && c.extra ? '<small class="pc-extra">extra ✓</small>' : ''
      return `<button type="button" class="pilar-chico ok ${p.estado === 'tarde' ? 'tarde' : ''}" data-i="${i}" ${brillo(estadoBrilloPilar(p), i)} aria-label="${esc(p.accion.nombre)} hecho"><span class="pc-nombre">✓ ${esc(p.accion.nombre)}${extra}</span><span class="pc-hora mono">${c && c.finReal ? horaDe(c.finReal) : '✓'}</span><span class="pc-atras" role="button" tabindex="0" data-atras aria-label="Deshacer ${esc(p.accion.nombre)}">↶</span>${barrita(p)}</button>`
    }
    if (p.estado === 'pendiente') return `<button type="button" class="pilar-chico" data-i="${i}" aria-label="Hacer ahora ${esc(p.accion.nombre)}"><span class="pc-nombre">${esc(p.accion.nombre)}</span><small>${hastaPilar(p)}</small>${barrita(p)}</button>`
    const txt = p.estado === 'omitido' ? 'no cumplido' : 'descanso'
    return `<button type="button" class="pilar-chico apagado" data-i="${i}" ${p.estado === 'descanso' ? 'disabled' : ''} aria-label="${esc(p.accion.nombre)}: ${txt}"><span class="pc-nombre">${esc(p.accion.nombre)}</span><small>${txt}</small></button>`
  }

  function franjaNoche(p) {
    const s = d.tarjetas.sueno
    const c = p.compromiso
    const lado = hecho(p) ? `<span class="fn-hora ok mono">✓ ${esc((s && s.estaNoche && s.estaNoche.hora) || (c && c.finReal ? horaDe(c.finReal) : ''))}</span>`
      : `<span class="fn-hora mono">${esc(p.horaLimite || d.horas.dejarCelu || '')}</span>`
    const sub = hecho(p) ? (p.estado === 'tarde' ? 'celu dejado tarde' : 'celu dejado a tiempo') : p.estado === 'omitido' ? 'no cumplido' : p.vencido ? `tarde · hasta las ${esc(d.horas.limiteCelu)}` : 'dejo el celu'
    return `<button type="button" class="franja-noche ${esc(p.estado)}" data-noche aria-label="Dormir a horario"><span class="fn-luna" aria-hidden="true"></span><span class="fn-texto"><b>${esc(p.accion.nombre)}</b><small>${sub}</small></span>${lado}</button>`
  }

  function pilares() {
    const todos = d.cumplidos === d.aplican && d.aplican > 0
    $('#cuenta-pilares').innerHTML = `<span class="${todos ? 'ok' : ''}">${d.cumplidos}</span><span class="texto-3">/${d.aplican}</span>`
    const noche = d.pilares.find((p) => p.accion.tipo === 'acostarse')
    const resto = d.pilares.filter((p) => p !== noche)
    const ahora = elAhora(resto)
    const chicos = resto.filter((p) => p !== ahora)
    $('#pilares').innerHTML = `${ahora ? tarjetaAhora(ahora) : ''}
      ${chicos.length ? `<div class="pilares-chicos">${chicos.map((p) => tarjetaChica(p, d.pilares.indexOf(p))).join('')}</div>` : ''}
      ${noche ? franjaNoche(noche) : ''}`
    const caja = $('#pilares')
    if (ahora) {
      const at = caja.querySelector('[data-ahora]')
      at.onclick = () => { if (at.dataset.largo) { delete at.dataset.largo; return } tocarPilar(ahora, at) }
      alMantenerFn(at, () => detallePilar(ahora))
    }
    if (SEK.ahoraLluvia) SEK.ahoraLluvia(ahora ? caja.querySelector('[data-ahora]') : null)
    for (const b of caja.querySelectorAll('.pilar-chico')) {
      const p = d.pilares[Number(b.dataset.i)]
      b.onclick = () => {
        if (b.dataset.largo) { delete b.dataset.largo; return }
        if (p.estado === 'pendiente') { guardarAhora(p.accion.id); return pilares() }
        tocarPilar(p, b)
      }
      if (p.accion.tipo === 'entrenamiento') alMantener(b, '/entreno')
      else alMantenerFn(b, () => detallePilar(p))
      const atras = b.querySelector('[data-atras]')
      if (atras) atras.onclick = (e) => { e.stopPropagation(); deshacerPilar(p) }
    }
    const fn = caja.querySelector('[data-noche]')
    if (fn) { fn.onclick = () => { if (fn.dataset.largo) { delete fn.dataset.largo; return } tocarPilar(noche, fn) }; alMantener(fn, '/sueno?ajustes=1') }
    const s = d.tarjetas.sueno
    const yaDejo = s && s.estaNoche
    const boton = $('#dejo-celu')
    boton.hidden = !(d.deAlistarse && !yaDejo)
    if (!boton.hidden) {
      const [hh, mm] = d.horas.dejarCelu.split(':').map(Number)
      const ahoraD = new Date()
      const falta = hh * 60 + mm - (ahoraD.getHours() * 60 + ahoraD.getMinutes())
      boton.textContent = `Dejo celu${falta > 0 ? ` · faltan ${duracion(falta)}` : falta < 0 ? ` · ${duracion(-falta)} tarde` : ''}`
    }
    const dej = $('#celu-dejado')
    dej.hidden = !yaDejo
    if (yaDejo) {
      dej.innerHTML = `Celu dejado a las ${esc(s.estaNoche.hora)}${s.estaNoche.cumplido ? ' · a tiempo' : ` · ${s.estaNoche.retrasoMinutos} min tarde`}. <button class="enlace">Deshacer</button>`
      dej.querySelector('button').onclick = seguro(async () => { await api('/api/sueno/deshacer', { noche: s.noche }); avisar('«Dejo celu» deshecho'); await recargar() })
    }
  }

  /** Mantener apretado (480 ms) hace `fn`; el toque que sigue se ignora. */
  function alMantenerFn(b, fn) {
    let largo = null
    const soltar = () => { if (largo) { clearTimeout(largo); largo = null } }
    b.onpointerdown = () => { delete b.dataset.largo; largo = setTimeout(() => { largo = null; b.dataset.largo = '1'; fn() }, 480) }
    b.onpointerup = soltar
    b.onpointerleave = soltar
    b.onpointercancel = soltar
    b.oncontextmenu = (e) => e.preventDefault()
  }

  /** Mantener apretado un pilar: Entrenamiento abre Mis rutinas (Más ya no la tiene); Dormir a horario abre los ajustes de Sueño. Tocar sigue igual. */
  function alMantener(b, destino) {
    let largo = null
    const soltar = () => { if (largo) { clearTimeout(largo); largo = null } }
    b.onpointerdown = () => { delete b.dataset.largo; largo = setTimeout(() => { largo = null; b.dataset.largo = '1'; location.href = destino }, 480) }
    b.onpointerup = soltar
    b.onpointerleave = soltar
    b.onpointercancel = soltar
    b.oncontextmenu = (e) => e.preventDefault()
  }

  /** Tocar un pilar (tocarPilar de la vieja). */
  const tocarPilar = (p, el) => {
    const c = p.compromiso
    const a = p.accion
    if (p.estado === 'descanso' || !c) return
    if ((p.estado === 'cumplido' || p.estado === 'tarde') && tieneExtra(a) && !c.extra) return marcarExtra(p, el)
    if (p.estado !== 'pendiente') return detallePilar(p)
    if (a.tipo === 'entrenamiento') { location.href = '/entreno/sesion'; return }
    if (a.tipo === 'comida_plan') { location.href = '/comida'; return }
    if (a.tipo === 'acostarse') {
      if (p.ventanaCerrada) return avisar(`Pasaron las ${d.horas.limiteCelu}: la noche queda sin cumplir.`, { tipo: 'bajo' })
      return dejoCelu()
    }
    return marcarPilar(p, el)
  }

  function flash(el, xp) {
    if (!el) return
    el.classList.add('marcado')
    if (xp > 0) { const f = document.createElement('span'); f.className = 'flash'; f.textContent = `+${xp} XP`; el.appendChild(f) }
    SEK.evento('completar', { elemento: el })
  }

  async function marcarPilar(p, el) {
    const c = p.compromiso
    try {
      const minutos = p.accion.tipo === 'entrenamiento' ? p.accion.duracionMinutos || p.accion.minutosMinimos : undefined
      const r = await api(`/api/dia/compromisos/${idUrl(c.id)}/completar`, minutos ? { minutos } : {})
      flash(el, r.xp)
      // El shinobi corta (como celebrarPilar de la vieja); si subiste de nivel, después el logro grande.
      SEK.v88.animar({ tipo: 'ejecucion', pilar: p.accion.id, titulo: p.accion.nombre })
      SEK.v88.nivel(r.nuevoNivel)
      avisar(r.xp > 0 ? `${p.accion.nombre}: +${r.xp} XP` : `${p.accion.nombre}: ${r.motivoSinXp || 'hecho'}`, {
        tipo: r.xp > 0 ? 'ok' : 'bajo',
        accion: { texto: 'Deshacer', fn: async () => { await api(`/api/dia/compromisos/${idUrl(c.id)}/deshacer`, {}); await recargar() } },
      })
      setTimeout(() => recargar().catch(error), 450)
    } catch (e) { error(e) }
  }

  async function marcarExtra(p, el) {
    const c = p.compromiso
    try {
      const r = await api(`/api/dia/compromisos/${idUrl(c.id)}/extra`, {})
      flash(el, r.xp)
      SEK.v88.animar({ tipo: 'ejecucion', pilar: p.accion.id, titulo: p.accion.nombre })
      SEK.v88.nivel(r.nuevoNivel)
      if (el) el.classList.add('destello-extra')
      avisar(r.xp > 0 ? `${p.accion.nombre}: ${p.accion.minutosExtra} min · extra +${r.xp} XP` : `${p.accion.nombre}: extra (${r.motivoSinXp || 'sin XP'})`, {
        tipo: r.xp > 0 ? 'ok' : 'bajo',
        accion: { texto: 'Deshacer', fn: async () => { await api(`/api/dia/compromisos/${idUrl(c.id)}/deshacer-extra`, {}); await recargar() } },
      })
      setTimeout(() => recargar().catch(error), 1600)
    } catch (e) { error(e) }
  }

  /** «…» de un pilar: marcar con minutos o respuesta, empezar, no lo hago hoy, deshacer. */
  function detallePilar(p) {
    const c = p.compromiso
    const a = p.accion
    if (!c) return
    const pendiente = p.estado === 'pendiente'
    const html = `${a.condicion ? `<p class="chico texto-2">${esc(a.condicion)}</p>` : ''}
      ${pendiente && a.minutosMinimos ? `<div class="campo"><label>Minutos (mínimo ${a.minutosMinimos})</label><input type="number" name="minutos" min="0" max="600" inputmode="numeric" value="${a.minutosMinimos}"></div>` : ''}
      ${pendiente && a.pregunta ? `<div class="campo"><label>${esc(a.pregunta)}</label><textarea name="respuesta" rows="2" maxlength="1000"></textarea></div>` : ''}
      <div class="col" style="gap: 8px;">
        ${pendiente ? '<button class="boton primario ancho" data-a="completar">Marcar hecho</button>' : ''}
        ${pendiente && c.estado === 'pendiente' ? '<button class="boton ancho" data-a="iniciar">Empezar ahora</button>' : ''}
        ${pendiente ? '<button class="boton suave ancho" data-a="omitir">No lo hago hoy</button>' : ''}
        ${!pendiente && c.extra ? '<button class="boton ancho" data-a="deshacer-extra">Deshacer extra</button>' : ''}
        ${!pendiente ? '<button class="boton peligro ancho" data-a="deshacer">Deshacer</button>' : ''}
      </div>`
    const h = hoja(a.nombre, html)
    const cerrarBtn = h.el.querySelector('.hoja-titulo .cerrar')
    cerrarBtn.insertAdjacentHTML('beforebegin', '<button type="button" class="boton-mini editar-pilar" data-editar>✎ Editar</button>')
    // «Dormir a horario» se edita en Ajustes del sueño (ahí está la hora de «Dejo celu» que manda).
    h.el.querySelector('[data-editar]').onclick = () => { if (a.tipo === 'acostarse') { location.href = '/sueno?ajustes=1'; return } editarPilar(p, h) }
    for (const b of h.el.querySelectorAll('[data-a]')) {
      b.onclick = async () => {
        try {
          const cuerpo = {}
          if (b.dataset.a === 'completar') {
            const m = h.el.querySelector('[name=minutos]')
            const r = h.el.querySelector('[name=respuesta]')
            if (m && m.value) cuerpo.minutos = Number(m.value)
            if (r && r.value) cuerpo.respuesta = r.value
          }
          // «Dormir a horario» hecho: se deshace en Sueño (borra la noche, la XP y la racha), no solo el pilar.
          if (a.tipo === 'acostarse' && b.dataset.a === 'deshacer') {
            await api('/api/sueno/deshacer', { noche: c.fecha })
            h.cerrar(); avisar('«Dejo celu» deshecho'); return recargar()
          }
          const res = await api(`/api/dia/compromisos/${idUrl(c.id)}/${b.dataset.a}`, cuerpo)
          h.cerrar()
          if (b.dataset.a === 'completar') avisar(res.xp > 0 ? `${a.nombre}: +${res.xp} XP` : `${a.nombre}: ${res.motivoSinXp || 'hecho'}`, { tipo: res.xp > 0 ? 'ok' : 'bajo' })
          await recargar()
        } catch (e) { error(e) }
      }
    }
  }

  /** 0.50 · Editor del pilar (opción A de Navil): en la misma hoja, «‹» chiquita para volver. Guarda en /api/dia/acciones/:id. */
  async function editarPilar(p, h) {
    let a = p.accion
    try { const r = await api('/api/dia/acciones'); a = (r.acciones || []).find((x) => x.id === a.id) || a } catch (e) { /* uso lo que hay */ }
    const esEntreno = a.tipo === 'entrenamiento'
    const hasta = esEntreno ? a.horaLimiteInicio || '' : a.horaLimite || ''
    const DIAS = ['D', 'L', 'M', 'M', 'J', 'V', 'S']
    const cuerpo = h.el.querySelector('.hoja-cuerpo')
    const titulo = h.el.querySelector('.hoja-titulo h2')
    const antesTitulo = titulo.outerHTML
    h.el.querySelector('[data-editar]').hidden = true
    titulo.outerHTML = '<div class="fila editor-titulo"><button type="button" class="boton-mini" data-volver aria-label="Volver">‹</button><h2>Editar pilar</h2></div>'
    cuerpo.innerHTML = `<form class="editor-pilar col" novalidate>
      <div class="campo"><label>Nombre</label><input name="nombre" maxlength="60" required value="${esc(a.nombre)}"></div>
      <div class="ep-fila"><div class="campo"><label>${esEntreno ? 'Empezar hasta' : 'Hasta'}</label><input type="time" name="hasta" value="${esc(hasta)}"></div>
        <div class="campo"><label>XP</label><input type="number" name="xp" min="0" max="500" inputmode="numeric" value="${a.xp ?? ''}"></div></div>
      <div class="campo"><label>Días</label><div class="ep-dias">${DIAS.map((l, i) => `<button type="button" class="${a.dias.includes(i) ? 'on' : ''}" data-dia="${i}" aria-pressed="${a.dias.includes(i)}">${l}</button>`).join('')}</div></div>
      ${a.tipo === 'acostarse' ? '' : `<div class="ep-fila"><div class="campo"><label>Mínimo (min)</label><input type="number" name="minimo" min="0" max="600" inputmode="numeric" value="${a.minutosMinimos ?? ''}"></div>
        <div class="campo"><label>Extra, el doble (min)</label><input type="number" name="extra" min="0" max="600" inputmode="numeric" value="${a.minutosExtra ?? ''}" placeholder="sin extra"></div></div>`}
      <label class="ep-activo"><input type="checkbox" name="activa" ${a.activa !== false ? 'checked' : ''}> Pilar activo</label>
      <button type="submit" class="boton primario ancho">Guardar</button></form>`
    const form = cuerpo.querySelector('form')
    for (const b of form.querySelectorAll('[data-dia]')) b.onclick = () => { b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on')) }
    h.el.querySelector('[data-volver]').onclick = () => {
      h.el.querySelector('.editor-titulo').outerHTML = antesTitulo
      h.cerrar(); detallePilar(p)
    }
    form.onsubmit = async (e) => {
      e.preventDefault()
      const f = new FormData(form)
      const dias = [...form.querySelectorAll('[data-dia].on')].map((b) => Number(b.dataset.dia))
      const num = (k) => { const v = f.get(k); return v === null || v === '' ? undefined : Number(v) }
      const nueva = { ...a, nombre: String(f.get('nombre') || '').trim(), dias, activa: f.get('activa') === 'on' }
      delete nueva.xp
      const h2 = String(f.get('hasta') || '')
      if (esEntreno) nueva.horaLimiteInicio = h2 || undefined
      else { nueva.horaLimite = h2 || null; if (a.tipo === 'acostarse' || a.tipo === 'revision_diaria') nueva.hora = h2 || a.hora }
      if (a.tipo !== 'acostarse') {
        const mi = num('minimo'), ex = num('extra')
        nueva.minutosMinimos = mi || undefined
        if (esEntreno && mi) nueva.duracionMinutos = mi
        nueva.minutosExtra = ex && mi && ex > mi ? ex : undefined
        if (!nueva.minutosExtra) delete nueva.xpExtra
        if (ex && (!mi || ex <= mi)) return avisar('El extra tiene que ser más minutos que el mínimo.', { tipo: 'bajo' })
      }
      if (a.condicion) {
        let t = a.condicion
        if (hasta && h2 && hasta !== h2) t = t.split(hasta).join(h2)
        if (a.minutosMinimos && nueva.minutosMinimos && a.minutosMinimos !== nueva.minutosMinimos) t = t.split(`${a.minutosMinimos} min`).join(`${nueva.minutosMinimos} min`)
        nueva.condicion = t
      }
      const xp = num('xp')
      try {
        await api(`/api/dia/acciones/${idUrl(a.id)}`, { ...nueva, ...(xp !== undefined && xp !== a.xp ? { xp } : {}) }, 'PUT')
        h.cerrar()
        avisar(`${nueva.nombre}: guardado`, { tipo: 'ok' })
        await recargar()
      } catch (err) { error(err) }
    }
  }

  const dejoCelu = async () => {
    try {
      const r = await api('/api/dia/dejo-celu', {})
      SEK.evento('dormir')
      avisar(r.cumplido ? `A tiempo${r.xp ? ` · +${r.xp} XP` : ''}` : 'Registrado, tarde', { tipo: r.cumplido ? 'ok' : 'bajo' })
      // A tiempo: primero la ejecución de «Dormir a horario», después la pantalla de buenas noches.
      if (r.cumplido) { SEK.v88.animar({ tipo: 'ejecucion', pilar: 'acostarse' }); setTimeout(() => { location.href = '/sueno/modo' }, 1900) }
      else location.href = '/sueno/modo'
    } catch (e) { error(e) }
  }

  // ---------- Comida: agua chica, fruta y Objetivo / + Comí ----------
  const BRILLO_FRUTA = { pendiente: 'pendiente', cumplido: 'hecho', superado: 'maximo' }

  /** Agua como tarjeta aparte (Más → Comida → Agua → «Tarjeta aparte»), como TarjetaAgua de la vieja. */
  function aguaAparte(ag) {
    const el = $('#agua-aparte')
    el.hidden = !(ag && ag.enHoy === 'tarjeta')
    if (el.hidden) return
    const pasado = Math.max(0, ag.ml - ag.objetivo), falta = ag.objetivo - ag.ml
    const ml = (n) => (n >= 1000 ? litros(n) : `${n} ml`)
    el.innerHTML = `<button type="button" class="agua-boton" data-agua-grande aria-label="Tomé ${esc(ag.principal.nombre)} de ${ag.principal.ml} ml. Llevás ${litros(ag.ml)} de ${litros(ag.objetivo)}. Mantené apretado para otro envase">${cantimplora(ag.nivel, 60)}</button>
      <div class="agua-texto"><span class="seccion-titulo">Agua</span>
        <b class="agua-numero mono">${ag.llego ? `${litros(ag.ml)}${pasado > 0 ? `<span class="agua-extra"> · +${ml(pasado)}</span>` : ''}` : `${litros(ag.ml)} <span class="texto-3">de ${litros(ag.objetivo)}</span>`}</b>
        <span class="chico texto-2" data-agua-estado>${ag.llego ? (pasado > 0 ? 'Rebalsa: seguís sumando' : 'Objetivo del día cumplido') : ag.tomas.length ? `Faltan ${ml(falta)}` : 'Tocá la cantimplora'}</span>
        <span class="chico texto-3">Un toque = ${esc(ag.principal.nombre.toLowerCase())} ${ag.principal.ml} ml · mantené para más</span></div>`
    conectarAgua(el.querySelector('[data-agua-grande]'), ag, el.querySelector('[data-agua-estado]'))
  }
  /** Un toque suma el envase principal; mantener apretado abre «Tomé…» con los otros y restar el último. */
  function conectarAgua(boton, ag, etiqueta) {
    let largo = null, fueLargo = false
    const tomar = seguro(async (envase) => {
      const r = await api('/api/comida/agua', envase ? { envase } : {})
      const ml = r && r.toma ? r.toma.ml : null
      if (etiqueta) { etiqueta.textContent = ml ? `+${ml}` : '+'; etiqueta.classList.add('suma') }
      if (r && r.recienLlego) avisar(`Llegaste a ${litros(r.dia.objetivo)} de agua. 水`, { tipo: 'ok' })
      setTimeout(() => recargar().catch(error), 900)
    })
    const opciones = () => {
      const ultima = ag.tomas[ag.tomas.length - 1]
      const hora = (t) => new Date(t).toTimeString().slice(0, 5)
      const h = hoja('Agua', `<span class="seccion-titulo">Tomé…</span>
        <div class="agua-envases">${ag.envases.map((e) => `<button type="button" class="boton ${e.id === ag.principal.id ? 'primario' : ''}" data-envase="${esc(e.id)}">${esc(e.nombre)}<span class="chico mono" style="opacity: 0.8;"> ${e.ml} ml</span></button>`).join('')}</div>
        ${ultima ? `<button type="button" class="boton suave ancho" data-restar>Restar el último toque · ${ultima.ml} ml a las ${hora(ultima.instante)}</button>` : ''}
        <p class="ayuda centro"><a href="/comida/ajustes">Envases y objetivo</a> · <a href="/comida">tomas de hoy</a></p>`)
      h.el.querySelectorAll('[data-envase]').forEach((b) => { b.onclick = () => { h.cerrar(); tomar(b.dataset.envase) } })
      const r = h.el.querySelector('[data-restar]')
      if (r) r.onclick = seguro(async () => { await api('/api/comida/agua/deshacer', {}); h.cerrar(); avisar(`Resté ${ultima.ml} ml (${hora(ultima.instante)})`); await recargar() })
    }
    boton.onpointerdown = () => { fueLargo = false; largo = setTimeout(() => { fueLargo = true; largo = null; opciones() }, 480) }
    const soltar = () => { if (largo) { clearTimeout(largo); largo = null } }
    boton.onpointerup = soltar
    boton.onpointerleave = soltar
    boton.onpointercancel = soltar
    boton.oncontextmenu = (e) => e.preventDefault()
    boton.onclick = () => { if (fueLargo) { fueLargo = false; return } tomar() }
  }

  function comida() {
    const c = d.tarjetas.comida
    const el = $('#comida')
    el.hidden = !c
    if (!c) return
    const t = c.totales
    const o = c.objetivo
    const estado = !o ? 'Configurá tu objetivo' : t.kcal === 0 ? 'Sin comidas aún' : `${Math.round(t.kcal).toLocaleString('es-AR')} / ${o.kcal.toLocaleString('es-AR')} kcal · ${Math.round(t.p)} g prot.`
    const f = c.fruta
    const ag = c.agua
    // Una sola línea: sin objetivo, tocar «Comida» lleva a cargarlo (ya no hay botón «Objetivo» aparte).
    el.innerHTML = `<a class="co-tarjeta-link" href="${o ? '/comida' : '/comida/ajustes'}"><span class="co-kanji" aria-hidden="true">食</span><b>Comida</b><span class="co-tarjeta-estado">${estado}</span></a>
      ${ag && ag.enHoy === 'chica' ? `<button type="button" class="agua-boton agua-chica" data-agua aria-label="Agua: llevás ${litros(ag.ml)} de ${litros(ag.objetivo)}. Tocá para sumar ${esc(ag.principal.nombre)} de ${ag.principal.ml} ml; mantené apretado para otro envase">${cantimplora(ag.nivel)}<span class="agua-chica-ml mono">${litros(ag.ml)}</span></button>` : ''}
      ${f && f.usar !== false ? `<button type="button" class="agua-boton agua-chica fruta-chica fruta-${esc(f.estado)}" data-fruta ${brillo(BRILLO_FRUTA[f.estado], 5)} aria-label="${esc(f.nombre)}: ${f.n} de ${f.objetivo2}. Tocá para sumar una; mantené apretado para deshacer">${manzana(f.mordido)}<span class="agua-chica-ml mono">${f.n}/${f.objetivo2}</span></button>` : ''}
      ${o ? '<a class="boton chico primario co-comi" href="/comida?cargar=1">+ Comí</a>' : ''}`
    aguaAparte(ag)
    const agua = el.querySelector('[data-agua]')
    if (agua) conectarAgua(agua, ag, agua.querySelector('.agua-chica-ml'))
    const fruta = el.querySelector('[data-fruta]')
    if (fruta) {
      let largo = null
      let fueLargo = false
      fruta.onpointerdown = () => { fueLargo = false; largo = setTimeout(async () => { fueLargo = true; largo = null; if (f.n === 0) return; try { const r = await api('/api/comida/fruta/deshacer', {}); avisar(`${f.nombre}: ${r.dia ? r.dia.n : f.n - 1} de ${f.objetivo2} (deshecha la última)`); await recargar() } catch (e) { error(e) } }, 480) }
      const soltar = () => { if (largo) { clearTimeout(largo); largo = null } }
      fruta.onpointerup = soltar
      fruta.onpointerleave = soltar
      fruta.oncontextmenu = (e) => e.preventDefault()
      fruta.onclick = seguro(async () => {
        if (fueLargo) { fueLargo = false; return }
        const r = await api('/api/comida/fruta', {})
        fruta.querySelector('.agua-chica-ml').textContent = '+1'
        fruta.querySelector('.agua-chica-ml').classList.add('suma')
        if (r && r.recienSuperado) avisar(`${f.objetivo2} ${f.objetivo2 === 1 ? 'fruta' : 'frutas'} hoy: segundo objetivo. 果`, { tipo: 'ok' })
        else if (r && r.recienCumplido) avisar(`${f.nombre}: primer objetivo cumplido`, { tipo: 'ok' })
        setTimeout(() => recargar().catch(error), 1400)
      })
    }
  }

  // ---------- Revisión diaria (barra fina con los pilares) y 3·2·1 ----------
  const revision = () => d.compromisos.find((c) => c.accion && c.accion.tipo === 'revision_diaria')
  const revisionHecha = () => { const r = revision(); return !!(r && (r.estado === 'completado' || r.estado === 'cumplido')) }
  // «Apps que te atrapan»: Android te trajo desde otra app (/hoy?atrapado=TikTok&min=32). El 3·2·1 brilla en el centro
  // hasta que lo tocás, como la v0.88.27 (llamado321).
  let llamado = false, llamadoVisto = false
  try { llamado = !!sessionStorage.getItem('sek-llamado321') } catch (e) { /* sin almacenamiento */ }
  const atrapado = new URLSearchParams(location.search)
  if (atrapado.has('atrapado')) {
    llamado = true
    try { sessionStorage.setItem('sek-llamado321', '1') } catch (e) { /* nada */ }
    avisar(`Llevás ${atrapado.get('min') || 'muchos'} min en ${atrapado.get('atrapado') || 'esa app'}. Tocá el 3 · 2 · 1 y arrancá.`, { tipo: 'bajo', ms: 12000 })
    try { history.replaceState(history.state, '', location.pathname) } catch (e) { /* nada */ }
  }
  const apagarLlamado = () => { llamado = false; try { sessionStorage.removeItem('sek-llamado321') } catch (e) { /* nada */ } }
  const boton321 = (u321, r321) => llamado
    ? `<a class="boton grande acceso-medio rojizo llamado-321" href="${esc(r321)}" data-llamado>${['弾', '進', '斬', '忍', '鍛', '志'].map((k, i) => `<span class="l321-icono l321-i${i + 1}" aria-hidden="true">${k}</span>`).join('')}<span class="l321-texto">${ICONO_321}3 · 2 · 1</span><span class="l321-sub">Tocá y arrancá</span></a>`
    : `<a class="boton grande acceso-medio ${u321 ? 'hecha' : 'rojizo'}" ${brillo(u321 ? 'hecho' : 'pendiente', 5)} href="${esc(r321)}">${u321 ? ICONO_OK : ICONO_321}3 · 2 · 1</a>`

  function revisionFina() {
    const hecha = revisionHecha()
    const pasoElCierre = d.noche && Date.now() >= d.noche.instanteCierre
    const el = $('#revision')
    el.className = `revision-fina ${hecha ? 'hecha' : ''}`
    el.innerHTML = `${hecha ? ICONO_OK : ICONO_REV}<b>${hecha ? 'Revisión diaria hecha' : 'Revisión diaria'}</b><span class="rf-hora">${hecha ? 'ver' : pasoElCierre ? `sin hacer a las ${esc(d.noche.horaCierre)}` : `hasta ${esc(d.noche ? d.noche.horaAviso : '')}`}</span><span class="rf-flecha" aria-hidden="true">›</span>`
  }

  function accesos() {
    const u321 = usadoHoy('321')
    const des = d.tarjetas.desafios
    const r321 = (des && des.tresDosUno && des.tresDosUno.ruta) || '/desafios/321'
    $('#accesos').innerHTML = boton321(u321, r321)
    const l = $('#accesos [data-llamado]')
    if (l) { l.onclick = apagarLlamado; if (!llamadoVisto) { llamadoVisto = true; setTimeout(() => l.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300) } }
  }

  // ---------- Series rápidas ----------
  function botonContador(r, i) {
    const c = r.contador
    const tope = Math.max(1, r.extraHoy)
    const marca = (100 * r.cuotaHoy) / tope
    const capa1 = (100 * Math.min(r.hoy, r.cuotaHoy)) / tope
    const capa2 = (100 * Math.max(0, Math.min(r.hoy, r.extraHoy) - r.cuotaHoy)) / tope
        const detalle = r.extraLogradoHoy ? `${r.hoy} · extra ✓` : r.metaLogradaHoy ? `${r.hoy}/${r.extraHoy}` : `${r.hoy}/${r.cuotaHoy}`
    const est = r.extraLogradoHoy ? 'maximo' : r.metaLogradaHoy ? 'parcial' : 'pendiente'
    return `<button type="button" class="contador-boton compacto ${r.metaLogradaHoy ? 'logrado' : ''} ${r.extraLogradoHoy ? 'extra' : ''}" data-i="${i}" ${brillo(est, 7 + i)} aria-label="Sumar ${c.cantidadPorToque} ${esc(c.nombre.toLowerCase())}. Hoy ${r.hoy}, cuota ${r.cuotaHoy}, extra ${r.extraHoy}">
      <span class="serie-cab"><span class="mas-n">+${c.cantidadPorToque}</span><span class="nombre">${esc(c.nombre)}</span><span class="detalle mono">${detalle}</span>${r.toquesHoy > 0 ? '<span class="deshacer" role="button" aria-label="Deshacer último toque">↶</span>' : ''}</span>
      <span class="barrita dos-topes"><i style="width: ${capa1}%;"></i><i class="capa-extra" style="left: ${marca}%; width: ${capa2}%;"></i><b class="marca-cuota" style="left: ${marca}%;"></b></span></button>`
  }

  function seriesRapidas() {
    const lista = series && series.series ? series.series : []
    const el = $('#series')
    el.hidden = !lista.length
    if (!lista.length) return
    const propuestas = lista.filter((r) => r.propuesta)
    el.innerHTML = `<div class="fila entre"><span class="seccion-titulo">Series rápidas</span><a class="chico texto-3" href="/entreno/series">ajustar ›</a></div>
      ${propuestas.map((r) => { const p = r.propuesta; return `<div class="propuesta-cuota" role="group" data-id="${esc(r.contador.id)}"><span><b>¿Subimos a ${p.a} ${esc(r.contador.nombre.toLowerCase())} por serie?</b> <span class="texto-3 chico" style="white-space: nowrap;">${p.de} → ${p.a} · cuota ${p.cuota} · extra ${p.extra}</span></span><span class="fila" style="gap: 6px;"><button class="boton chico primario" data-si>Sí</button><button class="boton chico suave" data-no>Todavía no</button></span></div>` }).join('')}
      <div class="rejilla-2">${lista.map(botonContador).join('')}</div>`
    for (const b of el.querySelectorAll('.contador-boton')) {
      const r = lista[Number(b.dataset.i)]
      b.onclick = async (e) => {
        try {
          if (e.target.closest('.deshacer')) {
            const res = await api(`/api/series/${idUrl(r.contador.id)}/deshacer`, {})
            series = res
            const nuevo = res.series.find((x) => x.contador.id === r.contador.id)
            avisar(`${r.contador.nombre}: ${nuevo ? nuevo.hoy : 0} hoy`)
            return seriesRapidas()
          }
          const res = await api(`/api/series/${idUrl(r.contador.id)}/toque`, {})
          series = res
          SEK.evento('completar', { elemento: b })
          SEK.v88.animar({ tipo: 'parry' })
          const t = res.toque || {}
          SEK.v88.nivel(t.nuevoNivel)
          if (t.extraLogrado && t.xp > 0) avisar(`${r.contador.nombre}: Extra +${t.xp} XP`, { tipo: 'ok' })
          else if (t.xp > 0) avisar(`${r.contador.nombre}: llegaste a la cuota. +${t.xp} XP`, { tipo: 'ok' })
          seriesRapidas()
        } catch (err) { error(err) }
      }
    }
    for (const p of el.querySelectorAll('.propuesta-cuota')) {
      const id = p.dataset.id
      const r = lista.find((x) => x.contador.id === id)
      p.querySelector('[data-si]').onclick = seguro(async () => { series = await api(`/api/series/${idUrl(id)}/propuesta`, { acepta: true }); avisar(`${r.contador.nombre}: ${r.propuesta.a} por serie desde hoy · cuota ${r.propuesta.cuota}`, { tipo: 'ok' }); seriesRapidas() })
      p.querySelector('[data-no]').onclick = seguro(async () => { series = await api(`/api/series/${idUrl(id)}/propuesta`, { acepta: false }); avisar('Te lo vuelvo a proponer en 3 días'); seriesRapidas() })
    }
  }

  // ---------- Otros compromisos (no pilares, sin la revisión ni el límite de juego) ----------
  const ICONO_ESTADO = { completado: '✓', cumplido: '✓', tarde: '!', no_registrado: '✕', omitido: '✕', iniciado: '…', pendiente: '○' }
  function otros() {
    const lista = d.compromisos.filter((c) => c.accion && !c.accion.pilar && !['limite_juego', 'acostarse', 'revision_diaria'].includes(c.accion.tipo))
    const el = $('#otros')
    el.hidden = !lista.length
    if (!lista.length) return
    const pend = lista.filter((c) => c.estado === 'pendiente' || c.estado === 'iniciado').length
    el.innerHTML = `<div class="fila entre"><span class="seccion-titulo">Otros compromisos</span><span class="texto-3 chico">${pend} pendiente${pend === 1 ? '' : 's'}</span></div>
      <div>${lista.map((c, i) => `<button type="button" class="fila-compromiso ${esc(c.estado)}" data-i="${i}"><span class="estado-ic">${ICONO_ESTADO[c.estado] || ''}</span><span class="crece">${esc(c.accion.nombre)}<span class="texto-3 chico">${c.horaPrevista ? ` · ${esc(c.horaPrevista)}` : ''}</span></span></button>`).join('')}</div>`
    for (const b of el.querySelectorAll('[data-i]')) {
      const c = lista[Number(b.dataset.i)]
      b.onclick = () => { if (c.accion.tipo === 'revision_semanal') location.href = '/ciclo/revision?tipo=semanal'; else detallePilar({ accion: c.accion, compromiso: c, estado: c.estado === 'completado' ? 'cumplido' : c.estado }) }
    }
  }

  // ---------- Organización: solo un resumen chiquito (0.40, modelo C) ----------
  // Una línea como Comida: 陣 Organización + dos cajitas (今 lo de hoy, 済 % hecho). Tocándola entrás a Organización.
  function organizacion() {
    const o = d.tarjetas.organizacion
    const el = $('#organizacion')
    if (!o) { el.innerHTML = ''; return }
    const n = (o.tareas || []).length
    const hoyCaja = n ? `<span class="fr-cajita-mini fr-roja">今 ${n} hoy</span>` : '<span class="fr-cajita-mini fr-verde">今 listo ✓</span>'
    el.innerHTML = `<section class="co-tarjeta fina fr-resumen-hoy" aria-label="Organización"><a class="co-tarjeta-link" href="/organizacion"><span class="co-kanji" aria-hidden="true">陣</span><b>Organización</b><span class="fr-resumen-hueco"></span>${hoyCaja}<span class="fr-cajita-mini">済 ${o.porcentaje || 0}%</span><span class="fr-resumen-flecha" aria-hidden="true">›</span></a></section>`
  }

  // ---------- Antes del Día 1 y sin ciclo ----------
  function antes() {
    const e = d.ciclo
    const faltan = 1 - e.dia
    $('#antes').innerHTML = `<div class="enorme">${faltan}<span class="grande texto-2" style="margin-left: 8px;">${faltan === 1 ? 'día' : 'días'}</span></div>
      <p class="texto-2">El Día 1 es el ${fechaLegible(e.ciclo.inicio)}. Hasta entonces no se registra nada: ni pilares, ni XP, ni descanso.</p>
      <p class="texto-3 chico">Usá estos días para dejar todo configurado.</p>
      <div class="lista-nav compacta"><a href="/ciclo"><span>Fecha de inicio<span class="desc">${fechaLegible(e.ciclo.inicio)}</span></span><span class="flecha">›</span></a><a href="/mas/ajustes"><span>Ajustes<span class="desc">horarios, límite de juego, avisos</span></span><span class="flecha">›</span></a></div>`
  }

  // ---------- Fin de fase y de ciclo (como Hoy.tsx de la vieja) ----------
  function finFase() {
    const e = d.ciclo
    const caja = $('#fin-fase')
    if (e && e.terminado) {
      caja.innerHTML = `<section class="tarjeta"><h2>Ciclo terminado</h2>
        <p class="texto-2">Llegaste al día ${e.ciclo.duracionDias}. Revisá los resultados y empezá el siguiente ciclo: tu nivel y tu historial se conservan.</p>
        <div class="botonera"><a class="boton" href="/progreso/fase?numero=${e.faseNumero}">Ver resultados</a><a class="boton primario" href="/ciclo">Nuevo ciclo</a></div></section>`
    } else if (d.faseSinCerrar) {
      caja.innerHTML = `<div class="fila entre tarjeta compacta"><span>Terminó la fase ${d.faseSinCerrar}.</span><a class="boton chico primario" href="/progreso/fase?numero=${d.faseSinCerrar}">Revisar</a></div>`
    } else caja.innerHTML = ''
    caja.hidden = !caja.innerHTML
  }

  function pintar() {
    botonesArriba()
    const sinCiclo = d.sinCiclo
    const noEmpezado = d.ciclo && d.ciclo.noEmpezado
    $('#empezar').hidden = !sinCiclo
    if (sinCiclo && !$('#form-empezar').inicio.value) $('#form-empezar').inicio.value = d.hoy
    $('#antes').hidden = !noEmpezado
    if (noEmpezado) antes()
    $('#tablero').hidden = sinCiclo || noEmpezado
    if (sinCiclo || noEmpezado) return
    finFase()
    avisos()
    pilares()
    revisionFina()
    seriesRapidas()
    comida()
    if (SEK.forjaHoy) SEK.forjaHoy($('#forja-hoy')).catch(() => {})
    accesos()
    otros()
    organizacion()
  }

  async function recargar() {
    const [hoy, s] = await Promise.all([api('/api/dia/hoy'), api('/api/series').catch(() => null)])
    d = hoy
    series = s
    if (d.modoSueno) { location.href = '/sueno/modo'; return }
    pintar()
  }

  $('#form-empezar').onsubmit = seguro(async (e) => {
    e.preventDefault()
    const f = e.target
    await api('/api/dia/empezar-ciclo', { inicio: f.inicio.value, duracionDias: Number(f.duracionDias.value), diaCero: f.diaCero.checked })
    SEK.evento('logro')
    avisar('¡Arrancó tu ciclo!', { tipo: 'ok' })
    location.reload()
  })
  $('#dejo-celu').onclick = dejoCelu

  // El Tajo y la frase del día (desafios): la app avisa cuando se oculta; al volver, dia decide si toca.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') api('/api/dia/vista', {}).catch(() => {})
    else recargar().then(llegada).catch(() => {})
  })
  async function llegada() {
    if (!d || !window.SEK.desafios || typeof SEK.desafios.llegada !== 'function') return
    const pilarPendiente = d.pilares.some((p) => p.estado === 'pendiente' && p.accion.tipo !== 'acostarse')
    SEK.desafios.llegada({ pilarPendiente, pasoDejoCelu: d.pasoDejoCelu, modoSueno: d.modoSueno })
  }

  ;(async () => {
    try {
      await recargar()
      if (d && !d.sinCiclo && d.ciclo && !d.ciclo.noEmpezado) {
        try { if (!sessionStorage.getItem(`bienvenida:${d.hoy}`)) { sessionStorage.setItem(`bienvenida:${d.hoy}`, '1'); avisar(`Día ${d.ciclo.dia}: ${fechaLegible(d.hoy)}. ¡Vamos!`, { tipo: 'ok' }) } } catch (e) { /* sin almacenamiento */ }
      }
      await llegada()
    } catch (e) { error(e) }
    // Las escenas del shinobi se cargan cuando Hoy ya está quieto, así el primer corte no espera.
    setTimeout(() => SEK.v88.cargarEscenas(), 3000)
  })()
})()
