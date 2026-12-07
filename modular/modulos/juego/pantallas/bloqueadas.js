// «Apps bloqueadas» (Juego → ⚙), como la eligió Navil (0.42): cada app con su cuenta regresiva ⏳; a las 2 h sin
// intentos aparece «Desbloquear», que pide la contraseña. Bloquear no pide nada (pero primero hay que poner contraseña).
// Todo vive en Android (plugin Sek: bloqueoEstado/Agregar/Quitar/Clave); Android es el que decide si se puede quitar.
(function () {
  'use strict'
  const { seguro, nativo } = SEK
  const { esc, avisar, hoja, confirmar } = SEK.v88
  const B = SEK.bloqueo
  SEK.v88.montar({ activo: 'juego', companero: 'esquina' })
  const caja = document.getElementById('caja')
  let e = null, apps = [], elegir = false, buscar = ''

  /** Llama a Android. En el navegador de prueba se puede simular con window.SEK_BLOQUEO_PRUEBA. */
  const llamar = (metodo, o) => (window.SEK_BLOQUEO_PRUEBA ? window.SEK_BLOQUEO_PRUEBA(metodo, o || {}) : nativo(metodo, o))

  const ERRORES = {
    clave: 'La contraseña no es esa.',
    espera: 'Esa app se intentó abrir hace menos de 2 h.',
    'sin-clave': 'Primero poné tu contraseña.',
    vacia: 'Escribí una contraseña.',
    app: 'No se pudo con esa app.',
    error: 'No se pudo guardar.',
  }

  async function refrescar() {
    const r = await llamar('bloqueoEstado')
    if (!r) { e = null; pintar(); return }
    let lista = []
    try { lista = JSON.parse(r.apps || '[]') } catch (x) { lista = [] }
    e = { ...r, apps: lista, diferencia: Date.now() - (r.ahora || Date.now()) }
    pintar()
  }

  async function cargarApps() {
    const r = await llamar('vigiaApps')
    if (r) { try { apps = JSON.parse(r.apps || '[]').sort((a, b) => a.nombre.localeCompare(b.nombre)) } catch (x) { apps = [] } }
  }

  const ahora = () => Date.now() - (e ? e.diferencia : 0)

  function pintar() {
    if (!e) {
      caja.innerHTML = '<p class="aviso-chico">Esto funciona solo en la app de Android (APK).</p>'
      return
    }
    const icono = new Map(apps.map((a) => [a.paquete, a.icono]))
    const img = (src) => (src ? `<img src="${esc(src)}" alt="">` : '<span class="vigia-sin-icono" aria-hidden="true">📱</span>')
    const q = buscar.trim().toLowerCase()
    const ya = new Set(e.apps.map((a) => a.paquete))
    const filtradas = apps.filter((a) => !ya.has(a.paquete) && (!q || a.nombre.toLowerCase().includes(q)))
    const faltanPermisos = !(e.uso && e.encima)
    const t = ahora()
    caja.innerHTML = `
      ${faltanPermisos || !e.bateria ? `<section class="tarjeta"><div class="tarjeta-cab"><h2>Permisos de Android</h2></div>
        ${permiso('uso', 'Ver qué app está abierta', e.uso)}
        ${permiso('encima', 'Aparecer encima de otras apps', e.encima)}
        ${permiso('bateria', 'Sin ahorro de batería (recomendado)', e.bateria)}
        <p class="ayuda">Android abre el ajuste: buscá SEK, activalo y volvé. SEK no ve lo que hacés adentro de las apps.</p>
      </section>` : ''}
      ${e.tieneClave ? '' : `<section class="tarjeta" style="border-color: var(--acento)"><div class="tarjeta-cab"><h2>Primero, tu contraseña</h2></div>
        <p class="chico texto-2">Es la que vas a necesitar para desbloquear. La elegís vos, del largo que quieras. Si te la olvidás, no hay forma de recuperarla.</p>
        <button type="button" class="boton primario ancho" id="poner-clave">Poner contraseña</button></section>`}
      <section class="tarjeta"><div class="tarjeta-cab"><h2>Bloqueadas</h2></div>
        ${e.apps.length ? '' : '<p class="texto-3 chico">Todavía no bloqueaste ninguna app.</p>'}
        ${e.apps.map((a) => {
          const f = B.falta(a.ultimo, t)
          const boton = f > 0
            ? `<button type="button" class="boton chico suave" disabled style="opacity: .55" aria-label="Faltan ${esc(B.duracion(f))}">⏳ ${esc(B.corto(f))}</button>`
            : `<button type="button" class="boton chico" style="border-color: var(--acento)" data-quitar="${esc(a.paquete)}">Desbloquear</button>`
          return `<div class="vigia-app">${img(icono.get(a.paquete))}
            <span class="crece col" style="gap: 1px;"><b>${esc(a.nombre)}</b><span class="chico texto-3">${esc(B.linea(a, t))}${a.hoy ? ` · ${a.hoy} hoy` : ''}</span></span>${boton}</div>`
        }).join('')}
        <button type="button" class="boton ancho" id="elegir" ${e.tieneClave ? '' : 'disabled'}>${elegir ? 'Listo' : '+ Bloquear una app'}</button>
        ${elegir ? `<div class="col"><input class="vigia-buscar" id="buscar" type="search" placeholder="Buscar app…" value="${esc(buscar)}">
          <div class="vigia-lista">${filtradas.map((a) => `<button type="button" class="vigia-app vigia-elegible" data-sumar="${esc(a.paquete)}">${img(a.icono)}<span class="crece">${esc(a.nombre)}</span></button>`).join('')}
          ${filtradas.length ? '' : '<p class="texto-3 chico">No hay más apps.</p>'}</div></div>` : ''}
        <p class="ayuda">Bloquear no pide nada. Desbloquear pide tu contraseña y que esa app no se haya intentado abrir en 2 h.</p>
      </section>
      ${e.tieneClave ? `<section class="tarjeta"><div class="fila entre chico"><span><b>Contraseña</b><br><span class="texto-3">Puesta</span></span>
        <button type="button" class="boton chico suave" id="cambiar-clave">Cambiar</button></div></section>` : ''}`
    const q$ = (s) => caja.querySelector(s)
    caja.querySelectorAll('[data-permiso]').forEach((b) => { b.onclick = () => llamar('vigiaPermiso', { cual: b.dataset.permiso }) })
    if (q$('#poner-clave')) q$('#poner-clave').onclick = () => hojaClave(false)
    if (q$('#cambiar-clave')) q$('#cambiar-clave').onclick = () => hojaClave(true)
    q$('#elegir').onclick = seguro(async () => {
      elegir = !elegir
      if (elegir && !apps.length) await cargarApps()
      pintar()
      if (elegir && q$('#buscar')) q$('#buscar').focus()
    })
    if (q$('#buscar')) q$('#buscar').oninput = (ev) => {
      buscar = ev.target.value; const pos = ev.target.selectionStart; pintar()
      const b = q$('#buscar'); b.focus(); try { b.setSelectionRange(pos, pos) } catch (x) { /* nada */ }
    }
    caja.querySelectorAll('[data-sumar]').forEach((b) => {
      b.onclick = () => {
        const a = apps.find((x) => x.paquete === b.dataset.sumar)
        confirmar(`¿Bloquear ${a.nombre}?`, `No se va a poder abrir. Para quitarla vas a necesitar tu contraseña y 2 h sin intentar abrirla.`, 'Bloquear', async () => {
          const r = await llamar('bloqueoAgregar', { paquete: a.paquete, nombre: a.nombre })
          if (!r || !r.ok) throw new Error(ERRORES[(r && r.error) || 'error'] || ERRORES.error)
          elegir = false; buscar = ''
          avisar(`${a.nombre} bloqueada.`, { tipo: 'ok' })
          await refrescar()
        })
      }
    })
    caja.querySelectorAll('[data-quitar]').forEach((b) => { b.onclick = () => hojaQuitar(e.apps.find((x) => x.paquete === b.dataset.quitar)) })
  }

  function permiso(cual, texto, listo) {
    return `<div class="fila entre chico"><span class="texto-2">${texto}: <b>${listo ? 'listo ✓' : 'falta'}</b></span>
      ${listo ? '' : `<button type="button" class="boton chico primario" data-permiso="${cual}">Dar permiso</button>`}</div>`
  }

  function hojaQuitar(a) {
    const h = hoja(`Desbloquear ${a.nombre}`, `
      <p class="chico texto-2">Para desbloquear <b>${esc(a.nombre)}</b> escribí tu contraseña.</p>
      <input class="vigia-buscar" id="q-clave" type="password" autocomplete="off" style="width: 100%">
      <p class="ayuda">✓ ${esc(a.nombre)} no se intentó abrir en las últimas 2 h.</p>
      <p class="error" hidden></p>
      <div class="rejilla-2"><button type="button" class="boton suave" data-no>Cancelar</button><button type="button" class="boton peligro" data-si>Desbloquear</button></div>`)
    const error = h.el.querySelector('.error')
    h.el.querySelector('#q-clave').focus()
    h.el.querySelector('[data-no]').onclick = h.cerrar
    h.el.querySelector('[data-si]').onclick = async (ev) => {
      ev.target.disabled = true
      const r = await llamar('bloqueoQuitar', { paquete: a.paquete, clave: h.el.querySelector('#q-clave').value })
      ev.target.disabled = false
      if (r && r.ok) { h.cerrar(); avisar(`${a.nombre} desbloqueada.`, { tipo: 'ok' }); await refrescar(); return }
      const err = (r && r.error) || 'error'
      error.textContent = err === 'espera' && r.falta ? `${ERRORES.espera} Faltan ${B.duracion(r.falta)}.` : ERRORES[err] || ERRORES.error
      error.hidden = false
      if (err === 'espera') refrescar()
    }
  }

  function hojaClave(cambiar) {
    const h = hoja(cambiar ? 'Cambiar contraseña' : 'Poner contraseña', `
      ${cambiar ? '<div class="campo"><label for="c-actual">Contraseña actual</label><input id="c-actual" type="password" autocomplete="off"></div>' : ''}
      <div class="campo"><label for="c-nueva">${cambiar ? 'Nueva' : 'Contraseña'}</label><input id="c-nueva" type="password" autocomplete="off"></div>
      <div class="campo"><label for="c-otra">Repetila</label><input id="c-otra" type="password" autocomplete="off"></div>
      <p class="ayuda">Del largo que quieras. Guardala en otro lado: si te la olvidás, no se puede recuperar.</p>
      <p class="error" hidden></p>
      <button type="button" class="boton primario ancho" data-guardar>Guardar</button>`)
    const v = (id) => (h.el.querySelector(id) ? h.el.querySelector(id).value : '')
    const error = h.el.querySelector('.error')
    h.el.querySelector(cambiar ? '#c-actual' : '#c-nueva').focus()
    h.el.querySelector('[data-guardar]').onclick = async (ev) => {
      const mal = (t) => { error.textContent = t; error.hidden = false }
      if (!v('#c-nueva')) return mal(ERRORES.vacia)
      if (v('#c-nueva') !== v('#c-otra')) return mal('Las dos no son iguales.')
      ev.target.disabled = true
      const r = await llamar('bloqueoClave', { actual: v('#c-actual'), nueva: v('#c-nueva') })
      ev.target.disabled = false
      if (!r || !r.ok) return mal(ERRORES[(r && r.error) || 'error'] || ERRORES.error)
      h.cerrar()
      avisar(cambiar ? 'Contraseña cambiada.' : 'Contraseña puesta. Ya podés bloquear apps.', { tipo: 'ok' })
      await refrescar()
    }
  }

  // Al volver de los ajustes de Android se revisan los permisos; la cuenta regresiva se mueve sola.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') seguro(refrescar)() })
  setInterval(() => { if (e && !elegir && !document.querySelector('.hoja')) pintar() }, 30000)

  seguro(async () => {
    await refrescar()
    if (e && e.apps.length) { await cargarApps(); pintar() }
  })()
})()
