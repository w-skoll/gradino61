// Dove stanno i gruppi in Curva Sud e con quali striscioni e bandiere. Si modifica solo questo file.
// lato: gradi dal centro della curva. Positivo = verso Monte Mario (settori 19, 18, 17),
//       negativo = verso Tevere (settori 20, 21, 22). Un settore vale circa 14 gradi.
// livello: 'balaustra' (davanti alla fila 1), 'muretto' (sopra il ballatoio) oppure numero di fila.
// Se il lato cade su una balconata sopra un'uscita, lo striscione la copre tutta e 'alto' non conta.
// telo: striscione in public/img/gruppi, alto in metri (la larghezza segue l'immagine).
// bandiere: [immagine, lato, fila, larghezza in metri].
// Posizioni confermate da Ale il 23/12/2026 (RV spostato di 2 metri, da 14.2 a 15.5, per lasciare visibile il muro del materiale). Stemmi e foto di riferimento: asromaultras.org.
export const GRUPPI = [
  { nome: 'Gruppo Roma', lato: 0, livello: 'balaustra', telo: 'roma', alto: 2.6, bandiere: [] },
  { nome: 'Insurrezione Giallorossa', lato: -12.5, livello: 'balaustra', telo: 'insurrezione', alto: 2.1, bandiere: [['b-insurrezione', -13.5, 9, 2.5]] },
  { nome: 'Brigata De Falchi', lato: -23.5, livello: 'balaustra', telo: 'defalchi', alto: 1.65, bandiere: [['b-defalchi', -25, 8, 2.6]] },
  { nome: 'Appartenenza', lato: -19, livello: 13, telo: 'appartenenza', alto: 2.6, bandiere: [] },
  { nome: 'Magliana', lato: 27, livello: 'balaustra', telo: 'magliana', alto: 2, bandiere: [] },
  { nome: 'Gruppo Quadraro', lato: -7.2, livello: 'muretto', telo: 'quadraro', alto: 1.15, bandiere: [['b-quadraro', -8.5, 46, 3], ['b-quadraro2', -5.2, 35, 2.2]] },
  { nome: 'Romanismo', lato: -21.4, livello: 'muretto', telo: 'romanismo', alto: 1.95, bandiere: [] },
  { nome: 'Roma Centro', lato: 0, livello: 'muretto', telo: 'romacentro', alto: 2.1, bandiere: [] },
  { nome: 'Royalist', lato: 7, livello: 'muretto', telo: 'royalist', alto: 1.95, bandiere: [['b-royalist', 5.4, 45, 3], ['b-royalist', 9, 34, 2.3]] },
  { nome: 'RV', lato: 15.5, livello: 'muretto', telo: 'rv', alto: 2.3, bandiere: [] },
  { nome: 'Boys', lato: 21.4, livello: 'muretto', telo: 'boys', alto: 2.1, bandiere: [] },
]
