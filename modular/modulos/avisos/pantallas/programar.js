// Pasa los avisos a Android (plugin Sek: programarAlarma / cancelarAlarmas). En la web no hace nada.
// Lo cargan Hoy (al abrir la app), Juego (al iniciar, pausar o terminar) y Más → Alarmas (al cambiar algo).
// Ids: «aviso:…» los de cada día (próximos 7 días) y «juego:…» los del temporizador.
(function () {
  'use strict'
  const CADA = 10 * 60 * 1000 // en Hoy, como mucho cada 10 min

  const nativo = (m, o) => SEK.nativo(m, o)
  const enAndroid = async () => !!(await nativo('estadoAlarmas'))

  async function mandar(lista) {
    for (const x of lista) {
      await nativo('programarAlarma', { id: x.id, instante: x.instante, titulo: x.titulo, cuerpo: x.cuerpo || '', vibrar: x.vibrar !== false, modo: x.modo })
    }
  }

  /** Vuelve a programar todo. `forzar`: aunque se haya hecho hace poco. */
  async function programar(forzar = false) {
    if (!(await enAndroid())) return 0
    let ultima = 0
    try { ultima = Number(localStorage.getItem('sek-avisos-programados')) || 0 } catch (e) { /* sin almacenamiento */ }
    if (!forzar && Date.now() - ultima < CADA) return 0
    const r = await SEK.api('/api/avisos/proximos')
    await nativo('cancelarAlarmas', { prefijo: 'aviso:' })
    await nativo('cancelarAlarmas', { prefijo: 'juego:' })
    await mandar(r.avisos)
    try { localStorage.setItem('sek-avisos-programados', String(Date.now())) } catch (e) { /* sin almacenamiento */ }
    return r.avisos.length
  }

  /** Juego: al iniciar o seguir programa los 2 avisos según lo que queda; al pausar o terminar los cancela. */
  async function juego() {
    if (!(await enAndroid())) return
    await nativo('cancelarAlarmas', { prefijo: 'juego:' })
    const r = await SEK.api('/api/avisos/juego')
    await mandar(r.avisos)
  }

  SEK.avisos = { programar, juego }
  // Al abrir la app (Hoy): reprograma, sin trabar la pantalla.
  if (location.pathname === '/hoy' || location.pathname === '/') setTimeout(() => { programar().catch(() => {}) }, 1500)
})()
