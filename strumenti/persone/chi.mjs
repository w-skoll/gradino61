// Chi e' chi: i primi 15 sono il gruppo, nell'ordine di "elenco" in src/nostri.js; gli ultimi 4 danno il cinque sulla scala.
// sciarpa e cappello devono coincidere con quelli di "elenco": 1 = diritto, -1 = rovescio (sciarpa) o girato (cappellino)
const u = n => `Male_Adult_${n}`, d = n => `Female_Adult_${n}`
export const CHI = [
  [u('20'), 1, 1], [u('07'), 1, 0], [u('12'), -1, 1], [u('16'), -1, 1], [u('05'), -1, -1], [u('17'), 1, 1], [u('11'), 1, 0], [u('09'), 1, -1],
  [d('07'), 1, 0], [u('14'), -1, 1], [d('13'), -1, 1], [u('13'), 0, 1], [u('18'), 1, 0], [u('08'), 0, -1], [u('04'), -1, 1],
  [u('06'), 0, 0], [u('10'), 0, 0], [d('01'), 0, 0], [d('17'), 0, 0],
].map(([nome, sciarpa, cappello]) => ({ nome, sciarpa, cappello }))
export const MOTI = ['m_cheer_01', 'm_cheer_03', 'm_cheer_04', 'm_cheer_05', 'm_claphands_01', 'm_claphands_02', 'm_idle_neutral_01', 'm_idle_neutral_03', 'm_idle_look_around_01', 'm_idle_breathe_01']
export const BRACCIO = u('04')
