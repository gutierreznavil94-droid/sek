// Más → Alarmas: los 8 avisos (Juego, Noche, Día) y los propios. Cada uno: Notificación · Alarma · Nada.
// Pide a: /api/avisos (GET, PUT /:tipo), /api/avisos/propios (POST, PUT, DELETE). Al cambiar algo, reprograma (programar.js).
(function () {
  'use strict'
  const { api, seguro, nativo } = SEK
  const { esc, avisar, hoja, confirmar } = SEK.v88
  SEK.v88.montar({ activo: 'mas', companero: 'esquina' })
  const caja = document.getElementById('caja')
  const MODOS = [['notificacion', 'Notif.'], ['alarma', 'Alarma'], ['nada', 'Nada']]
  const DIAS = [[1, 'L'], [2, 'M'], [3, 'X'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']]
  let r = null

  const reprogramar = () => SEK.avisos.programar(true).catch(() => {})

  function sel(clave, modo) {
    return `<div class="al-sel" role="group" aria-label="Cómo avisa">${MODOS.map(([m, t]) =>
      `<button type="button" data-${clave} data-modo="${m}" class="${m === modo ? 'activo' : ''}" aria-pressed="${m === modo}">${t}</button>`).join('')}</div>`
  }

  function detalle(x) {
    if (x.conPorcentaje) return `al ${x.porcentaje} % del tiempo de hoy`
    if (x.horaEditable) return x.hora ? `${x.hora}${x.cambiada ? ' · cambiada' : ''}` : 'sin hora (no hay hoy)'
    return x.cuando || ''
  }

  function nombreDias(d) {
    if (d.length === 7) return 'todos los días'
    return DIAS.filter(([n]) => d.includes(n)).map(([, l]) => l).join(' ')
  }

  function pintar() {
    const grupos = ['Juego', 'Noche', 'Día']
    caja.innerHTML = grupos.map((g) => `<div class="al-grupo">${g}</div><div class="al-lista">${r.avisos.filter((x) => x.grupo === g).map((x) =>
      `<div class="al-fila"><button type="button" class="al-que" data-abrir="${x.tipo}"><b>${esc(x.nombre)}</b><small>${esc(detalle(x))}</small></button>${sel(`tipo="${x.tipo}"`, x.modo)}</div>`).join('')}</div>`).join('')
      + (r.propios.length ? `<div class="al-grupo">Tuyas</div><div class="al-lista">${r.propios.map((p) =>
        `<div class="al-fila"><button type="button" class="al-que" data-propio="${esc(p.id)}"><b>${esc(p.nombre)}</b><small>${esc(p.hora)} · ${esc(nombreDias(p.dias))}</small></button>${sel(`pmodo="${esc(p.id)}"`, p.modo)}</div>`).join('')}</div>` : '')
      + `<div class="al-botones"><button type="button" class="al-agregar" id="agregar">+ Agregar alarma propia</button>
         <button type="button" class="boton suave" id="probar">Probar alarma (suena en 5 s)</button></div>`
    caja.querySelectorAll('[data-tipo]').forEach((b) => { b.onclick = seguro(() => guardar(b.dataset.tipo, { modo: b.dataset.modo })) })
    caja.querySelectorAll('[data-pmodo]').forEach((b) => { b.onclick = seguro(async () => { const p = r.propios.find((x) => x.id === b.dataset.pmodo); await guardarPropio({ ...p, modo: b.dataset.modo }) }) })
    caja.querySelectorAll('[data-abrir]').forEach((b) => { b.onclick = () => editar(r.avisos.find((x) => x.tipo === b.dataset.abrir)) })
    caja.querySelectorAll('[data-propio]').forEach((b) => { b.onclick = () => propio(r.propios.find((x) => x.id === b.dataset.propio)) })
    document.getElementById('agregar').onclick = () => propio(null)
    document.getElementById('probar').onclick = seguro(async () => {
      const ok = await nativo('probarAlarma', { segundos: 5 })
      avisar(ok === null ? 'La alarma suena solo en la app de Android.' : 'Bloqueá el celu: en 5 s suena.', { tipo: ok === null ? 'bajo' : 'ok' })
    })
  }

  async function guardar(tipo, cambio) {
    r = await api(`/api/avisos/${tipo}`, cambio, 'PUT')
    pintar()
    await reprogramar()
  }
  async function guardarPropio(p) {
    const cuerpo = { nombre: p.nombre, hora: p.hora, dias: p.dias, modo: p.modo, vibrar: p.vibrar !== false }
    r = p.id ? await api(`/api/avisos/propios/${encodeURIComponent(p.id)}`, cuerpo, 'PUT') : await api('/api/avisos/propios', cuerpo, 'POST')
    pintar()
    await reprogramar()
  }

  // Tocar el nombre: hora (si se puede), % (Juego) y vibrar.
  function editar(x) {
    const h = hoja(x.nombre, `
      ${x.horaEditable ? `<div class="campo"><label for="ed-hora">Hora</label><input id="ed-hora" type="time" value="${esc(x.hora || '')}"></div>
        ${x.horaEntrada ? `<p class="texto-3 chico">La de la app: ${esc(x.horaEntrada)}${x.cambiada ? ' · <button type="button" class="boton chico suave" data-volver>Volver a esa</button>' : ' (si la cambiás en Sueño o Mi horario, acá se actualiza sola)'}</p>` : ''}` : ''}
      ${x.conPorcentaje ? `<div class="campo"><label for="ed-pct">Avisar al (%)</label><input id="ed-pct" type="number" inputmode="numeric" min="10" max="99" value="${x.porcentaje}"></div>` : ''}
      ${!x.horaEditable && !x.conPorcentaje ? `<p class="texto-2 chico">Suena ${esc(x.cuando || '')}.</p>` : ''}
      <label class="fila entre"><span>Vibrar</span><input type="checkbox" id="ed-vibrar" ${x.vibrar ? 'checked' : ''}></label>
      <p class="error" hidden></p>
      <button class="boton primario ancho" data-guardar>Guardar</button>`)
    const error = h.el.querySelector('.error')
    const volver = h.el.querySelector('[data-volver]')
    if (volver) volver.onclick = seguro(async () => { await guardar(x.tipo, { hora: null }); h.cerrar() })
    h.el.querySelector('[data-guardar]').onclick = async () => {
      try {
        const cambio = { vibrar: h.el.querySelector('#ed-vibrar').checked }
        const hora = h.el.querySelector('#ed-hora')
        if (hora && hora.value && hora.value !== x.hora) cambio.hora = hora.value
        const pct = h.el.querySelector('#ed-pct')
        if (pct) cambio.porcentaje = Number(pct.value)
        await guardar(x.tipo, cambio)
        avisar('Guardado', { tipo: 'ok' })
        h.cerrar()
      } catch (e) { error.textContent = e.message; error.hidden = false }
    }
  }

  // Alarma propia: nombre, hora, días y cómo avisa.
  function propio(p) {
    const dias = p ? [...p.dias] : [0, 1, 2, 3, 4, 5, 6]
    let modo = p ? p.modo : 'alarma'
    const h = hoja(p ? 'Tu alarma' : 'Nueva alarma', `
      <div class="campo"><label for="pr-nombre">Nombre</label><input id="pr-nombre" maxlength="60" value="${esc(p ? p.nombre : '')}" placeholder="Ej: Tomar agua"></div>
      <div class="campo"><label for="pr-hora">Hora</label><input id="pr-hora" type="time" value="${esc(p ? p.hora : '08:00')}"></div>
      <div class="dias-semana" id="pr-dias">${DIAS.map(([n, l]) => `<button type="button" data-dia="${n}" class="${dias.includes(n) ? 'activo' : ''}">${l}</button>`).join('')}</div>
      <div id="pr-modo">${sel('m', modo)}</div>
      <label class="fila entre"><span>Vibrar</span><input type="checkbox" id="pr-vibrar" ${!p || p.vibrar !== false ? 'checked' : ''}></label>
      <p class="error" hidden></p>
      <button class="boton primario ancho" data-guardar>Guardar</button>
      ${p ? '<button class="boton peligro ancho" data-borrar>Borrar</button>' : ''}`)
    const error = h.el.querySelector('.error')
    h.el.querySelectorAll('[data-dia]').forEach((b) => { b.onclick = () => {
      const n = Number(b.dataset.dia); const i = dias.indexOf(n)
      if (i < 0) dias.push(n); else dias.splice(i, 1)
      b.classList.toggle('activo', i < 0)
    } })
    const modos = () => h.el.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { modo = b.dataset.modo; h.el.querySelector('#pr-modo').innerHTML = sel('m', modo); modos() } })
    modos()
    h.el.querySelector('[data-guardar]').onclick = async () => {
      try {
        await guardarPropio({ id: p && p.id, nombre: h.el.querySelector('#pr-nombre').value, hora: h.el.querySelector('#pr-hora').value, dias, modo, vibrar: h.el.querySelector('#pr-vibrar').checked })
        avisar('Guardado', { tipo: 'ok' })
        h.cerrar()
      } catch (e) { error.textContent = e.message; error.hidden = false }
    }
    const borrar = h.el.querySelector('[data-borrar]')
    if (borrar) borrar.onclick = () => { h.cerrar(); confirmar('¿Borrar esta alarma?', p.nombre, 'Borrar', async () => { r = await api(`/api/avisos/propios/${encodeURIComponent(p.id)}`, undefined, 'DELETE'); pintar(); await reprogramar() }) }
  }

  // Permisos de Android: alarmas exactas, pantalla completa y notificaciones.
  async function permisos() {
    const e = await nativo('estadoAlarmas')
    const div = document.getElementById('permisos')
    if (!e) { div.innerHTML = '<p class="aviso-chico">Las alarmas suenan solo en la app de Android. Acá ves cómo quedan.</p>'; return }
    const falta = !e.exactas ? ['exactas', 'Para que suene a la hora justa falta un permiso de Android.']
      : e.pantallaCompleta === false ? ['pantalla', 'Para que la alarma se vea con el celu bloqueado falta un permiso.']
      : e.notificaciones === false ? ['notificaciones', 'Las notificaciones de SEK están apagadas.'] : null
    div.innerHTML = falta ? `<div class="al-permiso"><span>${falta[1]}</span><button type="button" class="boton chico primario" id="dar">Dar permiso</button></div>` : ''
    if (falta) document.getElementById('dar').onclick = () => nativo('abrirAjusteAlarmas', { cual: falta[0] })
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) permisos() })

  seguro(async () => {
    r = await api('/api/avisos')
    pintar()
    await permisos()
  })()
})()
