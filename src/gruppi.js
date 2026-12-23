// Dove stanno i gruppi in Curva Sud. Si modifica solo questo file.
// lato: gradi dal centro della curva. Positivo = verso Monte Mario (settori 19, 18, 17),
//       negativo = verso Tevere (settori 20, 21, 22). Un settore vale circa 14 gradi.
// livello: 'balaustra' (davanti alla fila 1), 'muretto' (sopra il ballatoio) oppure numero di fila.
// Fonti: asromaultras.org/gruppi.html, ilnapolista.it 13/1/2023, Wikipedia. Posizioni confermate da Ale il 23/12/2026.
export const GRUPPI = [
  { nome: 'Gruppo Roma', lato: 0, livello: 'balaustra', largo: 12, fondo: '#7b1a2a', testo: '#fab906' },
  { nome: 'Insurrezione Giallorossa', lato: -12.5, livello: 'balaustra', largo: 10, fondo: '#fab906', testo: '#7b1a2a' },
  { nome: 'Brigata De Falchi', lato: -23, livello: 'balaustra', largo: 9, fondo: '#7b1a2a', testo: '#fff6e6' },
  { nome: 'Appartenenza', lato: -19, livello: 11, largo: 6, fondo: '#fab906', testo: '#7b1a2a' },
  { nome: 'Magliana', lato: 27, livello: 'balaustra', largo: 6, fondo: '#fff6e6', testo: '#7b1a2a' },
  { nome: 'Gruppo Quadraro', lato: -7, livello: 'muretto', largo: 8, fondo: '#7b1a2a', testo: '#fab906' },
  { nome: 'Romanismo', lato: -21.4, livello: 'muretto', largo: 7.5, fondo: '#fab906', testo: '#7b1a2a' },
  { nome: 'Roma Centro', lato: 0, livello: 'muretto', largo: 5, fondo: '#fff6e6', testo: '#7b1a2a' },
  { nome: 'Royalist', lato: 7, livello: 'muretto', largo: 7, fondo: '#7b1a2a', testo: '#fff6e6' },
  { nome: 'RV', lato: 14.2, livello: 'muretto', largo: 4, fondo: '#fab906', testo: '#7b1a2a' },
  { nome: 'Boys', lato: 21.4, livello: 'muretto', largo: 7, fondo: '#7b1a2a', testo: '#fab906' },
]
