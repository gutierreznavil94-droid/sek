// Pantalla Calendario (0.25, como la armó Navil sobre la de la v0.88.27). 0.43: arriba la meta más cercana con los días que faltan
// y una diana en cada día con meta (las metas ya no están en Hoy).
// Arriba ‹ mes › y 🕒 (Mi horario); el resumen del mes en una línea; cada día pintado según los pilares
// (verde todos, ámbar algunos, rojo ninguno) con sus íconos (hoy, marcado, fecha clave, lápida de caída, feriado) y el río de la forja;
// «Qué significa cada cosa» pegado al mes. Hoy abierto de entrada. El día corto: 印, pilares en cuadritos, meta y 3 botones (Horario, Fecha clave, Más).
// Mantener apretado un día: marcarlo (印).
// Pide a: /api/dia/calendario, /api/ciclo, /api/ciclo/metas, /api/habitos (forja), /api/habitos/fotos (marcas),
// /api/habitos/caidas, /api/dia/compromisos, /api/dia/horario/dia, /api/xp/historial.
(function () {
  'use strict'
  const { api, $, seguro } = SEK
  const { esc, avisar, hoja, iconoPilar } = SEK.v88
  SEK.v88.montar({ activo: 'calendario', companero: 'esquina' })

  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
  const diaSemana = (f) => new Date(`${f}T12:00:00Z`).getUTCDay()
  const sumarDias = (f, n) => { const x = new Date(`${f}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
  const otroMes = (m, n) => { const [y, x] = m.split('-').map(Number); return new Date(Date.UTC(y, x - 1 + n, 1)).toISOString().slice(0, 7) }
  const fechaLarga = (f) => `${DIAS[diaSemana(f)]} ${Number(f.slice(8))} ${MESES[Number(f.slice(5, 7)) - 1]}`
  const diaDelCiclo = (inicio, f) => Math.round((Date.parse(f) - Date.parse(inicio)) / 86400000) + 1
  const hora = (ms) => new Date(ms).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })

  let mes = null // 'AAAA-MM'
  let d = null // datos del mes
  let sel = null // día elegido
  let enfocar = false

  /** Todo lo del mes, en paralelo. Lo que no está (un módulo apagado) queda vacío. */
  async function cargar(m) {
    mes = m
    const [cal, ciclo, metas, habitos, fotos, racha] = await Promise.all([
      api(`/api/dia/calendario?mes=${m}`),
      api('/api/ciclo').catch(() => null),
      api('/api/ciclo/metas').catch(() => null),
      api('/api/habitos').catch(() => null),
      api('/api/habitos/fotos').catch(() => null),
      api('/api/dia/racha').catch(() => null),
    ])
    const caidas = await api(`/api/habitos/caidas?desde=${cal.desde}&hasta=${cal.hasta}`).catch(() => ({ porDia: {} }))
    const forja = new Set()
    if (habitos && habitos.forja) for (const h of [...(habitos.forja.enForja || []), ...(habitos.forja.forjados || [])]) for (const f of h.cumplidos || []) forja.add(f)
    const todas = metas ? [
      ...(metas.pendientes || []).map((x) => ({ ...x, est: 'pendiente' })), ...(metas.vencidas || []).map((x) => ({ ...x, est: 'vencida' })),
      ...(metas.cumplidas || []).map((x) => ({ ...x, est: 'cumplida' })), ...(metas.noCumplidas || []).map((x) => ({ ...x, est: 'no_cumplida' })),
    ] : []
    d = {
      ...cal,
      diasPorFase: (ciclo && ciclo.ciclo && ciclo.ciclo.diasPorFase) || 30,
      metas: todas,
      marcas: new Map(((fotos && fotos.marcas) || []).map((x) => [x.fecha, x])),
      caidas: caidas.porDia || {},
      forja,
      racha: racha ? racha.racha : null,
    }
    // 5. Hoy abierto de entrada (si el mes que se ve es el de hoy y no hay otro día elegido).
    if (!sel || sel.slice(0, 7) !== m) sel = cal.hoy && cal.hoy.slice(0, 7) === m ? cal.hoy : null
    pintar()
  }

  const enCiclo = (f) => d.ciclo && f >= d.ciclo.inicio && f <= d.ciclo.fin
  const esDiaCero = (f) => !!(d.ciclo && d.ciclo.diaCero && d.ciclo.diaCero === f)
  const cuantasCaidas = (f) => { const x = d.caidas[f]; return Array.isArray(x) ? x.length : Number(x) || 0 }

  /** Cómo te fue con los pilares ese día: todos, algunos o ninguno (tarde cuenta como hecho). Null si no aplica. */
  function comoFue(pilares) {
    const aplican = pilares.filter((p) => p.estado !== 'descanso')
    if (!aplican.length) return null
    const hechos = aplican.filter((p) => p.estado === 'cumplido' || p.estado === 'tarde').length
    return hechos === aplican.length ? 'completo' : hechos > 0 ? 'algunos' : 'ninguno'
  }

  const LAPIDA = '<span class="cal-lapida"></span>'

  // ---------- Metas (0.43, pedido de Navil): salen de Hoy y se ven acá con una diana ----------
  // Roja = pendiente, verde con flecha clavada = cumplida, gris = no cumplida o vencida.
  const COLOR_DIANA = { pendiente: '#C8102E', cumplida: '#4caf7a', no_cumplida: '#7a736a', vencida: '#7a736a' }
  function diana(est, tam = 14) {
    const c = COLOR_DIANA[est] || COLOR_DIANA.pendiente
    return `<svg class="diana" width="${tam}" height="${tam}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.9" fill="rgba(18,17,16,.55)" stroke="${c}" stroke-width="1.6"/><circle cx="8" cy="8" r="3.6" fill="none" stroke="${c}" stroke-width="1.6"/><circle cx="8" cy="8" r="1.3" fill="${c}"/>${est === 'cumplida' ? `<path d="M15.2 .8 8.6 7.4M15.2 .8l-3.6.5M15.2 .8l-.5 3.6" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` : ''}</svg>`
  }
  /** La diana de un día: si hay alguna pendiente manda la roja; si no, la cumplida; si no, gris. */
  function dianaDelDia(ms) {
    if (!ms.length) return ''
    const est = ms.some((m) => m.est === 'pendiente') ? 'pendiente' : ms.some((m) => m.est === 'cumplida') ? 'cumplida' : 'no_cumplida'
    return `<span class="cal-diana">${diana(est)}</span>`
  }
  const diasEntre = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000)
  /** Arriba del mes, siempre: la meta más cercana que falta y cuántos días faltan. */
  function metaCercana() {
    const prox = d.metas.filter((m) => m.est === 'pendiente' && m.fecha >= d.hoy).sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))[0]
    const el = $('#meta-cerca')
    const muestra = $('#muestra-diana')
    if (muestra && !muestra.innerHTML) muestra.innerHTML = diana('pendiente', 13)
    if (!prox) {
      el.innerHTML = `<div class="meta-cerca vacia">${diana('no_cumplida', 30)}<span class="mc-texto"><span class="mc-et">Metas</span><b>Sin metas por delante</b></span><button type="button" class="boton chico" data-nueva>+ meta</button></div>`
    } else {
      const n = diasEntre(d.hoy, prox.fecha)
      const cuando = n === 0 ? '<b>hoy</b>' : `<b>${n}</b><small>${n === 1 ? 'día' : 'días'}</small>`
      el.innerHTML = `<div class="meta-cerca"><button type="button" class="mc-ir" data-ir="${esc(prox.fecha)}" aria-label="Meta más cercana: ${esc(prox.titulo)}, ${n === 0 ? 'hoy' : `faltan ${n} días`}">${diana('pendiente', 30)}<span class="mc-texto"><span class="mc-et">Meta más cercana</span><b>${esc(prox.titulo)}</b><small>${esc(fechaLarga(prox.fecha))}</small></span><span class="mc-dias">${cuando}</span></button><button type="button" class="boton chico mc-mas" data-nueva aria-label="Sumar meta">+</button></div>`
      el.querySelector('[data-ir]').onclick = seguro(async () => { sel = prox.fecha; enfocar = true; if (prox.fecha.slice(0, 7) !== mes) await cargar(prox.fecha.slice(0, 7)); else pintar() })
    }
    el.querySelector('[data-nueva]').onclick = nuevaMeta
  }
  function nuevaMeta() {
    const h = hoja('🎯 Nueva meta', `<div class="campo"><label>Meta</label><input name="titulo" maxlength="200" placeholder="Ej.: capítulo 3 listo"></div>
      <div class="campo"><label>Para el día</label><input type="date" name="fecha" value="${esc(sel && sel >= d.hoy ? sel : d.hoy)}" min="${esc(d.hoy)}"></div>
      <button type="button" class="boton primario ancho" data-guardar disabled>Guardar</button>`)
    const titulo = h.el.querySelector('[name=titulo]')
    const fecha = h.el.querySelector('[name=fecha]')
    const boton = h.el.querySelector('[data-guardar]')
    titulo.oninput = () => { boton.disabled = !titulo.value.trim() }
    setTimeout(() => titulo.focus(), 50)
    boton.onclick = seguro(async () => {
      await api('/api/ciclo/metas', { titulo: titulo.value.trim(), fecha: fecha.value })
      avisar('Meta guardada 🎯', { tipo: 'ok' })
      h.cerrar()
      sel = fecha.value
      await cargar(fecha.value.slice(0, 7))
    })
  }

  function pintar() {
    const [a, m] = mes.split('-').map(Number)
    $('#titulo-mes').textContent = `${MESES[m - 1]} ${a}`
    const huecos = (diaSemana(d.desde) + 6) % 7
    const celdas = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((x) => `<div class="cab">${x}</div>`)
    for (let i = 0; i < huecos; i++) celdas.push('<div class="cal-dia vacio"></div>')
    let completos = 0
    let caidas = 0
    let claves = 0
    for (const x of d.dias) {
      const f = x.fecha
      const cero = esDiaCero(f)
      const dentro = enCiclo(f)
      const dia = d.ciclo ? diaDelCiclo(d.ciclo.inicio, f) : 0
      const puntos = dentro || cero ? x.pilares : []
      // Los días que ya pasaron se pintan; hoy y lo que viene quedan lisos.
      const fue = f < d.hoy && !x.excepcion ? comoFue(puntos) : null
      if (fue === 'completo') completos++
      caidas += cuantasCaidas(f)
      claves += x.fechasClave.length
      const clases = ['cal-dia', cero ? 'dia-cero' : !dentro ? 'fuera' : '', f === d.hoy ? 'hoy tema-remarque-hoy' : '', f > d.hoy ? 'futuro' : '', sel === f ? 'seleccionado' : '',
        x.excepcion ? 'excepcion' : '', x.feriado ? 'feriado' : '', dentro && (dia - 1) % d.diasPorFase === 0 ? 'fase-inicio' : '', fue || ''].filter(Boolean)
      // Hasta 2 íconos, por prioridad: hoy → marcado → fecha clave → caída → feriado. Si hay más, «·».
      const iconos = []
      if (f === d.hoy) iconos.push('<span class="cal-icono hoy">今</span>')
      if (d.marcas.has(f)) iconos.push('<span class="cal-icono marca">印</span>')
      if (x.fechasClave.length) iconos.push('<span class="cal-icono clave">印</span>')
      if (cuantasCaidas(f) > 0) iconos.push(LAPIDA)
      if (x.feriado) iconos.push('<span class="cal-icono feriado">祝</span>')
      const etiqueta = `${fechaLarga(f)}${cero ? ', Día 0: calentamiento' : dentro ? `, día ${dia}` : ''}${fue === 'completo' ? ', todos los pilares' : fue === 'algunos' ? ', algunos pilares' : fue === 'ninguno' ? ', ningún pilar' : ''}${cuantasCaidas(f) ? ', caída superada' : ''}${x.fechasClave.length ? `, fecha clave: ${x.fechasClave.map((c) => c.titulo).join(', ')}` : ''}${d.metas.some((m) => m.fecha === f) ? `, meta: ${d.metas.filter((m) => m.fecha === f).map((m) => m.titulo).join(', ')}` : ''}`
      celdas.push(`<div class="${clases.join(' ')}" data-f="${f}" role="button" aria-label="${esc(etiqueta)}">
        <span class="num">${Number(f.slice(8))}</span>${cero ? '<span class="cal-cero" aria-hidden="true">Día 0</span>' : ''}${dianaDelDia(d.metas.filter((m) => m.fecha === f))}
        ${iconos.length ? `<span class="cal-iconos" aria-hidden="true">${iconos.slice(0, 2).join('')}${iconos.length > 2 ? '<span class="cal-mas">·</span>' : ''}</span>` : ''}
        ${puntos.length && f <= d.hoy ? `<span class="cal-barra" aria-hidden="true">${puntos.map((p) => `<i class="${p.estado}"></i>`).join('')}</span>` : ''}
        ${d.forja.has(f) ? `<span class="cal-rio ${d.forja.has(sumarDias(f, -1)) ? 'une-izq' : ''} ${d.forja.has(sumarDias(f, 1)) ? 'une-der' : ''}" aria-hidden="true"></span>` : ''}
      </div>`)
    }
    $('#rejilla').innerHTML = celdas.join('')
    for (const el of $('#rejilla').querySelectorAll('[data-f]')) tocable(el)
    const plural = (n, uno, varios) => `<b>${n}</b> ${n === 1 ? uno : varios}`
    $('#resumen').innerHTML = d.ciclo ? [plural(completos, 'día completo', 'días completos'), mes === d.hoy.slice(0, 7) && d.racha != null ? `racha <b>${d.racha}</b>` : '',
      plural(caidas, 'caída', 'caídas'), plural(claves, 'fecha clave', 'fechas clave')].filter(Boolean).map((t) => `<span>${t}</span>`).join('') : ''
    metaCercana()
    seguro(detalle)()
  }

  /** Tocar elige el día; mantener apretado (550 ms) abre «Marcar este día». */
  function tocable(el) {
    let t = null
    let largo = false
    const soltar = () => { if (t) { clearTimeout(t); t = null } }
    el.onpointerdown = () => { largo = false; soltar(); t = setTimeout(() => { largo = true; t = null; marcar(el.dataset.f) }, 550) }
    el.onpointerup = soltar
    el.onpointerleave = soltar
    el.oncontextmenu = (e) => e.preventDefault()
    el.onclick = () => {
      if (largo) { largo = false; return }
      const f = el.dataset.f
      enfocar = false
      sel = sel === f ? null : f
      pintar()
    }
  }

  function marcar(f) {
    const m = d.marcas.get(f)
    const h = hoja(`印 ${m ? 'Día marcado' : 'Marcar este día'} · ${SEK.v88.fechaLegible(f)}`, `
      <div class="campo"><label>¿Qué pasó ese día?</label><input maxlength="80" value="${esc(m ? m.texto : '')}" placeholder="Ej.: cambié de estilo, primer día sin celu"></div>
      <button type="button" class="boton primario ancho" data-guardar>${m ? 'Guardar' : 'Marcar'}</button>
      ${m ? '<button type="button" class="boton suave ancho" data-quitar>Quitar la marca</button>' : ''}`)
    const campo = h.el.querySelector('input')
    const boton = h.el.querySelector('[data-guardar]')
    const revisar = () => { boton.disabled = !campo.value.trim() }
    campo.oninput = revisar; revisar(); setTimeout(() => campo.focus(), 50)
    boton.onclick = seguro(async () => { await api(`/api/habitos/marcas/${f}`, { texto: campo.value.trim() }, 'PUT'); avisar('Día marcado 印', { tipo: 'ok' }); h.cerrar(); await cargar(mes) })
    if (m) h.el.querySelector('[data-quitar]').onclick = seguro(async () => { await api(`/api/habitos/marcas/${f}`, undefined, 'DELETE'); avisar('Marca quitada'); h.cerrar(); await cargar(mes) })
  }

  function textoPilar(estado, c, esCelu, futuro) {
    if (futuro) return estado === 'descanso' ? 'No aplica' : 'Pendiente'
    switch (estado) {
      case 'cumplido': return c && c.finReal ? `Hecho a las ${hora(c.finReal)}${c.minutos ? ` · ${c.minutos} min` : ''}` : 'Hecho'
      case 'tarde': return `${esCelu ? 'Dejé el celu tarde' : 'Tarde'} · ${(c && c.retrasoMinutos) || 0} min (sin XP)`
      case 'omitido': return 'No cumplido'
      case 'descanso': return 'No aplicaba'
      default: return 'Sin marcar todavía'
    }
  }

  // Nombre corto de cada pilar para los cuadritos del día.
  const CORTO = { entrenamiento: 'Entreno', empresa: 'Empresa', manga: 'Manga', acostarse: 'Dormir' }
  const corto = (p) => CORTO[p.accionId] || String(p.nombre).split(' ')[0]

  /** Lo de abajo del cuadrito: «✓ 18:40», «tarde», «falta · 20:50»… */
  function lineaPilar(p, c, futuro) {
    if (p.estado === 'descanso') return 'no aplica'
    if (futuro) return p.horaLimite ? `hasta ${p.horaLimite}` : 'pendiente'
    switch (p.estado) {
      case 'cumplido': return c && c.finReal ? `✓ ${hora(c.finReal)}` : '✓ hecho'
      case 'tarde': return `tarde ${(c && c.retrasoMinutos) || 0} min`
      case 'omitido': return '✕ no'
      default: return p.horaLimite ? `falta · ${p.horaLimite}` : 'falta'
    }
  }

  // ---------- Debajo del calendario: el día elegido, corto ----------
  async function detalle() {
    if (!sel) { $('#detalle').innerHTML = ''; return }
    const f = sel
    const x = d.dias.find((y) => y.fecha === f)
    if (!x) { $('#detalle').innerHTML = ''; return }
    const [comp, horario, xp] = await Promise.all([
      api(`/api/dia/compromisos?fecha=${f}`).catch(() => ({ compromisos: [] })),
      api(`/api/dia/horario/dia?fecha=${f}`).catch(() => null),
      api('/api/xp/historial?cantidad=200').catch(() => ({ movimientos: [] })),
    ])
    if (sel !== f) return
    const compromisos = comp.compromisos || []
    const totalXp = (xp.movimientos || []).filter((r) => r.fecha === f && !r.anulado).reduce((s, r) => s + r.cantidad, 0)
    const cero = esDiaCero(f)
    const dentro = enCiclo(f) || cero
    const dia = d.ciclo ? diaDelCiclo(d.ciclo.inicio, f) : 0
    const futuro = f > d.hoy
    const metas = d.metas.filter((m) => m.fecha === f)
    const nCaidas = cuantasCaidas(f)
    const marca = d.marcas.get(f)
    const aplican = x.pilares.filter((p) => p.estado !== 'descanso')
    const hechos = aplican.filter((p) => p.estado === 'cumplido' || p.estado === 'tarde').length
    const faltan = f === d.hoy ? aplican.filter((p) => p.estado === 'pendiente').length : 0
    const linea = dentro ? [`${hechos} de ${aplican.length} pilares`, futuro ? '' : `+${totalXp} XP`, faltan ? `faltan ${faltan}` : '', !futuro && x.porcentaje != null && f !== d.hoy ? `${x.porcentaje} %` : ''].filter(Boolean).join(' · ') : 'Fuera del ciclo: ese día no se registra nada.'

    const filasMetas = metas.map((m) => `<div class="meta-rapida ${m.est}" data-meta="${esc(m.id)}"><button class="meta-casilla" role="checkbox" aria-checked="${m.est === 'cumplida'}" aria-label="${esc(m.titulo)}">${m.est === 'cumplida' ? '✓' : ''}</button><span class="meta-titulo">${esc(m.titulo)}</span></div>`).join('')
    const cuadritos = dentro ? `<div class="cal-p4">${x.pilares.map((p, i) => {
      const c = compromisos.find((y) => y.accionId === p.accionId)
      return `<button type="button" class="${futuro ? '' : p.estado}" data-pilar="${i}" aria-label="${esc(p.nombre)}: ${esc(lineaPilar(p, c, futuro))}"><b>${esc(corto(p))}</b><small>${esc(lineaPilar(p, c, futuro))}</small></button>`
    }).join('')}</div>` : ''

    $('#detalle').innerHTML = `<section class="tarjeta compacta">
      <div class="fila entre cal-dia-cab"><b>${fechaLarga(f)}${dentro ? `<span class="texto-3 chico"> · ${cero ? 'Día 0, calentamiento ✨' : `día ${dia}`}</span>` : ''}</b>
        <button type="button" class="cal-sello ${marca ? 'puesto' : ''}" data-marca aria-label="${marca ? 'Día marcado: editar' : 'Marcar este día'}">印</button></div>
      ${marca ? `<p class="chico texto-2" style="margin: 0;">${esc(marca.texto)}</p>` : ''}
      <p class="chico texto-2" style="margin: 2px 0 0;">${linea}</p>
      ${nCaidas ? `<p class="muy-chico texto-2 fila" style="gap: 6px; margin: 2px 0;">${LAPIDA.repeat(nCaidas)} ${nCaidas === 1 ? 'Una caída' : `${nCaidas} caídas`} ese día · nuevo round, seguiste</p>` : ''}
      ${cuadritos}
      ${x.fechasClave.map((fc) => `<button type="button" class="clave-fila" data-fc="${esc(fc.id)}" aria-label="Fecha clave: ${esc(fc.titulo)}. Tocá para editar"><span class="sello-clave grande" aria-hidden="true">印</span><span class="crece col" style="gap: 0;"><b class="chico">${esc(fc.titulo)}</b>${fc.nota || fc.anual || fc.hora ? `<span class="muy-chico texto-3">${esc([fc.hora ? `${fc.hora}${fc.horaFin ? `–${fc.horaFin}` : ''}` : '', fc.nota, fc.anual ? 'cada año' : ''].filter(Boolean).join(' · '))}</span>` : ''}</span></button>`).join('')}
      <div class="metas-del-dia">
        ${f >= d.hoy ? `<form class="campo-meta"><input placeholder="Escribir meta para este día" enterkeyhint="done" aria-label="Escribir meta para ${f}"><button type="submit" class="boton chico" disabled>Guardar</button></form>` : ''}
        ${filasMetas}
      </div>
      <div class="cal-b3">
        <button type="button" class="boton chico suave" data-horario>🕒 Horario</button>
        <button type="button" class="boton chico suave" data-clave><span class="k">印</span> Fecha clave</button>
        <button type="button" class="boton chico suave" data-mas>⋯ Más</button>
      </div>
    </section>`

    const sec = $('#detalle')
    sec.querySelector('[data-marca]').onclick = () => marcar(f)
    const form = sec.querySelector('.campo-meta')
    if (form) {
      const campo = form.querySelector('input'), boton = form.querySelector('button')
      campo.oninput = () => { boton.disabled = !campo.value.trim() }
      if (enfocar) { campo.focus({ preventScroll: false }); enfocar = false }
      form.onsubmit = seguro(async (e) => {
        e.preventDefault()
        const t = campo.value.trim()
        if (!t) return
        await api('/api/ciclo/metas', { titulo: t, fecha: f })
        avisar('Meta guardada', { tipo: 'ok' })
        enfocar = true
        await cargar(mes)
      })
    }
    for (const el of sec.querySelectorAll('[data-meta]')) {
      const m = metas.find((y) => y.id === el.dataset.meta)
      const alternar = seguro(async () => {
        if (m.est === 'cumplida') await api(`/api/ciclo/metas/${encodeURIComponent(m.id)}/reabrir`, {})
        else {
          const r = await api(`/api/ciclo/metas/${encodeURIComponent(m.id)}/resolver`, { lograda: true })
          SEK.v88.animar({ tipo: 'ejecucion', pilar: 'meta', estilo: 'vertical' })
          SEK.v88.nivel(r.resultado && r.resultado.nuevoNivel)
        }
        await cargar(mes)
      })
      el.querySelector('.meta-casilla').onclick = alternar
      el.querySelector('.meta-titulo').onclick = alternar
    }
    for (const el of sec.querySelectorAll('[data-pilar]')) el.onclick = () => pilarHoja(f, x.pilares[Number(el.dataset.pilar)], compromisos)
    for (const el of sec.querySelectorAll('[data-fc]')) el.onclick = () => fechaClave(f, x.fechasClave.find((y) => y.id === el.dataset.fc))
    sec.querySelector('[data-clave]').onclick = () => fechaClave(f, null)
    sec.querySelector('[data-horario]').onclick = () => horarioHoja(f, horario)
    sec.querySelector('[data-mas]').onclick = () => masDelDia(x, compromisos, totalXp)
  }

  /** Tocar un pilar del día: cómo quedó y, si es de hace 1 o 2 días, corregirlo. */
  function pilarHoja(f, p, compromisos) {
    const c = compromisos.find((y) => y.accionId === p.accionId)
    const tipo = c && c.accion ? c.accion.tipo : 'compromiso'
    const esCelu = tipo === 'acostarse'
    const corregible = f < d.hoy && Date.parse(d.hoy) - Date.parse(f) <= 2 * 86400000 && c && c.estado !== 'reprogramado' && !esCelu
    const h = hoja(p.nombre, `
      <p class="chico texto-3" style="margin: 0;">${fechaLarga(f)}</p>
      <div class="fila" style="gap: 10px;"><span class="icono">${iconoPilar(p.accionId, tipo)}</span><span class="texto-2">${textoPilar(p.estado, c, esCelu, f > d.hoy)}</span></div>
      ${corregible ? `<button type="button" class="boton ancho" data-corregir>${c.estado === 'completado' ? 'No lo hice' : 'Sí lo hice'}</button><p class="ayuda">Queda en el historial como corrección.</p>` : ''}
      ${esCelu && f <= d.hoy ? '<p class="ayuda">Dormir a horario se marca con «Dejo celu».</p>' : ''}`)
    const b = h.el.querySelector('[data-corregir]')
    if (b) b.onclick = seguro(async () => {
      await api(`/api/dia/compromisos/${encodeURIComponent(c.id)}/corregir`, { estado: c.estado === 'completado' ? 'omitido' : 'completado', motivo: 'Corrección desde el calendario' })
      avisar('Corregido (queda en el historial)')
      h.cerrar(); await cargar(mes)
    })
  }

  /** El horario de ese día en una hoja: tocar un bloque lo apaga solo ese día. */
  function horarioHoja(f, horario) {
    const bloques = horario ? horario.bloques.filter((b) => b.tipo !== 'dormir') : []
    const huecos = horario ? horario.huecos || [] : []
    const libre = (hh) => `${hh.desde}–${hh.hasta} (${hh.minutos >= 60 ? `${Math.floor(hh.minutos / 60)} h${hh.minutos % 60 ? ` ${hh.minutos % 60}` : ''}` : `${hh.minutos} min`})`
    const h = hoja(`Horario · ${fechaLarga(f)}`, `
      ${bloques.length ? `<div class="hor-dia-lista">${bloques.map((b) => `<button type="button" class="hor-dia-fila ${b.tipo} ${b.apagado ? 'apagado' : ''}" data-bloque="${esc(b.id)}" ${b.origen === 'fechaClave' ? 'disabled' : ''}><i class="hor-muestra ${b.tipo}" aria-hidden="true"></i><span class="crece">${esc(b.nombre)}<span class="texto-3 chico"> · ${b.desde}–${b.hasta}${b.variable ? ' · hoy' : ''}</span></span><span class="chico texto-3">${b.apagado ? (b.motivoApagado === 'feriado' ? 'feriado' : 'no hay') : f >= d.hoy && b.origen !== 'fechaClave' ? 'apagar' : ''}</span></button>`).join('')}</div>` : '<p class="texto-3 chico">Sin bloques ese día.</p>'}
      ${f >= d.hoy && huecos.length ? `<p class="chico texto-2" style="margin: 0;">Libre: ${huecos.map(libre).join(' · ')}</p>` : ''}
      <a class="boton chico suave" href="/horario">Mi horario ›</a>`)
    for (const el of h.el.querySelectorAll('[data-bloque]')) {
      el.onclick = seguro(async () => {
        const b = bloques.find((y) => y.id === el.dataset.bloque)
        if (b.apagado && b.motivoApagado === 'feriado') return avisar('Feriado: los obligatorios no van. Para que vaya, quitá el feriado.')
        if (f < d.hoy) return
        await api('/api/dia/horario/apagar', { fecha: f, bloqueId: b.id, apagado: !b.apagado })
        avisar(b.apagado ? `${b.nombre}: vuelve ese día` : `${b.nombre}: ese día no hay`)
        h.cerrar()
        horarioHoja(f, await api(`/api/dia/horario/dia?fecha=${f}`).catch(() => null))
      })
    }
  }

  /** La hoja «Revisión, feriado y excepción de este día». */
  function masDelDia(x, compromisos, totalXp) {
    const f = x.fecha
    const cero = esDiaCero(f)
    const dia = d.ciclo ? diaDelCiclo(d.ciclo.inicio, f) : 0
    const fase = Math.floor((dia - 1) / d.diasPorFase) + 1
    const cuentan = compromisos.filter((c) => c.estado !== 'reprogramado')
    const porcentaje = x.porcentaje != null ? x.porcentaje : cuentan.length ? Math.round((100 * cuentan.filter((c) => c.estado === 'completado').length) / cuentan.length) : null
    const otros = compromisos.filter((c) => !c.accion || !c.accion.pilar)
    const finde = !!x.feriado || [0, 6].includes(diaSemana(f))
    const h = hoja(`${fechaLarga(f)}${enCiclo(f) || cero ? (cero ? ' · Día 0' : ` · día ${dia} · fase ${fase}`) : ''}`, `
      <div class="fila entre"><span class="texto-2">Cumplimiento</span><b>${f > d.hoy || porcentaje == null ? '<span class="texto-3">—</span>' : `${porcentaje} %`}</b></div>
      ${x.excepcion ? `<div class="etiqueta medio">Excepción: ${esc(x.excepcion.motivo)}</div>` : ''}
      ${x.feriado ? `<div class="etiqueta">Feriado: ${esc(x.feriado.nombre)} · juego hasta 120 min</div>` : ''}
      ${otros.map((c) => `<div class="compromiso ${c.estado}" style="padding: 8px 0;"><div class="marca" style="width: 22px; height: 22px; font-size: 0.7rem;">${c.estado === 'completado' ? '✓' : c.estado === 'omitido' || c.estado === 'no_registrado' ? '✕' : c.estado === 'reprogramado' ? '→' : ''}</div><div class="crece fila entre"><span class="nombre chico">${esc(c.accion.nombre)}</span><span class="chico texto-3">${esc(String(c.estado).replace('_', ' '))}</span></div></div>`).join('')}
      ${compromisos.length ? '' : '<p class="texto-3 chico">Sin compromisos registrados ese día.</p>'}
      <div class="fila entre chico"><span class="texto-2">XP del día</span><b class="mono">+${totalXp}</b></div>
      ${f === d.hoy ? '<a class="boton chico" href="/ciclo/revision">Revisión diaria</a>' : f < d.hoy ? `<a class="boton chico suave" href="/ciclo/revision?fecha=${f}">Ver revisión de ese día</a>` : ''}
      <div class="separador"></div>
      <div class="fila entre chico"><span class="texto-2">${x.feriado ? 'Feriado' : 'Día común'} · límite de juego como ${finde ? 'fin de semana' : 'día de semana'}</span>
        <button class="boton chico ${x.feriado ? 'suave' : ''}" data-feriado>${x.feriado ? 'Quitar feriado' : 'Marcar feriado'}</button></div>
      ${x.excepcion ? '<button class="boton chico suave" data-excepcion>Quitar excepción</button>' : `<details><summary class="chico texto-2">Marcar como excepción (enfermedad, viaje)</summary>
        <div class="fila" style="margin-top: 8px;"><input class="crece" placeholder="Motivo" maxlength="200" style="background: var(--fondo); border: 1px solid var(--borde); border-radius: 10px; padding: 10px; min-height: 44px;"><button class="boton" data-excepcion disabled>Marcar</button></div></details>`}`)
    const despues = async (texto) => { if (texto) avisar(texto); h.cerrar(); await cargar(mes) }
    h.el.querySelector('[data-feriado]').onclick = seguro(async () => {
      if (x.feriado) { await api(`/api/dia/feriados/${f}`, undefined, 'DELETE'); return despues('Ya no es feriado') }
      await api(`/api/dia/feriados/${f}`, { nombre: 'Feriado' }, 'PUT')
      despues('Marcado como feriado: límite de juego de fin de semana')
    })
    const exc = h.el.querySelector('[data-excepcion]')
    const motivo = h.el.querySelector('details input')
    if (motivo) motivo.oninput = () => { exc.disabled = !motivo.value.trim() }
    exc.onclick = seguro(async () => {
      if (x.excepcion) { await api(`/api/dia/excepciones/${f}`, undefined, 'DELETE'); return despues('') }
      await api(`/api/dia/excepciones/${f}`, { motivo: motivo.value.trim() }, 'PUT')
      despues('Día marcado como excepción: no cuenta en atributos ni racha')
    })
  }

  /** Nueva fecha clave o editar una (印). No da XP. */
  function fechaClave(fecha, fc) {
    const h = hoja(fc ? 'Editar fecha clave' : 'Nueva fecha clave', `
      <p class="ayuda">${SEK.v88.fechaLegible(fc && !fc.anual ? fc.fecha : fecha)}. Queda marcada en el calendario; no da XP ni cuenta como meta.</p>
      <div class="campo"><label>Título</label><input name="titulo" maxlength="80" value="${esc(fc ? fc.titulo : '')}" placeholder="Ej.: Ingreso a la facultad"></div>
      <div class="campo"><label>Nota (opcional)</label><textarea name="nota" rows="2" maxlength="240" placeholder="Ej.: llevar DNI y título">${esc(fc && fc.nota ? fc.nota : '')}</textarea></div>
      <div class="rejilla-2"><div class="campo"><label>Hora (opcional)</label><input type="time" name="hora" value="${esc(fc && fc.hora ? fc.hora : '')}"></div>
        <div class="campo"><label>Hasta</label><input type="time" name="horaFin" value="${esc(fc && fc.horaFin ? fc.horaFin : '')}"></div></div>
      <p class="ayuda" data-ayuda-hora style="margin-top: -6px;">Con hora, ese día cuenta como bloque obligatorio en Mi horario (examen, trámite): sin avisos mientras dura.</p>
      <label class="fila" style="gap: 8px; margin-bottom: 12px;"><input type="checkbox" name="anual" ${fc && fc.anual ? 'checked' : ''}><span>Se repite cada año (cumpleaños, aniversarios)</span></label>
      <button class="boton primario ancho" data-guardar>Guardar</button>
      ${fc ? '<button class="boton suave ancho" style="margin-top: 8px;" data-borrar>Borrar fecha clave</button>' : ''}`)
    const q = (n) => h.el.querySelector(`[name="${n}"]`)
    const guardar = h.el.querySelector('[data-guardar]')
    const revisar = () => {
      guardar.disabled = !q('titulo').value.trim()
      q('horaFin').disabled = !q('hora').value
      h.el.querySelector('[data-ayuda-hora]').hidden = !q('hora').value
    }
    q('titulo').oninput = revisar; q('hora').oninput = revisar; revisar()
    guardar.onclick = seguro(async () => {
      const cuerpo = { titulo: q('titulo').value.trim(), fecha: fc ? fc.fecha : fecha, nota: q('nota').value.trim() || null, anual: q('anual').checked, hora: q('hora').value || null, horaFin: q('hora').value ? q('horaFin').value || null : null }
      if (fc) await api(`/api/dia/fechas-clave/${encodeURIComponent(fc.id)}`, cuerpo, 'PUT')
      else await api('/api/dia/fechas-clave', cuerpo)
      avisar(fc ? 'Fecha clave guardada' : 'Fecha clave marcada 印', { tipo: 'ok' })
      h.cerrar(); await cargar(mes)
    })
    if (fc) {
      const borrar = h.el.querySelector('[data-borrar]')
      borrar.onclick = seguro(async () => {
        // Confirmar en la misma hoja: el primer toque pregunta, el segundo borra.
        if (!borrar.dataset.seguro) { borrar.dataset.seguro = '1'; borrar.textContent = `¿Borrar «${fc.titulo}»${fc.anual ? ' de todos los años' : ''}? Tocá de nuevo`; borrar.classList.add('peligro'); return }
        await api(`/api/dia/fechas-clave/${encodeURIComponent(fc.id)}`, undefined, 'DELETE')
        avisar('Fecha clave borrada'); h.cerrar(); await cargar(mes)
      })
    }
  }

  $('#anterior').onclick = seguro(() => cargar(otroMes(mes, -1)))
  $('#siguiente').onclick = seguro(() => cargar(otroMes(mes, 1)))

  // Desde Hoy: «abrir este día» llega como ?dia=AAAA-MM-DD
  seguro(async () => {
    const pedido = new URLSearchParams(location.search).get('dia')
    if (pedido && /^\d{4}-\d{2}-\d{2}$/.test(pedido)) { sel = pedido; enfocar = true; return cargar(pedido.slice(0, 7)) }
    const r = await api('/api/dia/horario/dia') // trae la fecha de hoy en la zona de la persona
    await cargar(r.fecha.slice(0, 7))
  })()
})()
