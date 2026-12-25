// La prossima partita della Roma, dal calendario pubblico di ESPN (campionato e coppe). Se non risponde, il tabellone resta com'e'.
const ROMA = '104', CALENDARIO = `https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/${ROMA}/schedule?fixture=true`
const COPPE = [[/serie a/i, 'Serie A'], [/champions/i, 'Champions League'], [/europa league/i, 'Europa League'], [/conference/i, 'Conference League'], [/coppa italia/i, 'Coppa Italia'], [/supercoppa|super cup/i, 'Supercoppa'], [/friendly/i, 'Amichevole']]
const ITALIANI = { 'AS Roma': 'Roma', 'AC Milan': 'Milan', Internazionale: 'Inter', 'Inter Milan': 'Inter', 'Hellas Verona': 'Verona', 'Bayern Munich': 'Bayern Monaco', 'Paris Saint-Germain': 'PSG', 'AEK Athens': 'AEK Atene', 'Red Star Belgrade': 'Stella Rossa' }
const nome = s => String(ITALIANI[s.team?.displayName] || s.team?.shortDisplayName || s.team?.displayName || '').slice(0, 24)

export function scegli(dati, adesso = Date.now()) {
  const prossime = (dati?.events || []).map(e => ({ e, c: e.competitions?.[0], q: Date.parse(e.date) })).filter(p => p.c && p.q > adesso - 2 * 3600e3 && !/POSTPONED|CANCELED|FINAL|FULL_TIME/.test(p.c.status?.type?.name || '')).sort((a, b) => a.q - b.q)
  const p = prossime[0]; if (!p) return null
  const casa = p.c.competitors?.find(s => s.homeAway === 'home'), fuori = p.c.competitors?.find(s => s.homeAway === 'away'); if (!casa || !fuori || !nome(casa) || !nome(fuori)) return null
  const lega = p.e.league?.name || p.e.seasonType?.name || '', giorno = o => new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', ...o }).format(p.q)
  return { quando: p.q, casa: nome(casa), fuori: nome(fuori), coppa: COPPE.find(([r]) => r.test(lega))?.[1] || '', giorno: giorno({ weekday: 'long' }), data: giorno({ day: 'numeric', month: 'long' }), ora: p.e.timeValid === false ? '' : giorno({ hour: '2-digit', minute: '2-digit' }) }
}
// giorni di calendario a Roma, non blocchi di 24 ore
const giornoRoma = t => { const [a, m, g] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(t).split('-').map(Number); return Date.UTC(a, m - 1, g) / 864e5 }
export function manca(p, adesso = Date.now()) {
  if (p.quando <= adesso) return 'Si gioca adesso'
  const n = giornoRoma(p.quando) - giornoRoma(adesso); return n === 0 ? 'Si gioca oggi' : n === 1 ? 'Si gioca domani' : `Mancano ${n} giorni`
}
export async function prossima() {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 8000)
  try { const r = await fetch(CALENDARIO, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); return r.ok ? scegli(await r.json()) : null } catch { return null } finally { clearTimeout(t) }
}
