# Monta i suoni della curva (public/audio) dalle registrazioni di Freesound, tutte CC0 (pubblico dominio).
# Uso: python strumenti/suoni.py <cartella con gli mp3 originali> <ffmpeg>
#   freesound.org/s/528799  boato dopo un gol: "tifo" (brusio) e "boato"
#   freesound.org/s/612131  60.000 persone che fanno "uuuh": "voci"
# Battimani e tamburi ("ritmo") sono generati qui.
# I giri hanno un po' di coda prima e dopo (CODA), cosi' in src/suono.js si ripetono senza scatti.
import subprocess, sys, os
import numpy as np
SR, CODA = 44100, 0.15
cartella, ff = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(61)

def leggi(nome, da, durata):
    b = subprocess.run([ff, '-v', 'fatal', '-ss', str(da), '-t', str(durata), '-i', os.path.join(cartella, nome), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(b, np.float32).reshape(-1, 2).copy()
def livella(a, rms):
    a = a * rms / np.sqrt((a ** 2).mean()); return np.tanh(a * 1.1) / 1.1
def piatto(a, passo=1.0): # toglie il calo lento del volume
    n = int(passo * SR); e = np.array([np.sqrt((a[max(0, i - n):i + n] ** 2).mean()) for i in range(0, len(a), n // 4)])
    return a / np.interp(np.arange(len(a)), np.arange(len(e)) * (n // 4), e)[:, None]
def giro(a, sfuma): # la fine sfuma nell'inizio, poi si aggiunge la coda ai due lati
    n = int(sfuma * SR); k = np.linspace(0, np.pi / 2, n)[:, None]
    p = a[:-n].copy(); p[:n] = a[:n] * np.sin(k) + a[-n:] * np.cos(k)
    c = int(CODA * SR); return np.concatenate([p[-c:], p, p[:c]]), len(p) / SR
def salva(nome, a, kb):
    subprocess.run([ff, '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', f'{kb}k', f'public/audio/{nome}.mp3'], input=a.astype(np.float32).tobytes(), check=True)

tifo, d1 = giro(livella(piatto(leggi('528799.mp3', 11, 30)), 0.16), 3); salva('tifo', tifo, 80)
voci, d2 = giro(livella(piatto(leggi('612131.mp3', 30, 15)), 0.16), 2); salva('voci', voci, 80)
b = leggi('528799.mp3', 3.2, 10); b *= 0.8 / np.abs(b).max(); n = len(b); b *= np.minimum(1, np.arange(n) / (0.05 * SR))[:, None] * np.minimum(1, (n - np.arange(n)) / (5 * SR))[:, None]; salva('boato', b, 96)

# il ritmo che conoscono tutti: ta, ta, ta-ta-ta, ta-ta-ta-ta, ta-ta. Le mani di molte persone, mai insieme
BATT = 60 / 132
colpi = [0, 1, 2, 2.5, 3, 4, 4.5, 5, 5.5, 6, 7]
d3 = 32 * BATT; N = int(d3 * SR); r = np.zeros((N, 2))
def aggiungi(t, suono, sx, dx):
    i = (int(t * SR) + np.arange(len(suono))) % N; np.add.at(r, (i, 0), suono * sx); np.add.at(r, (i, 1), suono * dx)
for g in range(4):
    for c in colpi:
        t = (g * 8 + c) * BATT
        for _ in range(130):
            L = int(0.03 * SR); m = rng.normal(size=L) * np.exp(-np.arange(L) / (SR * rng.uniform(0.003, 0.008)))
            m = np.convolve(m, np.ones(rng.integers(3, 9)) / 5, 'same'); p = rng.uniform(0.15, 0.85); v = rng.uniform(0.02, 0.11)
            aggiungi(t + 0.02 + rng.normal(0, 0.019), m, v * (1 - p), v * p)
        L = int(0.5 * SR); x = np.arange(L) / SR
        tamburo = np.sin(2 * np.pi * (78 * x + 2.2 * (1 - np.exp(-x * 28)))) * np.exp(-x * 11) + 0.25 * np.convolve(rng.normal(size=L), np.ones(12) / 12, 'same') * np.exp(-x * 60)
        for eco, k in ((0, 0.5), (0.11, 0.13), (0.23, 0.07)): aggiungi(t + eco, tamburo, k * (1 + eco), k * (1 - eco))
r = livella(r, 0.13); c = int(CODA * SR); salva('ritmo', np.concatenate([r[-c:], r, r[:c]]), 80)
print('durate dei giri per src/suono.js:', dict(tifo=round(d1, 4), voci=round(d2, 4), ritmo=round(d3, 4)))
