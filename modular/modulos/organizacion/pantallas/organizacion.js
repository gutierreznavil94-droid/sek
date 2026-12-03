/**
 * Pantalla de Organización (frentes y tareas), en JavaScript simple. Traída de src/organizacion/vista.ts.
 * Las reglas son las de modelo.js (window.OrgModelo, el mismo archivo que usa el servidor).
 * Todo se dibuja con plantillas de texto y un solo manejador de clics por capa, para que sea fácil de leer y cambiar.
 *
 * Guarda y lee solo por las rutas del módulo: GET y PUT /api/organizacion (ver almacenServidor).
 * Lo visual del tema se pide por nombre genérico: kanjis con SEK.icono, eventos con SEK.evento y
 * colores con las variables de comun/pantalla/estilo.css (ver estilo.css de este módulo).
 */
(function () {
  'use strict'
  const M = window.OrgModelo

  /** Respaldo de íconos (texto simple). Cuando exista el módulo temas, el tema puede dar SVG por el mismo nombre. */
  const RESPALDO = {
    'icono-importancia-alta': '■', 'icono-importancia-media': '▲', 'icono-importancia-baja': '●',
    'icono-rapida': '⚡', 'icono-lenta': '⏳', 'icono-celu': '📱', 'icono-compu': '💻', 'icono-calle': '👣',
    'icono-sin-donde': '◌', 'icono-yo': '●', 'icono-delegar': '→', 'icono-con-alguien': '∞', 'icono-flecha': '→',
    'icono-hecho': '✓', 'icono-por-hacer': '○', 'icono-libre': '~', 'icono-punto': '•', 'icono-sueltas': '~',
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  /** Los íconos dibujados de Shinobi (los mismos de la v0.88.27, temas/shinobi/iconos.ts): solo los usa Organización. */
  /** Color del «hueco» de los íconos dibujados (el fondo que se ve adentro del ícono). */
  const H = 'var(--ico-hueco, #121110)'
  const DIBUJOS = {
  // Importancia: ■ sello hanko, ▲ kasa, ● shuriken
  'icono-importancia-alta': `<rect x="4" y="4" width="16" height="16" rx="2.5" fill="currentColor" stroke="none" transform="rotate(-6 12 12)"/><path d="M8.5 9.5h7M12 7.5v9M8.5 14.5h7" stroke="${H}" stroke-width="1.6" transform="rotate(-6 12 12)"/>`,
  'icono-importancia-media': '<path d="M12 4.5 2.5 17h19z" fill="currentColor" stroke="none"/><path d="M1.5 18h21" stroke-width="2"/><circle cx="12" cy="4" r="1.3" fill="currentColor" stroke="none"/>',
  'icono-importancia-baja': `<path d="M12 1.5 14.6 9.4 22.5 12 14.6 14.6 12 22.5 9.4 14.6 1.5 12 9.4 9.4z" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2" fill="${H}" stroke="none"/>`,
  // Rapidez: kunai (rápida), makimono (lleva tiempo)
  'icono-rapida': '<path d="M21.5 2.5 10 11l3 3z" fill="currentColor" stroke="none"/><path d="M11 13 5.5 18.5" stroke-width="2.2"/><circle cx="4" cy="20" r="1.8"/><path d="M15 20h5M17 17h4" stroke-width="1.4" opacity=".7"/>',
  'icono-lenta': '<rect x="3" y="4.5" width="3.4" height="15" rx="1.7" fill="currentColor" stroke="none"/><rect x="17.6" y="4.5" width="3.4" height="15" rx="1.7" fill="currentColor" stroke="none"/><path d="M6.5 6.5h11v11h-11z"/><path d="M9 10h6M9 13.5h4" stroke-width="1.4"/>',
  // Dónde
  'icono-celu': '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M10.5 18.5h3"/>',
  'icono-compu': '<rect x="4" y="4.5" width="16" height="11" rx="1.4"/><path d="M1.5 19.5h21"/>',
  'icono-calle': `<ellipse cx="8.5" cy="15.5" rx="2.6" ry="4.6" fill="currentColor" stroke="none"/><ellipse cx="15.5" cy="8.5" rx="2.6" ry="4.6" fill="currentColor" stroke="none"/><path d="M7.2 13.5h2.6M14.2 6.5h2.6" stroke="${H}" stroke-width="1.3"/>`,
  'icono-sin-donde': '<circle cx="12" cy="12" r="7.5" stroke-dasharray="2 3"/>',
  // Quién
  'icono-yo': `<circle cx="12" cy="8.5" r="5" fill="currentColor" stroke="none"/><path d="M7.4 8.2h9.2" stroke="${H}" stroke-width="2.2"/><path d="M4 21c.8-4 4-6.5 8-6.5s7.2 2.5 8 6.5"/>`,
  'icono-delegar': '<path d="M3.5 19c1.5-7 6.5-11 15-11.5" stroke-width="2"/><path d="M14.5 3.5 19 7.5 14.8 11.8" stroke-width="2"/><circle cx="4" cy="19.5" r="1.6" fill="currentColor" stroke="none"/>',
  'icono-con-alguien': '<path d="M12 12c-2.2-2.6-3.8-4-6-4a4 4 0 0 0 0 8c2.2 0 3.8-1.4 6-4s3.8-4 6-4a4 4 0 0 1 0 8c-2.2 0-3.8-1.4-6-4z" stroke-width="2"/>',
  'icono-flecha': '<path d="M3 12h16" stroke-width="2"/><path d="M14 6.5 19.5 12 14 17.5" stroke-width="2"/>',
  // Estado y fecha
  'icono-hecho': '<path d="M4.5 12.5 9.5 17.5 20 6.5" stroke-width="2.8"/>',
  'icono-por-hacer': '<path d="M18.5 7.5A8 8 0 1 0 20 13.5" stroke-width="2.2" stroke-dasharray="3 2.4"/>',
  'icono-libre': '<path d="M2.5 10.5c3.5-.5 6 1.2 8.2 4.5 1.8-4.6 5-7.6 10.8-8.5-3.4 2.4-5.4 5.6-6.4 10.2" stroke-width="1.9"/><path d="M10.7 15 9 19.5" stroke-width="1.5"/>',
  'icono-punto': '<circle cx="12" cy="12" r="5" fill="currentColor" stroke="none"/>',
  'icono-sueltas': '<path d="M2.5 10.5c3.5-.5 6 1.2 8.2 4.5 1.8-4.6 5-7.6 10.8-8.5-3.4 2.4-5.4 5.6-6.4 10.2" stroke-width="1.9"/><path d="M10.7 15 9 19.5" stroke-width="1.5"/>',
}
  const svg = (n) => (DIBUJOS[n] ? `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DIBUJOS[n]}</svg>` : '')

  /** El tema, respondiendo por nombre genérico: I = ícono (nunca vacío), K = kanji decorativo ('' si el tema no usa). */
  function temaSek() {
    const icono = (n) => { try { return (window.SEK && SEK.icono(n)) || '' } catch (e) { return '' } }
    return {
      I(n) {
        const v = icono(n)
        if (!v || v.trim().startsWith('<')) return v || svg(n) || `<span class="ico ico-txt" aria-hidden="true">${RESPALDO[n] || ''}</span>`
        return `<span class="ico ico-txt" aria-hidden="true">${esc(v)}</span>`
      },
      K(n) { const v = icono(n); return v && !v.trim().startsWith('<') ? esc(v) : '' },
      evento(n, d) { try { window.SEK && SEK.evento(n, d) } catch (e) { /* nunca rompe */ } },
    }
  }

  /**
   * El «almacén» de Organización: el servidor. Guarda de a uno y en orden; si hay varios cambios seguidos,
   * manda solo el último. Si otro teléfono guardó en el medio, el servidor responde 409 y se vuelve a leer.
   */
  function almacenServidor() {
    let actualizado = 0
    let pendiente = null
    let corriendo = null
    async function leer() {
      const r = await SEK.api('/api/organizacion')
      actualizado = r.actualizado
      return r.datos
    }
    async function mandar() {
      while (pendiente) {
        const d = pendiente
        pendiente = null
        const r = await fetch('/api/organizacion', {
          method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ datos: d, antes: actualizado }),
        })
        const cuerpo = await r.json().catch(() => ({}))
        if (r.status === 401) { location.href = '/entrar'; return }
        if (!r.ok) { pendiente = null; const e = new Error(cuerpo.error || 'Algo falló.'); e.cambioAfuera = r.status === 409; throw e }
        actualizado = cuerpo.actualizado
      }
    }
    function guardar(datos) {
      pendiente = JSON.parse(JSON.stringify(datos))
      if (!corriendo) corriendo = mandar().finally(() => { corriendo = null })
      return corriendo
    }
    return { leer, guardar }
  }

  // ---------- Piezas ----------

  function icoFrente(T, f) {
    return f.tipo === 'sueltas' ? T.I('icono-sueltas') : esc(f.icono)
  }

  function cargar(almacen, hoy) {
    return almacen.leer().then((x) => M.normalizar(x, hoy), () => M.datosIniciales(hoy))
  }

  // ---------- Pantalla completa ----------

  function montarOrganizacion(lugar, op) {
    const T = temaSek()
    const hoyDe = op.hoy ?? (() => M.diaLocal())
    let datos = M.datosIniciales(hoyDe())
    let listo = false
    const ui =
      { editando: false, abierto: null, soloHoy: false, verHechas: {}, verIdeas: {}, anota: {}, anotaFijo: '', confirmar: null }
    const pila = []

    // Raíz en el lugar, y una capa aparte en <body> para la hoja, el «+» y el aviso (así nada los tapa).
    const raiz = document.createElement('div')
    raiz.className = 'fr'
    const capas = document.createElement('div')
    capas.className = 'fr fr-capas'
    capas.style.setProperty('--fr-abajo', op.abajo ?? '18px')
    capas.innerHTML = `<button class="fr-fab" data-anotar aria-label="Anotar algo">+</button><div class="fr-velo" data-cerrar></div>
      <div class="fr-hoja" role="dialog" aria-modal="true"><div class="fr-hoja-in"></div></div>
      <div class="fr-toast" role="status"><span class="fr-toast-t"></span><button data-deshacer>↩ Deshacer</button></div>`
    lugar.appendChild(raiz)
    document.body.appendChild(capas)
    const hojaIn = capas.querySelector('.fr-hoja-in')

    const fr = (id) => M.buscarFrente(datos, id)
    const avisar = (a, detalle) => { try { op.alAvisar?.(a, detalle) } catch { /* la app madre no rompe esto */ } }

    function guardar() {
      op.almacen.guardar(datos).catch((e) => {
        if (e && e.cambioAfuera) { toast(e.message, false); void refrescar(); return }
        toast('No se pudo guardar. Probá de nuevo.', false)
      })
    }
    function snap() {
      pila.push(JSON.stringify(datos))
      if (pila.length > 60) pila.shift()
    }
    function deshacer() {
      const v = pila.pop()
      if (!v) return
      datos = JSON.parse(v)
      guardar()
      todo()
      toast('Listo, volví atrás', false)
    }
    let tt
    function toast(m, conDeshacer = true) {
      const el = capas.querySelector('.fr-toast')
      ;(el.querySelector('.fr-toast-t')).textContent = m
      ;(el.querySelector('button')).hidden = !conDeshacer
      el.classList.add('on')
      clearTimeout(tt)
      tt = setTimeout(() => el.classList.remove('on'), 3200)
    }

    // ---------- Partes de la pantalla ----------

    const k = (n, resp) => T.K(n) || resp

    /** Círculo de la izquierda (solo en Sueltas): liso = anotada rápido; con ↻ = suelta de verdad. Tocarlo cambia. */
    function tipoHTML(f, t, grande = false) {
      if (f.tipo !== 'sueltas') return ''
      return `<button type="button" class="fr-tipo${t.verdadera ? ' fr-verdadera' : ''}${grande ? ' fr-tipo-g' : ''}" data-tipo="${esc(f.id)}|${esc(t.id)}" aria-pressed="${!!t.verdadera}" aria-label="${t.verdadera ? 'Suelta de verdad. Tocá para que sea anotada rápido' : 'Anotada rápido. Tocá para que sea suelta de verdad'}">${t.verdadera ? T.I('icono-por-hacer') : ''}</button>`
    }

    /** Círculo verde de la derecha: solo la línea si falta; lleno con ✓ si está hecha. */
    const okHTML = (f, t) => {
      const hecho = t.estado === 'hecho'
      return `<button class="fr-ok-c${hecho ? ' fr-ok-lleno' : ''}" data-ciclo="${esc(f.id)}|${esc(t.id)}" aria-label="${hecho ? 'Hecha. Tocá para volver a por hacer' : 'Marcar hecha'}">${hecho ? T.I('icono-hecho') : ''}</button>`
    }

    function tareaHTML(f, t) {
      const hoy = hoyDe()
      if (t.idea) return `<div class="fr-tarea fr-idea"><span class="fr-idea-ic" aria-hidden="true">💡</span>
        <div class="fr-tx" data-ficha="${esc(f.id)}|${esc(t.id)}" role="button" tabindex="0"><span>${esc(t.texto)}</span>${t.quien === 'alguien' ? `<small class="fr-sub"><span class="fr-resp fr-lazo">${T.I('icono-con-alguien')} necesito a alguien</span></small>` : ''}</div></div>`
      const hecho = t.estado === 'hecho'
      const meToca = M.toca(t, hoy)
      const sub = [t.quien === 'alguien' ? `<span class="fr-resp fr-lazo">${T.I('icono-con-alguien')} necesito a alguien</span>` : '', t.fecha && !hecho ? `<span class="${meToca ? 'fr-vence' : ''}">${M.cuando(t.fecha, hoy)}</span>` : ''].filter(Boolean).join(' · ')
      return `<div class="fr-tarea${hecho ? ' fr-hecha' : ' fr-pendiente'}${meToca ? ' fr-toca' : ''}">
        ${tipoHTML(f, t)}
        <div class="fr-tx" data-ficha="${esc(f.id)}|${esc(t.id)}" role="button" tabindex="0"><span>${esc(t.texto)}</span>${sub ? `<small class="fr-sub">${sub}</small>` : ''}</div>
        ${okHTML(f, t)}</div>`
    }

    /** «💡 Ideas · N», juntas abajo; se despliegan al tocar. */
    function ideasHTML(f) {
      const I = M.ideasDe(f)
      if (!I.length) return ''
      const ver = !!ui.verIdeas[f.id]
      return `<div class="fr-ideas"><button type="button" class="fr-ideas-cab" data-verideas="${esc(f.id)}" aria-expanded="${ver}">💡 Ideas · ${I.length}<span aria-hidden="true">${ver ? '▴' : '▾'}</span></button>${ver ? `<div class="fr-s-lista">${I.map((t) => tareaHTML(f, t)).join('')}</div>` : ''}</div>`
    }

    /** «✓ 2 hechas · Ver» y «🧹 Vaciar», abajo de cada lista. */
    function hechasHTML(f) {
      const n = M.tareasDe(f).filter((t) => t.estado === 'hecho').length
      if (!n) return ''
      const ver = !!ui.verHechas[f.id]
      return `<div class="fr-hechas"><button type="button" data-verhechas="${esc(f.id)}">✓ ${n} ${n === 1 ? 'hecha' : 'hechas'} · <u>${ver ? 'Ocultar' : 'Ver'}</u></button><button type="button" data-vaciar="${esc(f.id)}">🧹 Vaciar</button></div>`
    }

    function enso(p, c) {
      const L = 138
      return `<div class="fr-enso"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="22" fill="none" stroke="var(--fr-tarjeta-2)" stroke-width="5"/><circle class="fr-arco" cx="26" cy="26" r="22" fill="none" stroke="${esc(c)}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${L}" stroke-dashoffset="${L - (L * p) / 100}" transform="rotate(-100 26 26)"/></svg><b>${p}%</b></div>`
    }

    function cabecera() {
      const hoy = hoyDe()
      const r = M.resumen(datos, hoy)
      const [a, mes, d] = hoy.split('-').map(Number)
      const f = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(a, mes - 1, d))
      const kj = T.K('icono-organizacion')
      const n = r.meToca
      return `<header class="fr-cab">
        <div class="fr-barra"><div class="fr-marca">${kj ? `<span class="fr-kj fr-sombra" aria-hidden="true">${kj}</span>` : ''}Organización</div>
          <button class="fr-pill fr-lapiz" data-personalizar aria-pressed="${ui.editando}" aria-label="${ui.editando ? 'Listo' : 'Personalizar'}">${ui.editando ? '✔' : '✏'}</button></div>
        <div class="fr-fecha">${op.dia ? `<b>${esc(op.dia())}</b>${op.dia() ? ' · ' : ''}` : ''}${esc(f.charAt(0).toUpperCase() + f.slice(1))}</div>
      </header>
      <div class="fr-cajitas">
        <button class="fr-cajita fr-c-hoy${n ? ' fr-c-roja' : ' fr-c-verde'}" data-filtrohoy aria-pressed="${ui.soloHoy}" aria-label="${n} para hoy. Tocá para ver solo lo de hoy"><span class="fr-kj" aria-hidden="true">${k('icono-hoy', '今')}</span><span><b>${n ? n : '0 · todo listo ✓'}</b><small>${ui.soloHoy ? 'viendo solo hoy ✓' : n ? 'para hoy' : 'nada pendiente hoy'}</small></span></button>
        <div class="fr-cajita"><span class="fr-kj" aria-hidden="true">${k('icono-sello-hecho', '済')}</span><span><b>${r.porcentaje}%</b><small>hecho</small></span></div>
      </div>`
    }

    function tablero() {
      const hoy = hoyDe()
      const solo = ui.soloHoy
      const tocaF = (f) => f.tareas.some((t) => M.toca(t, hoy))
      const visibles = solo ? datos.frentes.filter(tocaF) : datos.frentes
      const SU = visibles.find((f) => f.tipo === 'sueltas')
      const fs = visibles.filter((f) => f.tipo !== 'sueltas')
      let h = ''
      if (SU) {
        const ts = (solo ? SU.tareas.filter((t) => M.toca(t, hoy)) : M.tareasDe(SU).filter((t) => t.estado !== 'hecho')).sort((a, b) => (a.fecha ?? '9').localeCompare(b.fecha ?? '9'))
        const hechas = !solo && ui.verHechas[SU.id] ? M.tareasDe(SU).filter((t) => t.estado === 'hecho') : []
        const kj = T.K('icono-sueltas-fondo')
        h += `<section class="fr-sueltas" data-abrir="${SU.id}" role="button" tabindex="0" aria-label="Sueltas: ${ts.length} cosas sin proyecto">${kj ? `<span class="fr-kj fr-s-kj" aria-hidden="true">${kj}</span>` : ''}
          <div class="fr-s-cab"><span class="fr-s-ic">${T.I('icono-sueltas')}</span><span class="fr-s-nom">${esc(SU.nombre)}<small>cosas sin proyecto · ${ts.length}</small></span></div>
          <div class="fr-s-lista">${ts.length ? ts.slice(0, M.LIMITE_SUELTAS).map((t) => tareaHTML(SU, t)).join('') : '<p class="fr-s-vacio">Nada suelto. Volá libre.</p>'}${hechas.map((t) => tareaHTML(SU, t)).join('')}</div>${ts.length > M.LIMITE_SUELTAS ? `<div class="fr-s-mas">+${ts.length - M.LIMITE_SUELTAS} más</div>` : ''}${solo ? '' : ideasHTML(SU) + hechasHTML(SU)}</section>`
      }
      if (!fs.length && !SU) h = '<div class="fr-vacio">Nada para hoy. Tocá la cajita «Hoy» para ver todo.</div>'
      else {
        h += '<div class="fr-grid">' + fs.map((f) => {
          const p = M.proxima(f, hoy)
          const nh = M.tareasDe(f).filter((t) => t.estado === 'hecho').length
          const ni = M.ideasDe(f).length
          return `<div class="fr-frente" role="button" tabindex="0" style="--c:${esc(f.color)}" data-abrir="${esc(f.id)}">
            <div class="fr-f-cab"><span class="fr-f-ic">${icoFrente(T, f)}</span><span class="fr-f-nom"><span class="fr-f-ln"><span class="fr-f-tt">${esc(f.nombre)}</span><span class="fr-f-ds">${esc(f.sub || '')}</span></span><span class="fr-f-sg">sigue: ${p ? esc(p.texto) : 'todo hecho'}${nh ? ` · <span class="fr-f-ok">✓ ${nh} ${nh === 1 ? 'hecha' : 'hechas'}</span>` : ''}${ni ? ` · <span class="fr-f-idea">💡 ${ni} ${ni === 1 ? 'idea' : 'ideas'}</span>` : ''}</span></span>${enso(M.avance(f), f.color)}<span class="fr-mover"><button data-mover="${esc(f.id)}|-1" aria-label="Subir ${esc(f.nombre)}">↑</button><button data-mover="${esc(f.id)}|1" aria-label="Bajar ${esc(f.nombre)}">↓</button></span></div></div>`
        }).join('') + (ui.editando ? '<button class="fr-nuevo-frente" data-nuevofrente>+ Nuevo frente</button>' : '') + '</div>'
      }
      const A = datos.archivados
      if (A.length) h += `<details class="fr-finalizados"><summary>Finalizados · ${A.length}</summary>${A.map((f) => `<div class="fr-fin-fila"><span>${icoFrente(T, f)} ${esc(f.nombre)} · ${f.tareas.filter((t) => t.estado === 'hecho').length}/${f.tareas.length} hechas</span><span class="fr-acc-elim">${confirmarHTML(f) || `<button class="fr-secundario" data-reabrir="${esc(f.id)}">Reabrir</button><button class="fr-peligro fr-mini" data-eliminar="${esc(f.id)}" aria-label="Eliminar ${esc(f.nombre)}">✕</button>`}</span></div>`).join('')}</details>`
      return `<section class="fr-tablero${ui.editando ? ' fr-editando' : ''}" aria-label="Tablero de frentes">${h}</section>`
    }

    function confirmarHTML(f) {
      if (ui.confirmar !== f.id) return ''
      const n = f.tareas.length
      return `<span class="fr-confirmar"><span>¿Eliminar «${esc(f.nombre)}»${n ? ` y sus ${n} tareas` : ''}?</span><button class="fr-peligro" data-eliminar-si="${esc(f.id)}">Sí, eliminar</button><button class="fr-secundario" data-eliminar-no>Cancelar</button></span>`
    }

    // ---------- Hojas (lo que sube desde abajo) ----------

    /** Una tira de la hoja: kanji + nombre arriba, borde rojo a la izquierda. */
    const tira = (kanji, resp, titulo, inner) => `<section class="fr-tira-g"><div class="fr-tira-t"><span aria-hidden="true">${k('kanji-' + kanji, resp)}</span>${titulo}</div>${inner}</section>`

    /** Las tres tiras (Frente, Cuándo, Quién), iguales en Anotar y en la hoja de una tarea. */
    function tirasHTML(sel) {
      const hoy = hoyDe()
      const man = M.sumarDias(hoy, 1)
      const otra = sel.fecha && sel.fecha !== hoy && sel.fecha !== man ? sel.fecha : ''
      const fs = datos.frentes.filter((f) => f.tipo !== 'sueltas')
      const frentes = fs.length ? `<div class="fr-cuadros">${fs.map((f) => `<button type="button" class="fr-cuadro" style="--c:${esc(f.color)}" data-elegir="${esc(f.id)}" aria-pressed="${sel.frente === f.id}"><span class="fr-cu-ic">${icoFrente(T, f)}</span><span class="fr-cu-n">${esc(f.nombre)}</span></button>`).join('')}</div>` : '<p class="fr-ayuda">Todavía no hay frentes. Se crean con el lápiz ✏.</p>'
      const fecha = `<div class="fr-botones3"><button type="button" class="fr-boton" data-cuando="${hoy}" aria-pressed="${sel.fecha === hoy}">Hoy</button><button type="button" class="fr-boton" data-cuando="${man}" aria-pressed="${sel.fecha === man}">Mañana</button><label class="fr-boton fr-elegir" aria-pressed="${!!otra}">📅 <span>${otra ? esc(M.cuando(otra, hoy)) : 'Elegir'}</span><input type="date" data-cuando-otra value="${esc(otra)}" aria-label="Elegir fecha"></label></div>`
      const quien = `<div class="fr-quien"><button type="button" class="fr-boton" data-alguien aria-pressed="${!!sel.alguien}">${T.I('icono-con-alguien')} Necesito a alguien</button><span class="fr-ayuda">si no, la hacés vos</span></div>`
      // Suelta de verdad (↻): no va a ningún frente, se esconde «Frente». Idea (💡): no lleva fecha, se esconde «Cuándo».
      return (sel.verdadera || sel.fijo ? '' : tira('frente', '組', 'Frente', frentes)) + (sel.idea ? '' : tira('fecha', '日', 'Cuándo', fecha)) + tira('quien', '人', 'Quién', quien)
    }

    /** Botoncito 💡 a la derecha de lo que escribís: se prende y se apaga. */
    const ideaBtn = (on) => `<button type="button" class="fr-idea-btn" data-idea aria-pressed="${!!on}" aria-label="${on ? 'Es una idea. Tocá para que sea tarea' : 'Marcar como idea'}">💡</button>`

    function hojaFrente(f) {
      const hoy = hoyDe()
      hojaIn.classList.remove('fr-junta')
      const pend = M.tareasDe(f).filter((t) => t.estado !== 'hecho').sort((a, b) => (M.toca(b, hoy) ? 1 : 0) - (M.toca(a, hoy) ? 1 : 0))
      const hechas = ui.verHechas[f.id] ? M.tareasDe(f).filter((t) => t.estado === 'hecho') : []
      const kj = T.K('icono-sueltas-fondo')
      hojaIn.innerHTML = `<div class="fr-asa"></div><div class="fr-h-cab"><span class="fr-f-ic" style="--c:${esc(f.color)}">${icoFrente(T, f)}</span><h3>${ui.editando && f.tipo !== 'sueltas' ? `<input class="fr-linea fr-nombre" data-nombre-frente="${esc(f.id)}" value="${esc(f.nombre)}" aria-label="Nombre del frente">` : esc(f.nombre)}</h3>${f.tipo === 'sueltas' ? (kj ? `<span class="fr-kj fr-sombra fr-sec-kj" aria-hidden="true">${kj}</span>` : '') : enso(M.avance(f), f.color)}<button class="fr-cerrar" data-cerrar aria-label="Cerrar">✕</button></div>
        ${ui.editando && f.tipo !== 'sueltas' ? `<div class="fr-grupo"><span class="fr-etq">Descripción</span><input class="fr-linea fr-mini" data-sub-frente="${esc(f.id)}" value="${esc(f.sub || '')}" placeholder="Una frase corta" aria-label="Descripción del frente"><span class="fr-etq">Color</span><div class="fr-chips">${M.COLORES.map((c) => `<button class="fr-swatch" style="--c:${c}" data-color="${esc(f.id)}|${c}" aria-pressed="${c === f.color}" aria-label="Color ${c}"></button>`).join('')}</div><span class="fr-etq">Ícono</span><div class="fr-chips">${M.ICONOS_FRENTE.map((e) => `<button class="fr-chip" data-icono="${esc(f.id)}|${e}" aria-pressed="${e === f.icono}">${e}</button>`).join('')}</div></div>` : ''}
        <button class="fr-primario fr-agregar-btn" data-agregar-en="${esc(f.id)}">+ Agregar</button>
        ${pend.length || hechas.length ? `<div class="fr-grupo"><span class="fr-etq">Por hacer · ${pend.length}</span>${pend.map((t) => tareaHTML(f, t)).join('')}${hechas.map((t) => tareaHTML(f, t)).join('')}</div>` : ''}
        ${ideasHTML(f)}
        ${hechasHTML(f)}
        <div class="fr-grupo"><span class="fr-etq">Nota rápida</span><textarea class="fr-nota" data-nota="${esc(f.id)}" placeholder="Algo para acordarte de este frente…">${esc(f.nota || '')}</textarea></div>
        ${f.tipo === 'sueltas' ? '' : `<div class="fr-acc-f">${f.finalizado ? `<button class="fr-secundario" data-reabrir="${esc(f.id)}">Reabrir frente</button>` : `<button class="fr-secundario" data-finalizar="${esc(f.id)}">${T.I('icono-hecho')} Finalizar frente</button>`}<span class="fr-acc-elim">${confirmarHTML(f) || `<button class="fr-peligro" data-eliminar="${esc(f.id)}">✕ Eliminar frente</button>`}</span></div>`}`
    }

    function hojaTarea(fid, tid) {
      const x = M.buscarTarea(datos, fid, tid)
      if (!x) { cerrar(); return }
      const { f, t } = x
      hojaIn.classList.add('fr-junta')
      const sel = { frente: f.tipo === 'sueltas' ? '' : f.id, fecha: t.fecha || '', alguien: t.quien === 'alguien', verdadera: f.tipo === 'sueltas' && !!t.verdadera, idea: !!t.idea }
      hojaIn.innerHTML = `<div class="fr-asa"></div><div class="fr-h-cab"><button class="fr-volver" data-abrir="${esc(f.id)}">← ${icoFrente(T, f)} ${esc(f.nombre)}</button><span style="flex:1"></span><button class="fr-cerrar" data-cerrar aria-label="Cerrar">✕</button></div>
        <div class="fr-linea-t">${tipoHTML(f, t, true)}<input class="fr-linea" data-ficha-texto="${esc(f.id)}|${esc(t.id)}" value="${esc(t.texto)}" aria-label="Texto de la tarea">${ideaBtn(t.idea)}</div>
        ${t.idea ? '<button class="fr-primario fr-marcar" data-convertir>Convertir en tarea</button>' : t.estado === 'hecho' ? `<button class="fr-secundario fr-marcar" data-set="estado|por_hacer">${T.I('icono-por-hacer')} Volver a por hacer</button>` : `<button class="fr-primario fr-marcar" data-set="estado|hecho">${T.I('icono-hecho')} Marcar hecha</button>`}
        ${tirasHTML(sel)}
        <button type="button" class="fr-borrar" data-borrar>🗑 Borrar ${t.idea ? 'idea' : 'tarea'}</button>`
    }

    /**
     * El formulario de anotar: el mismo en la hoja del + (fijo = '') y adentro de un frente (fijo = id del frente,
     * sin la tira «Frente»). Lo elegido vive en ui.anota y se repinta en el lugar (pintarForm), sin tocar el
     * campo de texto: así el teclado del celu no se cierra y se abre a cada toque.
     */
    function formAnotarHTML(A, fijo) {
      const fF = fijo ? fr(fijo) : null
      const conCirculo = fF ? fF.tipo === 'sueltas' : !A.frente
      const sel = { ...A, frente: fijo || A.frente, verdadera: conCirculo && !!A.verdadera, fijo }
      const circ = conCirculo ? tipoHTML({ id: '', tipo: 'sueltas' }, { id: 'nueva', verdadera: A.verdadera }, true) : fF ? '' : '<span class="fr-tipo fr-tipo-g fr-tipo-no" aria-hidden="true"></span>'
      const ph = A.idea ? 'Tu idea…' : fF ? (fF.tipo === 'sueltas' ? 'Agregar algo suelto…' : 'Agregar en ' + fF.nombre + '…') : 'Escribí y listo…'
      return `<form class="fr-grupo fr-anotar" data-anotar-form data-fijo="${esc(fijo || '')}" autocomplete="off">
        <div class="fr-linea-t"><span class="fr-circ">${circ}</span><input class="fr-linea" name="texto" value="${esc(A.texto || '')}" placeholder="${esc(ph)}" aria-label="Qué hay que hacer">${ideaBtn(A.idea)}</div>
        <div class="fr-tiras">${tirasHTML(sel)}</div>
        <button class="fr-primario" type="submit">${A.idea ? 'Guardar idea' : fF ? 'Agregar' : 'Anotar'}</button></form>`
    }

    /** Repinta lo elegido del formulario sin reemplazar el campo de texto. */
    function pintarForm() {
      const form = hojaIn.querySelector('[data-anotar-form]')
      if (!form) return
      const tmp = document.createElement('div')
      tmp.innerHTML = formAnotarHTML(ui.anota, form.dataset.fijo || '')
      const n = tmp.firstElementChild
      for (const sel of ['.fr-circ', '.fr-tiras']) form.querySelector(sel).innerHTML = n.querySelector(sel).innerHTML
      form.querySelector('.fr-idea-btn').replaceWith(n.querySelector('.fr-idea-btn'))
      form.querySelector('[type=submit]').textContent = n.querySelector('[type=submit]').textContent
      form.querySelector('input[name="texto"]').placeholder = n.querySelector('input[name="texto"]').placeholder
    }

    function hojaAnotar() {
      hojaIn.classList.add('fr-junta')
      // Desde un frente («+ Agregar»): la misma hoja, sin la tira Frente y con «←» para volver al frente.
      const fF = ui.anotaFijo ? fr(ui.anotaFijo) : null
      hojaIn.innerHTML = `<div class="fr-asa"></div><div class="fr-h-cab">${fF ? `<button class="fr-volver" data-abrir="${esc(fF.id)}">← ${icoFrente(T, fF)} ${esc(fF.nombre)}</button><span style="flex:1"></span>` : '<h3>Anotar</h3>'}<button class="fr-cerrar" data-cerrar aria-label="Cerrar">✕</button></div>
        ${formAnotarHTML(ui.anota, fF ? fF.id : '')}`
    }

    function abrir(cual) {
      ui.abierto = cual
      ui.confirmar = null
      if (!cual.startsWith('t:')) ui.anota = {}
      if (cual !== 'anotar') ui.anotaFijo = ''
      if (cual === 'anotar') { hojaAnotar(); setTimeout(() => (hojaIn.querySelector('input[name="texto"]'))?.focus(), 250) }
      else if (cual.startsWith('t:')) { const [a, b] = cual.slice(2).split('|'); hojaTarea(a, b) }
      else { const f = fr(cual); if (!f) return; hojaFrente(f) }
      const hoja = capas.querySelector('.fr-hoja')
      const yaAbierta = hoja.classList.contains('on')
      hoja.classList.add('on')
      capas.querySelector('.fr-velo') .classList.add('on')
      if (!yaAbierta) T.evento('aparecer', { elemento: hojaIn })
    }
    function cerrar() {
      ui.abierto = null
      ui.confirmar = null
      capas.querySelector('.fr-hoja') .classList.remove('on')
      capas.querySelector('.fr-velo') .classList.remove('on')
    }
    function redibujarHoja() {
      const a = ui.abierto
      if (!a || a === 'anotar') return
      if (a.startsWith('t:')) { const [x, y] = a.slice(2).split('|'); hojaTarea(x, y) }
      else { const f = fr(a); if (f) hojaFrente(f); else cerrar() }
    }

    function todo() {
      if (!listo) { raiz.innerHTML = '<p class="fr-cargando">Cargando…</p>'; return }
      raiz.innerHTML = cabecera() + tablero()
      redibujarHoja()
    }

    function cambio(fn, redibujar = true) {
      snap()
      fn()
      guardar()
      if (redibujar) todo()
    }

    function setEstado(fid, tid, estado, el) {
      const hoy = hoyDe()
      const antes = M.meToca(datos, hoy).length
      if (!M.buscarTarea(datos, fid, tid)) return
      // El efecto va antes de redibujar: toma el lugar del elemento mientras todavía está en pantalla.
      if (estado === 'hecho') T.evento('completar', { elemento: el ?? null })
      let t = null
      cambio(() => { t = M.marcar(datos, fid, tid, estado, hoy) })
      if (!t) return
      const tarea = t
      avisar(estado === 'hecho' ? 'tarea.hecha' : 'tarea.cambiada', { frente: fr(fid), tarea })
      if (estado === 'hecho') {
        toast('Hecho: ' + tarea.texto)
        if (antes > 0 && !M.meToca(datos, hoy).length) { T.evento('logro', { texto: 'Terminaste todo lo de hoy' }); setTimeout(() => toast('¡Terminaste todo lo de hoy!', false), 900) }
      }
    }

    /** Lo elegido en las tiras: en Anotar se guarda en ui.anota; en la hoja de una tarea se aplica enseguida. */
    function elegirEnTiras(campo, valor) {
      const hoy = hoyDe()
      if (hojaIn.querySelector('[data-anotar-form]') && !ui.abierto?.startsWith('t:')) {
        const A = ui.anota
        if (campo === 'frente') A.frente = A.frente === valor ? '' : valor
        if (campo === 'fecha') A.fecha = A.fecha === valor ? '' : valor
        if (campo === 'fechaOtra') A.fecha = valor
        if (campo === 'alguien') A.alguien = !A.alguien
        if (campo === 'idea') A.idea = !A.idea
        pintarForm()
        return
      }
      if (!ui.abierto?.startsWith('t:')) return
      const [fid, tid] = ui.abierto.slice(2).split('|')
      const x = M.buscarTarea(datos, fid, tid)
      if (!x) return
      if (campo === 'frente') {
        const destino = valor === fid ? datos.frentes.find((f) => f.tipo === 'sueltas')?.id : valor
        if (!destino || destino === fid) return
        let ok = false
        // ui.abierto cambia antes de redibujar, así la hoja sigue abierta con la tarea en su frente nuevo.
        cambio(() => { ok = M.moverTarea(datos, fid, tid, destino, hoy); if (ok) ui.abierto = 't:' + destino + '|' + tid })
        if (ok) toast('Movida a ' + fr(destino)?.nombre)
        return
      }
      const cambios = campo === 'idea' ? { idea: !x.t.idea } : campo === 'alguien' ? { quien: x.t.quien === 'alguien' ? 'yo' : 'alguien' }
        : campo === 'fecha' ? { fecha: x.t.fecha === valor ? '' : valor } : { fecha: valor }
      let t = null
      cambio(() => { t = M.cambiarTarea(datos, fid, tid, cambios, hoy) })
      if (t) avisar('tarea.cambiada', { frente: fr(fid), tarea: t })
    }

    // ---------- Manejadores ----------

    function alClic(ev) {
      const objetivo = ev.target
      const b = objetivo.closest('button,[data-abrir],[data-ficha],[data-cerrar]')
      if (!b) return
      const d = b.dataset
      const hoy = hoyDe()
      if (d.mover) { ev.stopPropagation(); const [fid, dir] = d.mover.split('|'); cambio(() => M.moverFrente(datos, fid, Number(dir))); return }
      if (d.ciclo) { ev.stopPropagation(); const [f, t] = d.ciclo.split('|'); const x = M.buscarTarea(datos, f, t); if (x) setEstado(f, t, x.t.estado === 'hecho' ? 'por_hacer' : 'hecho', b.closest('.fr-tarea')); return }
      if (d.tipo !== undefined) {
        ev.stopPropagation()
        if (d.tipo === '|nueva') { ui.anota.verdadera = !ui.anota.verdadera; if (ui.anota.verdadera) ui.anota.frente = ''; pintarForm(); return }
        const [f, t] = d.tipo.split('|'); const x = M.buscarTarea(datos, f, t)
        if (x) cambio(() => M.cambiarTarea(datos, f, t, { verdadera: !x.t.verdadera }, hoy))
        return
      }
      if (d.verideas) { ev.stopPropagation(); ui.verIdeas[d.verideas] = !ui.verIdeas[d.verideas]; todo(); return }
      if ('idea' in d) { elegirEnTiras('idea'); return }
      if ('convertir' in d) {
        if (!ui.abierto?.startsWith('t:')) return
        const [fid, tid] = ui.abierto.slice(2).split('|')
        cambio(() => M.cambiarTarea(datos, fid, tid, { idea: false }, hoy))
        toast('Ahora es tarea: ponele fecha si querés')
        return
      }
      if (d.verhechas) { ev.stopPropagation(); ui.verHechas[d.verhechas] = !ui.verHechas[d.verhechas]; todo(); return }
      if (d.vaciar) { ev.stopPropagation(); let n = 0; cambio(() => { n = M.vaciarHechas(datos, d.vaciar) }); ui.verHechas[d.vaciar] = false; todo(); toast(`Vaciadas ${n} ${n === 1 ? 'hecha' : 'hechas'}`); return }
      if (d.ficha) { ev.stopPropagation(); abrir('t:' + d.ficha); return }
      if ('eliminarNo' in d) { ui.confirmar = null; todo(); return }
      if (d.eliminarSi) {
        const f = fr(d.eliminarSi)
        if (!f) return
        const n = f.nombre
        ui.confirmar = null
        cambio(() => M.eliminarFrente(datos, f.id))
        if (ui.abierto === f.id) cerrar()
        avisar('frente.cambiado', { frente: f })
        toast('Eliminado: ' + n)
        return
      }
      if (d.eliminar) { ev.stopPropagation(); ui.confirmar = d.eliminar; todo(); return }
      if (d.reabrir) { ev.stopPropagation(); let f = null; cambio(() => { f = M.reabrirFrente(datos, d.reabrir , hoy) }); if (f) { toast('Reabierto: ' + (f).nombre); avisar('frente.cambiado', { frente: f }) } return }
      if (d.abrir) { if (ui.editando && objetivo.closest('input')) return; abrir(d.abrir); return }
      if ('cerrar' in d) { cerrar(); return }
      if ('anotar' in d) { ui.anotaFijo = ''; abrir('anotar'); return }
      if (d.agregarEn) { ui.anotaFijo = d.agregarEn; abrir('anotar'); return }
      if ('deshacer' in d) { deshacer(); capas.querySelector('.fr-toast') .classList.remove('on'); return }
      if ('personalizar' in d) { ui.editando = !ui.editando; todo(); return }
      if ('filtrohoy' in d) { ui.soloHoy = !ui.soloHoy; todo(); return }
      if ('nuevofrente' in d) { let f = null; cambio(() => { f = M.nuevoFrente(datos, hoy) }); if (f) { abrir((f).id); setTimeout(() => (hojaIn.querySelector('[data-nombre-frente]'))?.select(), 300) } return }
      if (d.finalizar) { let f = null; cambio(() => { f = M.finalizarFrente(datos, d.finalizar , hoy) }); if (f) { cerrar(); todo(); toast('Frente finalizado: ' + (f).nombre); avisar('frente.cambiado', { frente: f }) } return }
      if (d.color) { const [f, c] = d.color.split('|'); cambio(() => M.cambiarFrente(datos, f, { color: c })); return }
      if (d.icono) { const [f, c] = d.icono.split('|'); cambio(() => M.cambiarFrente(datos, f, { icono: c })); return }
      if (d.elegir !== undefined) { elegirEnTiras('frente', d.elegir); return }
      if (d.cuando) { elegirEnTiras('fecha', d.cuando); return }
      if ('alguien' in d) { elegirEnTiras('alguien'); return }
      if ('borrar' in d) {
        if (!ui.abierto?.startsWith('t:')) return
        const [fid, tid] = ui.abierto.slice(2).split('|')
        let t = null
        cambio(() => { t = M.borrarTarea(datos, fid, tid) })
        if (t) { cerrar(); toast('Borrada: ' + t.texto) }
        return
      }
      if (d.set) {
        if (!ui.abierto?.startsWith('t:')) return
        const [fid, tid] = ui.abierto.slice(2).split('|')
        const [campo, val] = d.set.split('|')
        if (campo === 'estado') { setEstado(fid, tid, val === 'hecho' ? 'hecho' : 'por_hacer', b); if (val === 'hecho') cerrar() }
        return
      }
    }

    function alEnviar(ev) {
      const form = ev.target
      if (!form.matches('[data-anotar-form]')) return
      ev.preventDefault()
      const i = form.querySelector('input[name="texto"]')
      const tx = i.value.trim()
      if (!tx) { i.focus(); return }
      const hoy = hoyDe()
      let r = null
      const A = ui.anota
      const fijo = form.dataset.fijo || ''
      const fF = fijo ? fr(fijo) : null
      const verdadera = !!A.verdadera && (fF ? fF.tipo === 'sueltas' : true)
      cambio(() => { r = M.anotar(datos, tx, { frente: fijo || (verdadera ? '' : A.frente), fecha: A.fecha, alguien: A.alguien, verdadera, idea: A.idea }, hoy) })
      ui.anota = {}
      // Desde un frente: vuelve al frente, con la tarea nueva en su lista. Desde el +: queda lista para otra.
      if (fijo) abrir(fijo)
      else { i.value = ''; pintarForm(); i.focus() }
      if (r) { avisar('tarea.creada', { frente: r.f, tarea: r.t }); toast((r.t.idea ? 'Idea guardada en ' : 'Anotada en ') + r.f.nombre) }
    }

    function alEscribir(ev) {
      const el = ev.target
      if (el.name === 'texto' && el.closest('[data-anotar-form]')) ui.anota.texto = el.value
    }

    /** En el formulario, tocar un botón no le saca el foco al texto (el teclado del celu queda abierto). */
    function alApoyar(ev) {
      const b = ev.target.closest('[data-anotar-form] button')
      const a = document.activeElement
      if (b && a && a.name === 'texto' && a.closest('[data-anotar-form]')) ev.preventDefault()
    }

    function alCambiar(ev) {
      const el = ev.target
      if (el.matches('[data-cuando-otra]')) { if (el.value) elegirEnTiras('fechaOtra', el.value); return }
    }

    function alSalir(ev) {
      const el = ev.target
      const hoy = hoyDe()
      if (el.dataset.fichaTexto) { const [a, b] = el.dataset.fichaTexto.split('|'); const x = M.buscarTarea(datos, a, b); const v = el.value.trim(); if (x && v && v !== x.t.texto) cambio(() => M.cambiarTarea(datos, a, b, { texto: v }, hoy)); return }
      if (el.dataset.nombreFrente) { const f = fr(el.dataset.nombreFrente); const v = el.value.trim(); if (f && v && v !== f.nombre) cambio(() => M.cambiarFrente(datos, f.id, { nombre: v })); return }
      if (el.dataset.subFrente) { const f = fr(el.dataset.subFrente); const v = el.value.trim(); if (f && v !== (f.sub || '')) cambio(() => M.cambiarFrente(datos, f.id, { sub: v })); return }
      if (el.dataset.nota) { const f = fr(el.dataset.nota); if (f && (f.nota || '') !== el.value) cambio(() => M.cambiarFrente(datos, f.id, { nota: el.value }), false); return }
    }

    function alTecla(ev) {
      const el = ev.target
      if (ev.key === 'Escape') { cerrar(); return }
      if ((ev.key === 'Enter' || ev.key === ' ') && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA' && el.tagName !== 'BUTTON') {
        if (el.dataset.ficha) { ev.preventDefault(); abrir('t:' + el.dataset.ficha); return }
        if (el.dataset.abrir) { ev.preventDefault(); abrir(el.dataset.abrir); return }
      }
      if (ev.key === 'Enter' && el.tagName === 'INPUT' && !el.closest('form')) { ev.preventDefault(); (el).blur() }
    }

    const escuchas = [['click', alClic], ['submit', alEnviar], ['input', alEscribir], ['pointerdown', alApoyar], ['mousedown', alApoyar], ['change', alCambiar], ['focusout', alSalir], ['keydown', alTecla]]
    for (const el of [raiz, capas]) for (const [n, fn] of escuchas) el.addEventListener(n, fn)

    async function refrescar() {
      datos = await cargar(op.almacen, hoyDe())
      listo = true
      todo()
    }

    todo()
    void refrescar().then(() => {
      if (op.abrir === 'anotar') abrir('anotar')
      else if (op.abrir && fr(op.abrir)) abrir(op.abrir)
    })

    return {
      desmontar() {
        clearTimeout(tt)
        for (const el of [raiz, capas]) for (const [n, fn] of escuchas) el.removeEventListener(n, fn)
        raiz.remove()
        capas.remove()
      },
      refrescar,
    }
  }

  // ---------- Arranque ----------
  document.body.classList.add('org-pagina') // el estilo sin cabecera es solo de esta página (Hoy también carga estilo.css)
  const marco = SEK.v88.montar({ activo: 'mas', companero: 'esquina' })
  let dia = ''
  SEK.api('/api/organizacion').then((r) => {
    const abrir = new URLSearchParams(location.search).get('abrir') || undefined
    const hoy = r.hoy
    const org = montarOrganizacion(document.getElementById('organizacion'), {
      almacen: almacenServidor(), nombre: r.nombre || 'Yo', hoy: () => hoy, abrir, abajo: 'calc(var(--nav-alto) + 16px)', dia: () => dia,
    })
    // «Día 10» adelante de la fecha (la cabecera de la app no se muestra en Organización).
    if (marco && marco.listo) marco.listo.then((x) => { dia = (SEK.v88.textoMini && x && x.ciclo) ? SEK.v88.textoMini(x.ciclo) : ''; if (dia) org.refrescar() }).catch(() => {})
  }).catch((e) => SEK.mensaje(e.message, true))
})()
