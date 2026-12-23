// Lo striscione della sciarpa che si srotola e sbatte al vento. Sul telefono diventa la bandiera.
const base = import.meta.env.BASE_URL + 'img/'
export function creaStriscione(canvas) {
  const x = canvas.getContext('2d'), largo = new Image(), alto = new Image()
  let ultimo = null
  for (const [i, n] of [[largo, 'striscione.webp'], [alto, 'bandiera.webp']]) { i.src = base + n; i.onload = () => ultimo && api.disegna(...ultimo) }
  const api = {
    taglia() {
      const d = Math.min(devicePixelRatio, 2); canvas.width = canvas.clientWidth * d; canvas.height = canvas.clientHeight * d
    },
    disegna(t, aperto) {
      ultimo = [t, aperto]
      const W = canvas.width, H = canvas.height, im = W / H > 2 ? largo : alto
      if (!im.naturalWidth || !W) return
      x.clearRect(0, 0, W, H)
      const w = W * 0.96, h = (w * im.naturalHeight) / im.naturalWidth, y0 = (H - h) / 2, amp = Math.min(y0 * 0.75, h * 0.09)
      const e = 1 - (1 - aperto) ** 3, passo = Math.max(2, Math.round(W / 700)), meta = (w / 2) * e
      for (let px = -meta; px < meta; px += passo) {
        const u = px / w, onda = Math.sin(u * 13 - t * 2.6) * 0.7 + Math.sin(u * 29 - t * 3.7) * 0.3, luce = Math.cos(u * 13 - t * 2.6)
        const dx = W / 2 + px, dy = y0 + onda * amp
        x.drawImage(im, (u + 0.5) * im.naturalWidth, 0, (passo / w) * im.naturalWidth + 1, im.naturalHeight, dx, dy, passo + 1, h)
        x.fillStyle = luce > 0 ? `rgba(255,240,215,${luce * 0.13})` : `rgba(30,0,8,${-luce * 0.3})`; x.fillRect(dx, dy, passo + (luce > 0 ? 0 : 0), h)
      }
    },
  }
  return api
}
