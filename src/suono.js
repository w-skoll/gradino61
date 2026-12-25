// I suoni della curva. Si scaricano solo quando li si accende. File montati da strumenti/suoni.py.
// Nella scalinata interna arrivano ovattati, fuori si aprono, salendo si fanno piu' forti, da centrocampo sono lontani e con l'eco.
const GIRI = { tifo: 27, voci: 13, ritmo: 14.5455 }, CODA = 0.15 // secondi, da strumenti/suoni.py
const limita = (x, a, b) => Math.min(b, Math.max(a, x)), sfuma = (x, a, b) => { const k = limita((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }

export function creaSuono(cartella) {
  let ctx, nodi, acceso = false, pronti = null, fuori = false, spento = 0
  const presi = {}
  const prendi = async n => { const r = await fetch(`${cartella}${n}.mp3`); if (!r.ok) throw new Error(`${n}: ${r.status}`); presi[n] = await ctx.decodeAudioData(await r.arrayBuffer()) }
  const verso = (p, v, tempo) => p.setTargetAtTime(v, ctx.currentTime, tempo)

  function monta() {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    const generale = ctx.createGain(), muro = ctx.createBiquadFilter(), secco = ctx.createGain(), eco = ctx.createGain(), sala = ctx.createConvolver(), freno = ctx.createDynamicsCompressor()
    generale.gain.value = 0; muro.type = 'lowpass'; muro.frequency.value = 300; eco.gain.value = 0
    // l'eco dello stadio: rumore che si spegne in due secondi e mezzo
    const n = Math.floor(ctx.sampleRate * 2.5), b = ctx.createBuffer(2, n, ctx.sampleRate)
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let m = 0; for (let i = 0; i < n; i++) { m += (Math.random() * 2 - 1 - m) * 0.35; d[i] = m * Math.exp((-5 * i) / n) * Math.min(1, i / 900) } }
    sala.buffer = b
    muro.connect(secco).connect(generale); muro.connect(sala).connect(eco).connect(generale); generale.connect(freno).connect(ctx.destination)
    nodi = { generale, sala, muro, secco, eco, voci: ctx.createGain(), ritmo: ctx.createGain(), tifo: ctx.createGain() }
    for (const k of ['voci', 'ritmo', 'tifo']) { nodi[k].gain.value = 0; nodi[k].connect(muro) }
  }
  const gira = n => { const s = ctx.createBufferSource(); s.buffer = presi[n]; s.loop = true; s.loopStart = CODA / 2; s.loopEnd = CODA / 2 + GIRI[n]; s.connect(nodi[n]); s.start(0, CODA / 2) }
  function boato(forza) { if (!acceso || !presi.boato) return; const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = forza; s.buffer = presi.boato; s.connect(g).connect(nodi.muro); s.start() }

  // passi, mani che battono e pioggia: fatti qui, senza scaricare niente
  let fruscio = null, acqua = null
  const rumore = () => { if (!fruscio) { const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; fruscio = b } return fruscio }
  function colpo({ tipo, freq, q = 0.8, forza, dura, coda = 0, ritardo = 0 }) {
    const t = ctx.currentTime + ritardo, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = rumore(); f.type = tipo; f.frequency.value = freq; f.Q.value = q
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(forza, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
    s.connect(f).connect(g).connect(nodi.generale); if (coda) { const e = ctx.createGain(); e.gain.value = coda; g.connect(e).connect(nodi.sala) } s.start(t, Math.random() * 1.6, dura + 0.05)
  }

  return {
    // chiuso = 1 nella scalinata interna, dove i passi rimbombano
    passo(chiuso) {
      if (!acceso || !nodi || ctx.state !== 'running') return
      const v = 0.8 + Math.random() * 0.4, k = 0.35 + 0.65 * chiuso
      colpo({ tipo: 'lowpass', freq: 190 * v, forza: 0.85 * k, dura: 0.11, coda: 0.5 * chiuso }); colpo({ tipo: 'bandpass', freq: 1500 * v, forza: 0.1 * k, dura: 0.05, coda: 0.7 * chiuso, ritardo: 0.012 })
    },
    cinque() { if (!acceso || !nodi || ctx.state !== 'running') return; colpo({ tipo: 'bandpass', freq: 1250, q: 0.7, forza: 0.6, dura: 0.07, coda: 0.12 }); colpo({ tipo: 'highpass', freq: 2600, forza: 0.16, dura: 0.03 }) },
    get acceso() { return acceso },
    async accendi(si) {
      acceso = si; clearTimeout(spento)
      if (!ctx) { if (!si) return; monta() }
      if (!si) { verso(nodi.generale.gain, 0, 0.12); spento = setTimeout(() => ctx.suspend(), 700); return }
      await ctx.resume()
      pronti ||= Promise.all(['tifo', 'ritmo', 'voci', 'boato'].map(prendi)).then(() => ['tifo', 'ritmo', 'voci'].forEach(gira))
      try { await pronti } catch (e) { pronti = null; acceso = false; throw e }
      if (acceso) verso(nodi.generale.gain, 0.8, 0.5)
    },
    // scheda del browser nascosta: silenzio
    pausa(si) { if (ctx && acceso) si ? ctx.suspend() : ctx.resume() },
    // T = punto della salita, campo = 0 al 61 e 1 a centrocampo, su = sciarpe alzate
    segui(T, campo, su, t, pioggia = 0) {
      if (!acceso || !pronti || !presi.tifo) return
      if (pioggia && !acqua) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); acqua = ctx.createGain(); acqua.gain.value = 0; s.buffer = rumore(); s.loop = true; f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.35; s.connect(f).connect(acqua).connect(nodi.generale); s.start() }
      if (acqua) verso(acqua.gain, pioggia * (0.012 + 0.03 * sfuma(T, 1.6, 2.1) + 0.03 * campo), 0.4)
      const luce = sfuma(T, 1.5, 2.08), vicino = sfuma(T, 2.1, 4.6)
      verso(nodi.muro.frequency, 260 * Math.pow(70, luce) * (1 - campo * 0.82), 0.12)
      verso(nodi.secco.gain, (0.5 + 0.2 * luce + 0.3 * vicino) * (1 - campo * 0.55), 0.15)
      verso(nodi.eco.gain, 0.12 + 0.25 * (1 - luce) + campo * 0.5, 0.2)
      const canta = sfuma(Math.sin(t * 0.13 + 1.2), -0.1, 0.35) // a ondate, come allo stadio
      verso(nodi.tifo.gain, 0.6, 0.3); verso(nodi.ritmo.gain, 0.25 + 0.4 * vicino * (1 - canta * 0.7), 0.8); verso(nodi.voci.gain, Math.max(canta * (0.35 + 0.35 * vicino), su * 0.7), 0.8)
      if (T > 2.02 && !fuori) { fuori = true; boato(0.75) } else if (T < 1.8) fuori = false
    },
    boato,
  }
}
