/*
 * «Ahora toca» bajo la lluvia (0.47, opción A de Navil): mucha lluvia sobre la tarjeta; cada gota que pega en el borde de
 * arriba rebota alto en varias gotitas, algunas con un reflejo rojizo apenas. Sin relámpago (0.46 lo tenía).
 * El latido lento y rojizo es CSS (hoy.css).
 * Un canvas fijo encima de todo, sin tomar toques. Quieto con «reducir movimiento» o con la lluvia apagada.
 * Lo usa solo Hoy: SEK.ahoraLluvia(tarjeta) cada vez que se pinta «Ahora toca» (null para apagar).
 */
(function () {
  'use strict'
  const quieto = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const conLluvia = () => document.documentElement.classList.contains('con-lluvia')
  let tarjeta = null
  let lienzo = null, ctx = null
  let gotas = [], chispas = []
  let w = 0, h = 0, dpr = 1, ant = 0, andando = false

  function armar() {
    lienzo = document.createElement('canvas')
    lienzo.setAttribute('aria-hidden', 'true')
    lienzo.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40'
    document.body.append(lienzo)
    ctx = lienzo.getContext('2d')
    medir()
    addEventListener('resize', medir)
  }
  function medir() {
    dpr = Math.min(2, devicePixelRatio || 1)
    w = innerWidth; h = innerHeight
    lienzo.width = Math.round(w * dpr); lienzo.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  const nueva = (r, ini) => ({ x: r.left + Math.random() * r.width, y: r.top - (ini ? Math.random() * 160 : 160 + Math.random() * 40), v: 560 + Math.random() * 300, lg: 14 + Math.random() * 16, al: 0.35 + Math.random() * 0.4 })
  function salpicar(x, y, n, fuerza) {
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4
      const sp = (60 + Math.random() * 120) * fuerza
      chispas.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, t: 0, vida: 0.35 + Math.random() * 0.35, roja: Math.random() < 0.3 })
    }
  }
  function cuadro(t) {
    if (!tarjeta || !tarjeta.isConnected || document.hidden) { andando = false; ctx.clearRect(0, 0, w, h); return }
    const dt = Math.min(0.05, (t - ant) / 1000); ant = t
    const r = tarjeta.getBoundingClientRect()
    ctx.clearRect(0, 0, w, h)
    const visible = r.bottom > 0 && r.top < h
    if (visible) {
      const n = Math.max(14, Math.round(r.width / 7))
      while (gotas.length < n) gotas.push(nueva(r, true))
      ctx.strokeStyle = 'rgba(236,234,229,1)'; ctx.lineWidth = 1.2
      for (const g of gotas) {
        const antes = g.y
        g.y += g.v * dt
        if (g.y >= r.top && antes < r.top && g.x > r.left && g.x < r.right) { if (Math.random() < 0.55) salpicar(g.x, r.top, 2 + ((Math.random() * 2) | 0), 1.6); Object.assign(g, nueva(r, false)); continue }
        if (g.y > r.top + 4 || g.x < r.left || g.x > r.right) { Object.assign(g, nueva(r, false)); continue }
        ctx.globalAlpha = g.al; ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + 1, g.y - g.lg); ctx.stroke()
      }
    }
    chispas = chispas.filter((c) => {
      c.t += dt; c.vy += 560 * dt; c.x += c.vx * dt; c.y += c.vy * dt
      const k = 1 - c.t / c.vida
      if (k <= 0) return false
      ctx.fillStyle = c.roja ? 'rgba(236,150,160,1)' : 'rgba(236,234,229,1)'
      ctx.globalAlpha = k * 0.9; ctx.beginPath(); ctx.arc(c.x, c.y, 1.1 + k * 0.8, 0, 7); ctx.fill()
      return true
    })
    ctx.globalAlpha = 1
    requestAnimationFrame(cuadro)
  }
  function arrancar() {
    if (andando || !tarjeta || quieto() || !conLluvia()) return
    if (!lienzo) armar()
    andando = true; ant = performance.now()
    requestAnimationFrame(cuadro)
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) arrancar() })
  window.SEK = window.SEK || {}
  window.SEK.ahoraLluvia = (el) => { tarjeta = el; gotas = []; arrancar() }
})()
