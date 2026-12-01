/*
 * Shinobi que camina por la barra de bloques del entreno (igual que ShinobiBarra de la v0.88.27, src/ui/Shinobi.tsx).
 * Usa la hoja de sprites del tema (tema.json → medios.sprite). Con cada bloque nuevo camina hasta su rayita,
 * frena y queda quieto respirando; al terminar todo llega al final de la barra.
 * Va en temas porque el dibujo es del tema. La pantalla solo le pasa dónde está la barra y qué bloque toca.
 *
 *   SEK_SHINOBI_BARRA.poner(camino, indice)   camino: el elemento que tiene la barra (.entreno-puntos adentro)
 *   SEK_SHINOBI_BARRA.quitar()
 * La pantalla puede volver a dibujar la barra cuantas veces quiera: el mismo shinobi se muda a la barra nueva
 * y sigue caminando desde donde estaba.
 */
(function () {
  'use strict'
  const W = 48, H = 35 // px CSS de cada cuadro (la hoja está a 2x)
  const COLUMNAS = 16
  const ANCLA = 23 // x del cuerpo dentro del cuadro
  const CAMINAR = { desde: 0, n: 48 }
  const FRENAR = { desde: 48, n: 55 }
  const QUIETO = { desde: 103, n: 105 }
  const PASO = 0.3348 // px por cuadro al paso natural del video
  const FRENO_AVANCE = 5.8 // lo que avanza el cuerpo durante el frenado
  const FPS_CAMINAR = 24 * 1.6
  const FPS_QUIETO = 12
  const FUNDIDO = 8 // últimos cuadros del frenado que se funden con el quieto

  let caja = null, a = null, b = null, barra = null, indice = 0, ro = null
  let x = null, objetivo = null, estado = { tipo: 'quieto' }, f = 0, tQuieto = 0, dirVista = 1, id = 0, antes = 0
  const reducido = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

  function fondo(el, cuadro) {
    const c = Math.max(0, cuadro)
    el.style.backgroundPosition = `${-(c % COLUMNAS) * W}px ${-Math.floor(c / COLUMNAS) * H}px`
  }

  function crear(sprite, filas) {
    caja = document.createElement('div')
    caja.className = 'shinobi-barra'
    caja.setAttribute('aria-hidden', 'true')
    caja.style.visibility = 'hidden'
    const estilo = `background-image: url(${sprite}); background-size: ${COLUMNAS * W}px ${filas * H}px; width: ${W}px; height: ${H}px; transform-origin: ${ANCLA}px 50%;`
    caja.innerHTML = `<div class="shinobi-capa" style="${estilo}"></div><div class="shinobi-capa" style="${estilo}"></div>`
    a = caja.children[0]; b = caja.children[1]
  }

  /** Dónde tiene que estar: el centro de la rayita actual, o el final de la barra si ya terminó todo. */
  function medir() {
    if (!barra || !barra.isConnected) return
    const trazos = barra.querySelectorAll('span')
    if (!trazos.length) return
    const x0 = barra.getBoundingClientRect().left
    if (indice >= trazos.length) { const r = trazos[trazos.length - 1].getBoundingClientRect(); objetivo = r.right - x0 - 6 }
    else { const r = trazos[indice].getBoundingClientRect(); objetivo = r.left - x0 + r.width / 2 }
  }

  function planear(desdeCuadro) {
    const d = objetivo - x
    const dir = d < 0 ? -1 : 1
    const recorrido = Math.abs(d) - FRENO_AVANCE
    // Cuadros hasta un final de ciclo (ahí empalma con el frenado); el paso se ajusta para llegar justo.
    const resto = CAMINAR.n - (desdeCuadro % CAMINAR.n)
    const extra = Math.max(0, Math.round((recorrido - resto * PASO) / (CAMINAR.n * PASO)))
    const cuadros = resto + extra * CAMINAR.n
    estado = { tipo: 'caminar', dir, cuadros, paso: Math.max(0, recorrido) / cuadros }
    f = desdeCuadro % CAMINAR.n
    dirVista = dir
  }

  function cuadro(ahora) {
    const dt = Math.min(0.1, (ahora - antes) / 1000)
    antes = ahora
    const quieto = reducido()
    if (objetivo != null && x == null) x = objetivo
    if (objetivo != null && x != null) {
      if (estado.tipo === 'quieto' && Math.abs(objetivo - x) > 1.5) {
        if (quieto || Math.abs(objetivo - x) < FRENO_AVANCE + 2) x = objetivo
        else planear(0)
      }
      if (estado.tipo === 'caminar') {
        const e = estado
        const avance = Math.min(dt * FPS_CAMINAR, e.cuadros)
        f += avance; e.cuadros -= avance; x += e.dir * e.paso * avance
        // Si cambió el destino a mitad de camino, se replanea sin cortar el paso.
        const quedaria = x + e.dir * (e.paso * e.cuadros + FRENO_AVANCE)
        if (Math.abs(quedaria - objetivo) > 2) planear(Math.floor(f))
        else if (e.cuadros <= 0) { estado = { tipo: 'frenar', dir: e.dir }; f = 0 }
      } else if (estado.tipo === 'frenar') {
        f += dt * FPS_CAMINAR
        if (f >= FRENAR.n) { x += estado.dir * FRENO_AVANCE; estado = { tipo: 'quieto' }; f = 0; tQuieto = 0 }
      }
    }
    if (estado.tipo === 'caminar') {
      fondo(a, CAMINAR.desde + (Math.floor(f) % CAMINAR.n)); a.style.opacity = '1'; b.style.opacity = '0'
    } else if (estado.tipo === 'frenar') {
      fondo(a, FRENAR.desde + Math.min(FRENAR.n - 1, Math.floor(f)))
      // El quieto se pinta ya en la posición final; el frenado avanza dentro de su propio cuadro.
      const mezcla = Math.max(0, (f - (FRENAR.n - FUNDIDO)) / FUNDIDO)
      fondo(b, QUIETO.desde); b.style.marginLeft = `${estado.dir * FRENO_AVANCE}px`
      a.style.opacity = String(1 - mezcla); b.style.opacity = String(mezcla)
    } else {
      tQuieto += dt
      fondo(b, QUIETO.desde + (quieto ? 0 : Math.floor(tQuieto * FPS_QUIETO) % QUIETO.n)); b.style.marginLeft = '0px'
      a.style.opacity = '0'; b.style.opacity = '1'
    }
    if (x != null) {
      caja.style.transform = `translateX(${x - ANCLA}px)`
      a.style.transform = b.style.transform = dirVista < 0 ? 'scaleX(-1)' : ''
      caja.style.visibility = 'visible'
    }
    if (!caja.isConnected || (quieto && estado.tipo === 'quieto')) { id = 0; return }
    id = requestAnimationFrame(cuadro)
  }
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'visible' ? arrancar() : cancelAnimationFrame(id)))
  function arrancar() { if (!caja) return; cancelAnimationFrame(id); antes = performance.now(); id = requestAnimationFrame(cuadro) }

  async function poner(camino, nuevoIndice) {
    if (!camino) return
    const t = window.SEK && SEK.tema
    if (t && t.listo) { try { await t.listo } catch (e) { /* sigue */ } }
    const sprite = t && t.medio && t.medio('sprite')
    if (!sprite) return // tema sin hoja de sprites: no hay shinobi
    if (!camino.isConnected) return
    if (!caja) {
      let filas = 57
      try { const r = await fetch(sprite.replace(/\.webp$/, '.json')); if (r.ok) { const h = await r.json(); if (h && h.filas) filas = h.filas } } catch (e) { /* hoja base */ }
      if (caja) return poner(camino, nuevoIndice)
      crear(sprite, filas)
    }
    if (!camino.isConnected) return
    indice = nuevoIndice
    barra = camino.querySelector('.entreno-puntos')
    if (caja.parentNode !== camino) camino.insertBefore(caja, camino.firstChild)
    if (ro) ro.disconnect()
    ro = typeof ResizeObserver !== 'undefined' && barra ? new ResizeObserver(medir) : null
    if (ro) ro.observe(barra)
    medir()
    arrancar()
  }

  function quitar() {
    cancelAnimationFrame(id); id = 0
    if (ro) ro.disconnect()
    if (caja) caja.remove()
    caja = a = b = barra = null; x = objetivo = null; estado = { tipo: 'quieto' }
  }

  window.SEK_SHINOBI_BARRA = { poner, quitar }
})()
