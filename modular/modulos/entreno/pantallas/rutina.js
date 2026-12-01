// Editar una rutina: nombre, días, duración y si está activa; los bloques en orden, cada uno se abre para
// editarlo con − y + (y un ⓘ por campo); «+ Sumar» pregunta el tipo: series y reps, aguantar tiempo,
// temporizador, rondas o casilla. Estilo shinobi propio en estilo.css (trazo de pincel y vidrio oscuro).
// Se guarda solo (PUT /api/entreno/rutinas/:id) y, si algo no se acepta, queda un borrador en este celu.
// También: «¿Es el mismo ejercicio?», sumar un ejercicio a otras rutinas y ver su progreso.
(function () {
  'use strict'
  const { api, $, seguro } = SEK
  const { esc, avisar, hoja, confirmar } = SEK.v88
  SEK.v88.montar({ activo: 'mas', companero: 'esquina' })
  const id = new URLSearchParams(location.search).get('id')
  const idUrl = encodeURIComponent(id || '')
  const BORRADOR = 'sek-borrador-rutina-' + id
  const DIAS = [[1, 'L'], [2, 'M'], [3, 'X'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']]
  const kg = (p) => (!p ? 'peso corporal' : `${String(p).replace('.', ',')} kg`)
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  let rutina = null
  let detalle = { otras: [], enlaces: {}, preguntas: [] }
  let abierto = null
  let timer = null
  let enCurso = false

  function descripcion(b) {
    if (b.tipo === 'ejercicio') return `${b.series} × ${b.reps}${b.repsExtra ? ` + ${b.repsExtra}${b.admiteAyuda ? ' ayuda' : ''}` : ''} · ${kg(b.peso)} · ${mmss(b.descanso || 0)}`
    if (b.tipo === 'rondas') return b.rondas.map((x) => mmss(x.segundos || 0)).join(' + ')
    if (b.tipo === 'casilla') return 'para tildar'
    return `${b.tipo === 'temporizador' && b.modo === 'cronometro' ? 'objetivo ' : ''}${mmss(b.segundos || 0)}${b.peso ? ` · ${kg(b.peso)}` : ''}`
  }

  // ---------- Guardado automático ----------
  function estado(texto, clase) { const e = $('#guardado'); if (!e) return; e.textContent = texto; e.className = `guardado-auto ${clase}` }
  function programar(ya) {
    clearTimeout(timer)
    try { localStorage.setItem(BORRADOR, JSON.stringify(rutina)) } catch (e) { /* sin lugar: igual se guarda */ }
    estado('Guardando…', 'guardando')
    timer = setTimeout(guardar, ya ? 0 : 1000)
  }
  async function guardar() {
    clearTimeout(timer)
    try {
      detalle = await api('/api/entreno/rutinas/' + idUrl, rutina, 'PUT')
      // En el lugar: conectar() y los editores abiertos guardan referencias a estos objetos.
      rutina.bloques.forEach((b) => { const x = detalle.rutina.bloques.find((y) => y.id === b.id); if (x) Object.assign(b, x) })
      try { localStorage.removeItem(BORRADOR) } catch (e) { /* nada */ }
      estado('✓ Se guarda solo', 'listo')
      pintarEnlaces()
    } catch (e) {
      estado(`Sin guardar: ${e.message}. Lo que escribiste queda en el teléfono hasta que lo corrijas.`, 'error')
    }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timer) guardar() })

  // ---------- Pantalla ----------
  // Tipos como los ve la persona (en la base siguen siendo ejercicio, calentamiento, temporizador, rondas y casilla).
  const TIPOS = {
    reps: { kj: '力', em: '🏋️', t: 'Series y reps', d: 'Press, sentadillas, dominadas. Con peso y récords.' },
    aguantar: { kj: '耐', em: '⏱️', t: 'Aguantar tiempo', d: 'Colgarse en barra, plancha. Cronómetro para arriba con objetivo.' },
    tempo: { kj: '時', em: '⏳', t: 'Temporizador', d: 'Calentamiento, saltar soga. Cuenta regresiva.' },
    rondas: { kj: '連', em: '🥊', t: 'Rondas', d: 'Kick boxing. Varias rondas con descanso entre medio.' },
    casilla: { kj: '済', em: '✅', t: 'Casilla', d: 'Estirar. Algo para tildar, sin tiempo.' },
  }
  // Cómo se ven los íconos: 'ambos' (kanji a pincel + emoji chico), 'kanji' o 'emoji'.
  const MODO_ICONO = 'ambos'
  document.body.dataset.ico = MODO_ICONO
  const claseDe = (b) => (b.tipo === 'ejercicio' ? 'reps' : b.tipo === 'rondas' ? 'rondas' : b.tipo === 'casilla' ? 'casilla' : b.tipo === 'temporizador' && b.modo === 'cronometro' ? 'aguantar' : 'tempo')
  const icono = (k) => `<i class="ed-ico" aria-hidden="true"><span class="kj">${TIPOS[k].kj}</span><span class="em">${TIPOS[k].em}</span></i>`

  // Campos con − y +. t = tiempo (se ve 1:30), kg = peso (0 = tu cuerpo).
  const CAMPOS = {
    series: { paso: 1, min: 1, max: 20 },
    reps: { paso: 1, min: 1, max: 300 },
    repsTope: { paso: 1, min: 1, max: 300 },
    repsExtra: { paso: 1, min: 0, max: 100 },
    peso: { paso: 2.5, min: 0, max: 500, kg: true },
    descanso: { paso: 15, min: 0, max: 900, t: true },
    sombra: { paso: 5, min: 0, max: 900, t: true },
    segundos: { paso: 5, min: 1, max: 3600, t: true },
    descansoDespues: { paso: 15, min: 0, max: 900, t: true },
    descansoEntre: { paso: 15, min: 0, max: 900, t: true },
  }
  const AYUDA = {
    series: 'Cuántas veces hacés el ejercicio en este entreno.',
    reps: 'Las que hiciste la última vez en la serie 1 con este peso. Si las superás, es récord (+5 XP) y quedan las nuevas.',
    peso: 'Kilos que usás. En 0 es solo tu cuerpo.',
    descanso: 'Tiempo entre una serie y la siguiente.',
    sombra: 'Al terminar una serie suena 3·2·1, hacés sombra (boxeo al aire) y el resto del descanso quedás quieto. Sale del mismo descanso, no lo alarga. En la última serie no hay sombra.',
    repsTope: 'Cuando llegás a estas reps, toca subir el peso (+10 XP) y las reps arrancan de nuevo.',
    grupo: 'Para ordenar: pecho, espalda, pierna… No cambia el entreno.',
    repsExtra: 'Reps que sumás arriba de las de siempre en cada serie.',
    conAyuda: 'Las reps con ayuda se anotan aparte («8 +3 ayuda»): no cuentan para récord ni para subir peso, sí para el volumen.',
    nota: 'Un recordatorio que ves durante el entreno, por ejemplo «agarre ancho».',
    objetivo: 'Cuánto querés aguantar. El cronómetro cuenta para arriba; si lo pasás, el objetivo sube 1 s solo y es récord.',
    pesoColgado: 'Peso colgado del cinturón. En 0 es solo tu cuerpo.',
    descansoDespues: 'Descanso quieto al soltar, antes de lo que sigue. Sin sombra.',
    tiempo: 'Cuánto dura. Arranca con 3·2·1 y cuenta para abajo.',
    descansoEntre: 'Descanso entre una ronda y la otra.',
  }
  const GRUPOS = ['Pecho', 'Espalda', 'Pierna', 'Hombro', 'Brazos', 'Abdomen']
  const ayudas = new Set()
  const masAbierto = new Set()
  const sombraAntes = {}
  const valor = (b, k) => (k === 'descansoDespues' || k === 'descansoEntre' ? b[k] ?? 60 : b[k] ?? 0)
  const ver = (k, v) => (CAMPOS[k].t ? mmss(v) : CAMPOS[k].kg ? (v ? String(v).replace('.', ',') : 'Tu cuerpo') : String(v))
  function leer(k, txt) {
    const s = String(txt).trim().toLowerCase().replace(',', '.')
    if (CAMPOS[k].kg && (!s || s.startsWith('tu'))) return 0
    if (CAMPOS[k].t && s.includes(':')) { const [m, x] = s.split(':'); return Number(m) * 60 + Number(x || 0) }
    return Number(s)
  }
  /** Pone un valor respetando los límites y lo que valida la rutina (tope ≥ reps, sombra < descanso). */
  function fijar(b, k, v) {
    const c = CAMPOS[k]
    if (!Number.isFinite(v)) return
    v = Math.min(c.max, Math.max(c.min, Math.round(v * 100) / 100))
    if (k === 'sombra') v = Math.max(0, Math.min(v, (b.descanso || 0) - 5))
    b[k] = v
    if (k === 'descanso' && b.sombra > 0 && b.sombra > v - 5) b.sombra = Math.max(0, v - 5)
    if (k === 'reps' && !(b.repsTope >= v)) b.repsTope = v
    if (k === 'repsTope' && v < b.reps) b.repsTope = b.reps
    if ((k === 'repsExtra' || (k === 'peso' && b.tipo !== 'ejercicio')) && !(v > 0)) b[k] = undefined
  }
  const info = (k) => `<button type="button" class="ed-info" data-info="${k}" aria-expanded="${ayudas.has(k)}" aria-label="Qué es">i</button>`
  const filaAyuda = (ks) => ks.filter((k) => ayudas.has(k)).map((k) => `<p class="ed-ayuda">${AYUDA[k]}</p>`).join('')
  const paso = (b, k) => `<div class="ed-paso"><button type="button" data-paso="${k}" data-d="-1" aria-label="Menos">−</button>
    <span class="ed-valor"><input data-v="${k}" inputmode="decimal" value="${ver(k, valor(b, k))}" aria-label="${k}">${CAMPOS[k].kg && valor(b, k) ? '<small>kg</small>' : ''}</span>
    <button type="button" data-paso="${k}" data-d="1" aria-label="Más">+</button></div>`
  const contador = (b, k, etq, ay = k) => `<div class="ed-cont"><span class="ed-etq">${etq} ${info(ay)}</span>${paso(b, k)}</div>`
  const texto = (b, k, etq, ay, ph = '') => `<div class="campo"><label>${etq}${ay ? ' ' + info(ay) : ''}</label>${ay ? filaAyuda([ay]) : ''}<input value="${esc(b[k] || '')}" data-txt="${k}" placeholder="${ph}"></div>`
  const masOpciones = (b, resumen, cuerpo) => `<button type="button" class="ed-mas" data-mas-op aria-expanded="${masAbierto.has(b.id)}">${masAbierto.has(b.id) ? '▾' : '▸'} Más opciones${masAbierto.has(b.id) ? '' : ` <span>· ${resumen}</span>`}</button>
    ${masAbierto.has(b.id) ? `<div class="col" style="gap: 10px;">${cuerpo}</div>` : ''}`

  function bloqueSombra(b) {
    const s = b.sombra || 0
    const prep = s > 0 && b.descanso - s >= 3 ? 3 : 0
    const resto = (b.descanso || 0) - s - prep
    const pc = (x) => `${((x / Math.max(1, b.descanso)) * 100).toFixed(1)}%`
    return `<div class="ed-sombra">
      <label class="ed-chk"><input type="checkbox" data-sombra ${s > 0 ? 'checked' : ''}><span>Hacer sombra en el descanso</span>${info('sombra')}</label>
      ${filaAyuda(['sombra'])}
      ${s > 0 ? `<div class="ed-fila"><span class="texto-2 chico">Cuánto tiempo</span>${paso(b, 'sombra')}</div>
        <div class="ed-reparto" aria-label="Cómo se reparte el descanso">${prep ? `<span class="prep" style="width:${pc(prep)}"></span>` : ''}<span class="somb" style="width:${pc(s)}">Sombra ${mmss(s)}</span>${resto > 0 ? `<span class="desc" style="width:${pc(resto)}">Descansá ${mmss(resto)}</span>` : ''}</div>
        <p class="ed-leyenda">Total ${mmss(b.descanso)}: 3·2·1, ${mmss(s)} de sombra y ${mmss(Math.max(0, resto))} quieto. En la última serie no hay sombra.</p>`
        : `<p class="ed-leyenda">Sin sombra: ${b.descanso ? `los ${mmss(b.descanso)} son de descanso quieto` : 'no hay descanso'}.</p>`}
    </div>`
  }

  function editor(b) {
    const enlazadas = detalle.enlaces[b.id] || []
    const tipo = claseDe(b)
    let h = `<div class="col ed-cuerpo" style="gap: 10px; margin-top: 6px;">
      <div class="campo"><label>Nombre</label><input value="${esc(b.nombre)}" data-txt="nombre"></div>
      ${enlazadas.length ? `<p class="enlace-aviso">🔗 Es el mismo ejercicio que en ${esc(enlazadas.join(', '))}: lo que cambies o mejores acá se actualiza allá también.</p>` : ''}`
    if (tipo === 'reps') {
      h += `<div class="ed-grilla">${contador(b, 'series', 'Series')}${contador(b, 'reps', 'Reps')}${filaAyuda(['series', 'reps'])}
          ${contador(b, 'peso', 'Peso')}${contador(b, 'descanso', 'Descanso')}${filaAyuda(['peso', 'descanso'])}</div>
        ${bloqueSombra(b)}
        <div class="ed-sube"><span>Subís de peso al llegar a</span>${info('repsTope')}${paso(b, 'repsTope')}</div>${filaAyuda(['repsTope'])}
        ${masOpciones(b, 'grupo y nota', `<div class="ed-opc">
          <div class="ed-orow"><span class="ed-etq">Grupo</span><div class="ed-chips">${GRUPOS.map((g) => `<button type="button" class="ed-chip" data-grupo="${g}" aria-pressed="${b.grupo === g}">${g}</button>`).join('')}</div></div>
          <div class="ed-orow"><span class="ed-etq">${b.admiteAyuda ? 'Con ayuda (+)' : 'Reps de más'} ${info('repsExtra')}</span>${paso(b, 'repsExtra')}</div>${filaAyuda(['repsExtra'])}
          <div class="ed-orow"><span class="ed-etq">Con ayuda ${info('conAyuda')}</span><label class="ed-sw"><input type="checkbox" data-chk="admiteAyuda" ${b.admiteAyuda ? 'checked' : ''} aria-label="Admite reps con ayuda"><i></i></label></div>${filaAyuda(['conAyuda'])}
          <input class="ed-nota" value="${esc(b.nota || '')}" data-txt="nota" placeholder="Nota (opcional): agarre ancho…" aria-label="Nota">
        </div>`)}`
    }
    if (tipo === 'aguantar') {
      h += `<div class="ed-grilla uno">${contador(b, 'segundos', 'Objetivo', 'objetivo')}${filaAyuda(['objetivo'])}
          ${contador(b, 'peso', 'Peso', 'pesoColgado')}${filaAyuda(['pesoColgado'])}
          ${contador(b, 'descansoDespues', 'Descanso')}${filaAyuda(['descansoDespues'])}</div>
        ${masOpciones(b, 'nota', `${texto(b, 'nota', 'Nota', 'nota', 'Ej.: agarre ancho')}
          <button type="button" class="boton suave" data-modo>Pasarlo a temporizador (cuenta regresiva)</button>`)}`
    }
    if (tipo === 'tempo') {
      h += `<div class="ed-grilla uno">${contador(b, 'segundos', 'Tiempo', 'tiempo')}${filaAyuda(['tiempo'])}${contador(b, 'peso', 'Peso')}${filaAyuda(['peso'])}</div>
        ${masOpciones(b, 'nota', `${texto(b, 'nota', 'Nota', 'nota', 'Ej.: suave, sin saltar')}
          ${b.tipo === 'temporizador' ? '<button type="button" class="boton suave" data-modo>Pasarlo a aguantar tiempo (cronómetro para arriba)</button>' : ''}`)}`
    }
    if (tipo === 'rondas') {
      const total = b.rondas.reduce((t, x) => t + (Number(x.segundos) || 0), 0) + valor(b, 'descansoEntre') * (b.rondas.length - 1)
      h += b.rondas.map((x, i) => `<div class="ed-ronda"><span class="texto-3 chico">${i + 1}</span><input value="${esc(x.texto)}" data-ronda="${i}" data-r="texto" aria-label="Nombre de la ronda ${i + 1}">
          <div class="ed-paso chico"><button type="button" data-ronda-paso="${i}" data-d="-1" aria-label="Menos">−</button><span class="ed-valor"><input data-ronda="${i}" data-r="segundos" inputmode="decimal" value="${mmss(x.segundos || 0)}" aria-label="Tiempo de la ronda ${i + 1}"></span><button type="button" data-ronda-paso="${i}" data-d="1" aria-label="Más">+</button></div></div>`).join('')
      h += `<div class="botonera"><button type="button" class="boton chico" data-mas-ronda>+ Ronda</button><button type="button" class="boton chico" data-menos-ronda ${b.rondas.length <= 1 ? 'disabled' : ''}>− Ronda</button></div>
        <div class="ed-grilla uno">${contador(b, 'descansoEntre', 'Descanso')}${filaAyuda(['descansoEntre'])}</div>
        <p class="ed-leyenda">Total: ${mmss(total)} (${b.rondas.length} ${b.rondas.length === 1 ? 'ronda' : 'rondas'}${b.rondas.length > 1 ? ` + ${b.rondas.length - 1} ${b.rondas.length === 2 ? 'descanso' : 'descansos'}` : ''}).</p>`
    }
    if (tipo === 'casilla') h += '<p class="ed-leyenda">En el entreno aparece para tildar cuando lo hacés. Sin números.</p>'
    const sumar = (b.tipo === 'ejercicio' || b.tipo === 'temporizador') && detalle.otras.some((o) => !(detalle.enlaces[b.id] || []).includes(o.nombre))
    h += `<div class="ed-acciones">${b.tipo === 'ejercicio' ? '<button type="button" class="boton chico" data-grafico>📈 Progreso</button>' : ''}${sumar ? '<button type="button" class="boton chico" data-sumar>🔗 Enlazar</button>' : ''}
      <button type="button" class="boton chico peligro" data-quitar>${enlazadas.length ? 'Quitar de acá' : 'Quitar'}</button></div></div>`
    return h
  }

  function pintar() {
    const r = rutina
    $('#caja').innerHTML = `<section class="tarjeta">
        <div class="campo"><label for="r-nombre">Nombre</label><input id="r-nombre" value="${esc(r.nombre)}"></div>
        <div class="campo"><label>Días</label><div class="dias-semana">${DIAS.map(([d, t]) => `<button type="button" class="${r.dias.includes(d) ? 'activo' : ''}" data-dia="${d}" aria-pressed="${r.dias.includes(d)}">${t}</button>`).join('')}</div></div>
        <div class="rejilla-2">
          <div class="campo"><label for="r-min">Duración (min)</label><input id="r-min" type="number" inputmode="numeric" value="${r.minutos}"></div>
          <div class="campo"><label>Activa</label><button type="button" class="boton ${r.activa ? 'ok' : ''}" id="r-activa">${r.activa ? 'Sí' : 'Pausada'}</button></div>
        </div>
      </section>
      <div id="preguntas" class="col" style="gap: 8px;"></div>
      <span class="seccion-titulo">Bloques en orden</span>
      <div class="col" style="gap: 8px;" id="bloques">${r.bloques.map((b, i) => `<div class="tarjeta compacta bloque-ed ${esc(b.tipo)}" data-id="${esc(b.id)}">
          <div class="fila"><button type="button" class="crece bloque-ed-cab" data-abrir><span class="texto-3 mono chico">${i + 1}</span> ${icono(claseDe(b))}<b>${esc(b.nombre)}</b><span class="texto-3 chico"> · ${esc(descripcion(b))}</span><span class="enlace-chip" data-chip hidden></span></button>
            <button type="button" class="boton chico suave" aria-label="Subir" data-mover="-1" ${i === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="boton chico suave" aria-label="Bajar" data-mover="1" ${i === r.bloques.length - 1 ? 'disabled' : ''}>↓</button></div>
          ${abierto === b.id ? editor(b) : ''}</div>`).join('') || '<p class="vacio">Sumá ejercicios y demás con los botones de abajo.</p>'}</div>
      <button type="button" class="boton ancho" id="sumar-bloque">+ Sumar</button>
      <p class="ayuda">Los cambios valen desde el próximo entreno.${enCurso ? ' Tenés esta rutina en curso: si la cambiás ahora, el entreno de hoy ya toma los cambios.' : ''}</p>
      <p class="guardado-auto listo" role="status" id="guardado">✓ Se guarda solo</p>
      <button type="button" class="boton suave ancho" id="borrar">Borrar rutina</button>`
    conectar()
    pintarEnlaces()
  }

  function pintarEnlaces() {
    document.querySelectorAll('.bloque-ed').forEach((el) => {
      const n = (detalle.enlaces[el.dataset.id] || []).length
      const chip = el.querySelector('[data-chip]')
      chip.hidden = !n
      chip.textContent = n ? `🔗 En ${n + 1} rutinas` : ''
    })
    const caja = $('#preguntas')
    if (!caja) return
    caja.innerHTML = detalle.preguntas.map((p, i) => `<section class="tarjeta compacta col" style="gap: 8px;"><p style="margin: 0;">«${esc(p.nombre)}» ya está en <b>${esc(p.otraRutina)}</b>. ¿Es el mismo ejercicio?</p>
      <p class="texto-2 chico" style="margin: 0;">Si es el mismo, se enlazan: desde ahora se actualizan juntos, con un solo historial.</p>
      <button type="button" class="boton primario" data-si="${i}">Sí, el mismo: se actualiza en las dos</button><button type="button" class="boton" data-no="${i}">No, es otro</button></section>`).join('')
    const responder = (p, si) => seguro(async () => {
      await guardar()
      detalle = await api(`/api/entreno/rutinas/${idUrl}/es-el-mismo`, { bloqueId: p.bloqueId, otroBloqueId: p.otroBloqueId, esElMismo: si })
      rutina = detalle.rutina
      if (si) avisar(`Enlazado con ${p.otraRutina}: se actualizan juntos.`, { tipo: 'ok' })
      pintar()
    })
    caja.querySelectorAll('[data-si]').forEach((b) => { b.onclick = responder(detalle.preguntas[Number(b.dataset.si)], true) })
    caja.querySelectorAll('[data-no]').forEach((b) => { b.onclick = responder(detalle.preguntas[Number(b.dataset.no)], false) })
  }

  function nuevoBloque(clase) {
    const tipo = clase === 'reps' ? 'ejercicio' : clase === 'aguantar' || clase === 'tempo' ? 'temporizador' : clase
    const nid = (tipo === 'ejercicio' ? 'ej-' : 'bl-') + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)
    if (clase === 'aguantar') return { id: nid, tipo, nombre: 'Aguantar', segundos: 30, modo: 'cronometro', descansoDespues: 60 }
    if (tipo === 'ejercicio') return { id: nid, tipo, nombre: 'Nuevo ejercicio', series: 2, reps: 8, repsTope: 12, peso: 0, descanso: 90, sombra: 30 }
    if (tipo === 'rondas') return { id: nid, tipo, nombre: 'Rondas', rondas: [{ segundos: 60, texto: 'Ronda 1' }, { segundos: 60, texto: 'Ronda 2' }], descansoEntre: 60 }
    if (tipo === 'casilla') return { id: nid, tipo, nombre: 'Nueva casilla' }
    return { id: nid, tipo: 'temporizador', nombre: 'Temporizador', segundos: 60, modo: 'cuenta' }
  }

  function conectar() {
    const r = rutina
    $('#r-nombre').oninput = (e) => { r.nombre = e.target.value; programar() }
    $('#r-min').oninput = (e) => { r.minutos = Number(e.target.value) || 0; programar() }
    $('#r-activa').onclick = (e) => { r.activa = !r.activa; e.target.classList.toggle('ok', r.activa); e.target.textContent = r.activa ? 'Sí' : 'Pausada'; programar(true) }
    document.querySelectorAll('[data-dia]').forEach((b) => {
      b.onclick = () => {
        const d = Number(b.dataset.dia)
        r.dias = r.dias.includes(d) ? r.dias.filter((x) => x !== d) : [...r.dias, d]
        b.classList.toggle('activo', r.dias.includes(d)); b.setAttribute('aria-pressed', String(r.dias.includes(d)))
        programar()
      }
    })
    // «+ Sumar»: primero se elige qué es.
    $('#sumar-bloque').onclick = () => {
      const h = hoja('¿Qué querés sumar?', `<div class="col" style="gap: 8px;">${Object.keys(TIPOS).map((k) => `<button type="button" class="ed-tipo" data-tipo="${k}">${icono(k)}<span><b>${TIPOS[k].t}</b><small>${TIPOS[k].d}</small></span></button>`).join('')}</div>`)
      h.el.querySelectorAll('[data-tipo]').forEach((btn) => {
        btn.onclick = () => {
          const nb = nuevoBloque(btn.dataset.tipo)
          // Los ejercicios van antes del kick boxing; lo demás, al final (antes de estirar).
          const k = nb.tipo === 'ejercicio' ? r.bloques.findIndex((b) => b.tipo === 'rondas') : nb.tipo === 'casilla' ? -1 : r.bloques.findIndex((b) => b.tipo === 'casilla')
          r.bloques.splice(k >= 0 ? k : r.bloques.length, 0, nb)
          abierto = nb.id
          h.cerrar(); pintar(); programar(true)
        }
      })
    }
    $('#borrar').onclick = () => confirmar('¿Borrar esta rutina?', `«${r.nombre}» deja de aparecer en tus rutinas y en el entreno. Los entrenos que ya hiciste con ella quedan guardados en el historial, con sus récords.`, 'Sí, borrar', async () => {
      clearTimeout(timer)
      const x = await api('/api/entreno/rutinas/' + idUrl, undefined, 'DELETE')
      try { localStorage.removeItem(BORRADOR) } catch (e) { /* nada */ }
      avisar(x.resultado === 'eliminada' ? 'Rutina borrada' : 'Rutina borrada. Sus entrenos siguen en el historial.', { tipo: 'ok' })
      setTimeout(() => { location.href = '/entreno' }, 700)
    })
    document.querySelectorAll('.bloque-ed').forEach((el) => {
      const i = r.bloques.findIndex((b) => b.id === el.dataset.id)
      const b = r.bloques[i]
      el.querySelector('[data-abrir]').onclick = () => { abierto = abierto === b.id ? null : b.id; pintar() }
      el.querySelectorAll('[data-mover]').forEach((m) => {
        m.onclick = () => { const j = i + Number(m.dataset.mover); [r.bloques[i], r.bloques[j]] = [r.bloques[j], r.bloques[i]]; pintar(); programar(true) }
      })
      if (abierto !== b.id) return
      el.querySelectorAll('[data-txt]').forEach((x) => { x.oninput = () => { b[x.dataset.txt] = x.value || (x.dataset.txt === 'nombre' ? '' : undefined); programar() } })
      // − y +, o tocar el número y escribirlo (1:30, 12,5…)
      el.querySelectorAll('[data-paso]').forEach((x) => {
        x.onclick = () => { const k = x.dataset.paso; fijar(b, k, valor(b, k) + Number(x.dataset.d) * CAMPOS[k].paso); pintar(); programar() }
      })
      el.querySelectorAll('[data-v]').forEach((x) => {
        x.onfocus = () => x.select()
        x.onchange = () => { fijar(b, x.dataset.v, leer(x.dataset.v, x.value)); pintar(); programar() }
        x.onkeydown = (e) => { if (e.key === 'Enter') x.blur() }
      })
      el.querySelectorAll('[data-info]').forEach((x) => { x.onclick = (e) => { e.preventDefault(); const k = x.dataset.info; if (!ayudas.delete(k)) ayudas.add(k); pintar() } })
      el.querySelectorAll('[data-grupo]').forEach((x) => { x.onclick = () => { b.grupo = b.grupo === x.dataset.grupo ? undefined : x.dataset.grupo; pintar(); programar() } })
      if (el.querySelector('[data-mas-op]')) el.querySelector('[data-mas-op]').onclick = () => { if (!masAbierto.delete(b.id)) masAbierto.add(b.id); pintar() }
      if (el.querySelector('[data-sombra]')) {
        el.querySelector('[data-sombra]').onchange = (e) => {
          if (e.target.checked) {
            if (!(b.descanso >= 15)) b.descanso = 90
            b.sombra = Math.min(sombraAntes[b.id] || 30, b.descanso - 5)
          } else { sombraAntes[b.id] = b.sombra; b.sombra = 0 }
          pintar(); programar()
        }
      }
      el.querySelectorAll('[data-ronda-paso]').forEach((x) => {
        x.onclick = () => { const ro = b.rondas[Number(x.dataset.rondaPaso)]; ro.segundos = Math.max(5, Math.min(3600, (Number(ro.segundos) || 0) + Number(x.dataset.d) * 15)); pintar(); programar() }
      })
      el.querySelectorAll('[data-chk]').forEach((x) => { x.onchange = () => { b[x.dataset.chk] = x.checked || undefined; programar(); pintar() } })
      el.querySelectorAll('[data-r="texto"]').forEach((x) => { x.oninput = () => { b.rondas[Number(x.dataset.ronda)].texto = x.value; programar() } })
      el.querySelectorAll('[data-r="segundos"]').forEach((x) => {
        x.onfocus = () => x.select()
        x.onkeydown = (e) => { if (e.key === 'Enter') x.blur() }
        x.onchange = () => { const v = leer('segundos', x.value); if (Number.isFinite(v) && v > 0) b.rondas[Number(x.dataset.ronda)].segundos = Math.min(3600, Math.round(v)); pintar(); programar() }
      })
      const q = (s) => el.querySelector(s)
      if (q('[data-modo]')) q('[data-modo]').onclick = () => { b.modo = b.modo === 'cronometro' ? 'cuenta' : 'cronometro'; if (b.modo === 'cronometro' && b.descansoDespues == null) b.descansoDespues = 60; pintar(); programar(true) }
      if (q('[data-mas-ronda]')) q('[data-mas-ronda]').onclick = () => { b.rondas.push({ segundos: 60, texto: `Ronda ${b.rondas.length + 1}` }); pintar(); programar(true) }
      if (q('[data-menos-ronda]')) q('[data-menos-ronda]').onclick = () => { b.rondas.pop(); pintar(); programar(true) }
      q('[data-quitar]').onclick = () => { r.bloques.splice(i, 1); abierto = null; pintar(); programar(true) }
      if (q('[data-grafico]')) q('[data-grafico]').onclick = () => progreso(b)
      if (q('[data-sumar]')) q('[data-sumar]').onclick = () => sumarAOtra(b)
      q('[data-txt="nombre"]').onblur = () => { if (timer) guardar() }
    })
  }

  function sumarAOtra(b) {
    let elegidas = []
    const otras = detalle.otras.filter((o) => !(detalle.enlaces[b.id] || []).includes(o.nombre))
    const h = hoja('Sumar a otra rutina', '<div class="col" style="gap: 10px;" data-caja></div>')
    const caja = h.el.querySelector('[data-caja]')
    const pintarH = () => {
      caja.innerHTML = `<p class="texto-2 chico">Elegí a cuáles. Queda el mismo ejercicio en todas: lo que mejores en una (objetivo, peso, reps) se actualiza en las otras, y el historial es uno solo.</p>
        ${otras.map((o) => `<button type="button" class="boton ancho enlace-opcion ${elegidas.includes(o.id) ? 'ok' : ''}" aria-pressed="${elegidas.includes(o.id)}" data-o="${esc(o.id)}">${elegidas.includes(o.id) ? '✓ ' : ''}${esc(o.nombre)}</button>`).join('')}
        <p class="ayuda">Se pone en el mismo lugar que acá (por ejemplo, antes del kick boxing); después lo podés mover.</p>
        <button type="button" class="boton primario" data-ok ${elegidas.length ? '' : 'disabled'}>Sumar</button>`
      caja.querySelectorAll('[data-o]').forEach((x) => { x.onclick = () => { const o = x.dataset.o; elegidas = elegidas.includes(o) ? elegidas.filter((y) => y !== o) : [...elegidas, o]; pintarH() } })
      caja.querySelector('[data-ok]').onclick = seguro(async () => {
        await guardar()
        const res = await api(`/api/entreno/rutinas/${idUrl}/sumar-bloque`, { bloqueId: b.id, destinos: elegidas })
        detalle = res
        h.cerrar()
        avisar(res.sumadas === 1 ? 'Sumado a 1 rutina: quedan enlazados.' : `Sumado a ${res.sumadas} rutinas: quedan enlazados.`, { tipo: 'ok' })
        pintar()
      })
    }
    pintarH()
  }

  /** «Ver progreso»: peso de cada entreno (barras) y repeticiones totales (línea), como GraficoEjercicio. */
  async function progreso(b) {
    const h = hoja(b.nombre, '<p class="vacio">Cargando…</p>')
    const cuerpo = h.el.querySelector('.hoja-cuerpo')
    try {
      const d = await api('/api/entreno/ejercicios/' + encodeURIComponent(b.id))
      const pts = d.puntos.map((p) => ({ ...p, total: p.series.reduce((t, x) => t + x.reps + (x.repsExtra || 0), 0) }))
      let svg = ''
      if (pts.length) {
        const W = 320, H = 140, pi = 30, pd = 30, pa = 14, pb = 22, ancho = W - pi - pd, alto = H - pa - pb
        const maxP = Math.max(1, ...pts.map((p) => p.peso)), maxR = Math.max(1, ...pts.map((p) => p.total)), minR = Math.min(...pts.map((p) => p.total))
        const rango = Math.max(1, maxR - Math.min(minR, maxR - 4)), base = maxR - rango, paso = ancho / pts.length
        const x = (i) => pi + paso * i + paso / 2, y = (r) => pa + alto - ((r - base) / rango) * alto * 0.9
        svg = `<svg class="grafico-ejercicio" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Progreso en ${pts.length} entrenos">
          <line x1="${pi}" x2="${W - pd}" y1="${pa + alto}" y2="${pa + alto}" class="eje"></line>
          ${pts.map((p, i) => { const hh = p.peso ? (p.peso / maxP) * alto * 0.85 : 2; return `<rect x="${x(i) - Math.min(14, paso * 0.32)}" width="${Math.min(28, paso * 0.64)}" y="${pa + alto - hh}" height="${hh}" rx="3" class="barra-peso ${p.record ? 'record' : ''}"></rect>` }).join('')}
          <path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join(' ')}" class="linea-reps" fill="none"></path>
          ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.total)}" r="3.5" class="punto-reps"></circle>${p.record ? `<text x="${x(i)}" y="${y(p.total) - 8}" text-anchor="middle" class="estrella">★</text>` : ''}`).join('')}
          <text x="${pi - 4}" y="${pa + 8}" text-anchor="end" class="etq">${String(maxP).replace('.', ',')}</text><text x="${pi - 4}" y="${pa + 20}" text-anchor="end" class="etq">kg</text>
          <text x="${W - pd + 4}" y="${y(maxR) + 4}" class="etq reps">${maxR}</text><text x="${W - pd + 4}" y="${y(maxR) + 16}" class="etq reps">reps</text>
          ${pts.map((p, i) => (pts.length <= 8 || i % Math.ceil(pts.length / 8) === 0 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" class="etq">${p.fecha.slice(8)}/${p.fecha.slice(5, 7)}</text>` : '')).join('')}
        </svg><p class="ayuda">Barras: peso de cada entreno · línea: repeticiones totales · ★ récord.</p>`
      }
      cuerpo.innerHTML = `<div class="fila entre"><span class="texto-2">Récord <span class="texto-3 chico">(mejor serie)</span></span><b class="mono">${d.record ? `${d.record.reps} reps · ${kg(d.record.peso)}` : '—'}</b></div>
        ${svg || '<p class="ayuda">Todavía no hay entrenos con este ejercicio. Después del primero vas a ver acá cómo suben el peso y las repeticiones.</p>'}`
    } catch (e) { cuerpo.innerHTML = `<p class="ayuda">${esc(e.message)}</p>` }
  }

  seguro(async () => {
    if (!id) { $('#caja').innerHTML = '<p class="vacio">Esta rutina ya no está.</p>'; return }
    try { detalle = await api('/api/entreno/rutinas/' + idUrl) } catch (e) { $('#caja').innerHTML = '<p class="vacio">Esta rutina ya no está.</p>'; return }
    rutina = detalle.rutina
    let borrador = null
    try { borrador = JSON.parse(localStorage.getItem(BORRADOR) || 'null') } catch (e) { /* nada */ }
    const en = await api('/api/entreno/en-curso').catch(() => null)
    enCurso = !!(en && en.vista && en.vista.rutina.id === id)
    pintar()
    if (borrador && borrador.id === rutina.id) { rutina = borrador; pintar(); programar(true) }
  })()
})()
