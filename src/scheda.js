// La finestra con adesivi, loghi e materiale. Si apre toccando gli oggetti nello stadio oppure dal menu.
import { ADESIVI, LOGHI } from './scaricabili.js'
const base = import.meta.env.BASE_URL, IG = 'https://instagram.com/gradino61'
const PRODOTTI = {
  cappellino: { nome: 'Cappellino', prezzo: '20 €', foto: 'cappellino.webp', testo: 'Nero, logo ricamato davanti. Dritto o al contrario, come lo porti tu.' },
  sciarpa: { nome: 'Sciarpa', prezzo: '35 €', foto: 'sciarpa.webp', testo: 'Bordeaux con le frange gialle. Da un lato il coro, dall\'altro GRADINO61.' },
  maglietta: { nome: 'Maglietta', prezzo: '25 €', foto: 'tshirt.webp', testo: 'Nera, logo sul petto e coro sulla schiena. Scrivici la taglia.' },
}
const el = (tag, attr = {}, ...figli) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attr)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v); e.append(...figli); return e }
const mini = (a, alt = '') => el('img', { src: `${base}img/mini/${a.id}.webp`, width: a.w, height: a.h, alt, loading: 'lazy' })

export function creaScheda(d) {
  const corpo = d.querySelector('#scheda-corpo')
  let dopo = null
  const libera = () => { d.classList.remove('staccato'); const f = dopo; dopo = null; f?.() }
  const mostra = (titolo, ...figli) => {
    libera()
    const h = el('h2', { id: 'scheda-titolo', tabindex: '-1' }, titolo); corpo.replaceChildren(h, ...figli); d.scrollTop = 0
    if (!d.open) d.showModal(); h.focus({ preventScroll: true })
  }
  const linguette = quale => el('div', { class: 'linguette' }, ...[['adesivi', 'Adesivi'], ['loghi', 'Loghi']].map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(k === quale), onclick: () => apri(k) }, t)))
  const griglia = (lista, tipo) => el('ul', { class: 'griglia ' + tipo }, ...lista.map(a => el('li', {}, el('button', { type: 'button', onclick: () => uno(a, tipo.split(' ')[0]) }, mini(a), el('span', {}, a.titolo)))))
  const uno = (a, tipo) => mostra(a.titolo,
    el('div', { class: tipo === 'loghi' ? 'uno logo' : 'uno' }, mini(a, a.titolo),
      el('div', { class: 'scarica' }, ...a.file.map(([f, u]) => el('a', { class: 'bottone', href: base + u, download: '' }, `Scarica ${f}`)),
        el('p', {}, a.file.length > 1 ? 'PNG per il telefono e i social, PDF per la stampa.' : 'PNG, da stampare o da mandare.'),
        el('button', { type: 'button', class: 'indietro', onclick: () => apri(tipo) }, tipo === 'adesivi' ? 'Tutti gli adesivi' : 'Tutti i loghi'))))
  // l'adesivo vero e' nello stadio, qui resta un riquadro vuoto che gli dice dove mettersi. Restituisce il riquadro
  function staccato({ id, l, h }, chiuso) {
    const a = [...ADESIVI, ...LOGHI].find(x => x.id === id), logo = LOGHI.includes(a), posto = el('div', { class: 'posto', role: 'img', 'aria-label': a.titolo, style: `--forma:${l / h}` })
    mostra(a.titolo, el('div', { class: 'scarica' }, ...a.file.map(([f, u]) => el('a', { class: 'bottone', href: base + u, download: '' }, `Scarica ${f}`)), el('button', { type: 'button', class: 'indietro', onclick: () => apri(logo ? 'loghi' : 'adesivi') }, logo ? 'Tutti i loghi' : 'Tutti gli adesivi')))
    corpo.prepend(posto); d.classList.add('staccato'); dopo = chiuso; return posto
  }
  function apri(cosa) {
    const [k, id] = cosa.split(':'), a = id && [...ADESIVI, ...LOGHI].find(x => x.id === id)
    if (a) return uno(a, k === 'logo' ? 'loghi' : 'adesivi')
    if (k === 'instagram') return void window.open(IG, '_blank', 'noopener')
    if (k === 'adesivi') return mostra('Prendi e attacca', linguette('adesivi'), griglia(ADESIVI, 'adesivi'))
    if (k === 'loghi') return mostra('I nostri loghi', linguette('loghi'), ...[['tondi', 'Tondi'], ['orizzontali', 'Orizzontali'], ['curva', 'Curva Sud']].flatMap(([g, t]) => [el('h3', {}, t), griglia(LOGHI.filter(l => l.gruppo === g), 'loghi ' + g)]))
    if (k === 'materiale') return mostra('Il materiale', el('ul', { class: 'tre' }, ...['sciarpa', 'maglietta', 'cappellino'].map(q => el('li', {}, el('button', { type: 'button', onclick: () => apri(q) }, el('img', { src: `${base}img/${PRODOTTI[q].foto}`, width: 760, height: 760, alt: '' }), el('span', {}, PRODOTTI[q].nome), el('b', {}, PRODOTTI[q].prezzo))))),
      el('p', {}, 'Scrivici in privato cosa vuoi e la taglia.'), el('a', { class: 'bottone', href: IG, target: '_blank', rel: 'noopener' }, 'Ordina su Instagram'))
    const p = PRODOTTI[k]; if (!p) return
    mostra(p.nome, el('div', { class: 'uno prodotto' }, el('img', { src: `${base}img/${p.foto}`, width: 760, height: 760, alt: p.nome }),
      el('div', { class: 'scarica' }, el('p', { class: 'prezzo' }, p.prezzo), el('p', {}, p.testo), el('a', { class: 'bottone', href: IG, target: '_blank', rel: 'noopener' }, 'Ordina su Instagram'))))
  }
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('.chiudi')) d.close() })
  d.addEventListener('close', libera)
  for (const n of ['wheel', 'touchmove']) d.addEventListener(n, e => d.classList.contains('staccato') && e.preventDefault(), { passive: false }) // la pagina sotto resta ferma
  return { apri, staccato }
}
