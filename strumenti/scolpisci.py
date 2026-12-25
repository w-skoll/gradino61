# Scolpisce le persone del sito e scrive public/modelli/*.bin. Uso: python strumenti/scolpisci.py
# Ogni corpo e' una funzione distanza (ossa morbide fuse insieme) trasformata in triangoli; le normali vengono dalla funzione, non dai triangoli.
# Misure in metri, y in alto, +z davanti: le stesse di src/nostri.js
import json, sys
import numpy as np
V = lambda *a: np.array(a, float)
ZONE = dict(maglia=0, pelle=1, calzoni=2, scarpe=3, capelli=4, labbra=5, suola=6, sciarpa=7, bocca=8)

def ln(v): return np.sqrt((v * v).sum(-1))
def osso(P, a, b, ra, rb):
    d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return ln(P - a - t[:, None] * d) - (ra + (rb - ra) * t)
def uovo(P, c, r):
    q = (P - c) / r; k = ln(q); return k * (k - 1) / np.maximum(ln(q / r), 1e-6)
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def rumore(P, f, s=0):  # onde sovrapposte, bastano per stoffa e capelli
    x, y, z = (P * f).T; return (np.sin(x * 1.7 + 1.3 * np.sin(y * 1.1 + s) + s) + np.sin(y * 1.9 + 1.7 * np.sin(z * 1.3 + s * 2) + 2) + np.sin(z * 2.1 + 1.5 * np.sin(x * .9 + s * 3) + 4)) / 3
scala = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def rete(f, lo, hi, h):  # surface nets
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / h).astype(int) + 1
    G = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * h for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    D = np.concatenate([f(G[i:i + 200000]) for i in range(0, len(G), 200000)]).reshape(n); S = D < 0
    somma = np.zeros(tuple(n - 1) + (3,)); conta = np.zeros(tuple(n - 1))
    for ax in range(3):
        b, c = [i for i in range(3) if i != ax]; A = np.take(D, range(n[ax] - 1), ax); B = np.take(D, range(1, n[ax]), ax); taglio = (A < 0) != (B < 0); t = np.where(taglio, A / np.where(A == B, 1, A - B), 0)
        for i in (0, 1):
            for j in (0, 1):
                s = [slice(None)] * 3; s[b] = slice(i, n[b] - 1 + i); s[c] = slice(j, n[c] - 1 + j); s = tuple(s); q = taglio[s]
                conta += q; somma[..., ax] += np.where(q, t[s], 0); somma[..., b] += q * i; somma[..., c] += q * j
    C = np.argwhere(conta > 0); idx = -np.ones(tuple(n - 1), int); idx[tuple(C.T)] = np.arange(len(C))
    X = lo + (C + somma[tuple(C.T)] / conta[tuple(C.T)][:, None]) * h
    def grad(X, e=h * .35): return np.stack([f(X + e * np.eye(3)[i]) - f(X - e * np.eye(3)[i]) for i in range(3)], -1) / (2 * e)
    for _ in range(2):
        g = grad(X); X = X - np.clip(f(X) / np.maximum((g * g).sum(-1), .2), -h * .6, h * .6)[:, None] * g
    g = grad(X); N = g / np.maximum(ln(g), 1e-6)[:, None]; F = []
    for ax in range(3):
        b, c = (ax + 1) % 3, (ax + 2) % 3; A = np.take(S, range(n[ax] - 1), ax); B = np.take(S, range(1, n[ax]), ax); E = np.argwhere(A != B); E = E[(E[:, b] > 0) & (E[:, c] > 0) & (E[:, b] < n[b] - 1) & (E[:, c] < n[c] - 1)]
        eb, ec = np.eye(3, dtype=int)[b], np.eye(3, dtype=int)[c]; q = [idx[tuple((E - k).T)] for k in (eb + ec, ec, 0 * eb, eb)]; dentro = A[tuple(E.T)]
        q = np.stack(q, -1); q[~dentro] = q[~dentro][:, ::-1]; F += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    return X, N, np.concatenate(F)

# ---------- volto ----------
def testa(P, canta):
    p = P.copy(); p[:, 0] = np.abs(p[:, 0]); y0 = 1.645
    d = uovo(p, V(0, y0 + .038, -.012), V(.079, .092, .1)); d = smin(d, uovo(p, V(0, y0 - .02, .022), V(.064, .09, .068)), .05)           # cranio, viso
    giu = .011 if canta else 0
    d = smin(d, osso(p, V(.055, y0 - .045, .0), V(.012, y0 - .098 - giu, .068), .022, .019), .035); d = smin(d, uovo(p, V(0, y0 - .1 - giu, .074), V(.019, .014, .014)), .02)  # mascella, mento
    d = smin(d, uovo(p, V(.045, y0 - .018, .066), V(.022, .016, .018)), .03)                                                          # zigomi
    d = smin(d, osso(p, V(.008, y0 + .023, .092), V(.05, y0 + .024, .074), .0085, .008), .02)                                          # arcata
    d = smax(d, -uovo(p, V(.0325, y0 + .001, .1), V(.018, .0105, .017)), .016)                                                         # orbite
    d = smin(d, uovo(p, V(.032, y0 + .001, .077), V(.0165, .0125, .0145)), .004)                                                       # palpebre
    d = smax(d, -uovo(p, V(.032, y0 - .0005, .0925), V(.0134, .0050, .009)), .003)
    d = smin(d, osso(p, V(0, y0 + .012, .093), V(0, y0 - .031, .116), .0068, .0095), .012); d = smin(d, uovo(p, V(.0105, y0 - .036, .102), V(.0085, .0075, .0105)), .008)  # naso
    d = smax(d, -uovo(p, V(.0065, y0 - .0445, .108), V(.0038, .0035, .005)), .003)
    d = smin(d, uovo(p, V(0, y0 - .062, .076), V(.03, .022, .02)), .02)
    su, sotto = y0 - .0575, y0 - .0695 - giu * 1.5
    for y, r, z in ((su, .0052, .097), (sotto, .006, .0955)): d = smin(d, osso(p, V(0, y, z), V(.0215, (su + sotto) / 2, z - .0115), r, .0024), .006)
    if canta: d = smax(d, -uovo(p, V(0, (su + sotto) / 2, .1), V(.0205, .0088, .03)), .004)
    else: d = smax(d, -osso(p, V(0, (su + sotto) / 2, .104), V(.022, (su + sotto) / 2 - .001, .091), .0012, .001), .003)
    o = uovo(p, V(.083, y0 - .008, -.008), V(.008, .031, .019)); o = smax(o, -uovo(p, V(.093, y0 - .004, -.004), V(.0085, .019, .0105)), .005); d = smin(d, o, .008)   # orecchie
    d = smin(d, osso(p, V(0, 1.38, -.02), V(0, 1.58, -.008), .062, .053), .03); d = smin(d, osso(p, V(.045, y0 - .055, -.03), V(.012, 1.44, .028), .014, .011), .02)
    d = smin(d, uovo(p, V(0, 1.515, .043), V(.009, .013, .009)), .012); return d
def capelli(P):
    p = P.copy(); p[:, 0] = np.abs(p[:, 0]); y0 = 1.645
    d = uovo(p, V(0, y0 + .043, -.018), V(.0865, .099, .106)); taglio = (p[:, 2] - .058) * .72 - (p[:, 1] - y0 - .052) * .9 ; taglio = np.maximum(taglio, -(p[:, 1] - y0 + .052 - np.clip(p[:, 2] + .045, -1, 0) * .5))
    return smax(d, taglio, .012) + rumore(P, 95) * .0016 + rumore(P, 210, 2) * .0007

def ciuffo(P):  # capelli piu' lunghi, spettinati
    p = P.copy(); p[:, 0] = np.abs(p[:, 0]); y0 = 1.645
    d = uovo(p, V(0, y0 + .045, -.022), V(.0905, .101, .112)); d = smin(d, uovo(P, V(.012, y0 + .112, .052), V(.062, .026, .042)), .03)
    taglio = (p[:, 2] - .07) * .72 - (p[:, 1] - y0 - .05) * .9; taglio = np.maximum(taglio, -(p[:, 1] - y0 + .07 - np.clip(p[:, 2] + .045, -1, 0) * .5))
    return smax(d, taglio, .012) + rumore(P * V(1, .5, .6), 120) * .0034 + rumore(P, 230, 2) * .0012
def berretto(P):  # berretto di lana con il risvolto
    y0 = 1.645; d = uovo(P, V(0, y0 + .052, -.014), V(.092, .108, .111)); d = smax(d, (P[:, 2] * .2 - (P[:, 1] - y0 - .038)) * .98, .006)
    q = P - V(0, y0 + .058, -.012); q[:, 1] -= P[:, 2] * .2 - .004
    r = np.hypot(q[:, 0] / .0925, q[:, 2] / .1115); o = np.hypot(np.maximum(np.abs((r - 1) * .1) - .0035, 0), np.maximum(np.abs(q[:, 1]) - .021, 0)) - .0045
    return smin(d, o, .004) + rumore(P, 30, 1) * .0018 * scala(P[:, 1], y0 + .09, y0 + .13)

def fascia(P):  # sciarpa tirata su fino al naso
    p = P.copy(); p[:, 0] = np.abs(p[:, 0])
    d = uovo(p, V(0, 1.595, .028), V(.0805, .102, .092)); d = smin(d, osso(p, V(0, 1.626, .107), V(0, 1.545, .098), .0225, .023), .035); d = smin(d, osso(p, V(0, 1.40, -.014), V(0, 1.55, .0), .092, .08), .04)
    a = np.arctan2(P[:, 0], P[:, 2] - .01); y = P[:, 1]
    d = d + np.sin(y * 105 + 2.2 * np.cos(a * 1.5 + .4) + 1.3 * np.sin(a * 4)) * .0024 * scala(1.6 - y, 0, .05) + rumore(P, 38) * .0022
    return smax(smax(d, y - 1.627 - (P[:, 2] - .1) * .26, .006), 1.425 - y, .01)

# ---------- mani ----------
def assi(polso, dir_, palmo): a = dir_ / np.linalg.norm(dir_); c = palmo - (palmo @ a) * a; c /= np.linalg.norm(c); return a, np.cross(a, c), c
def mano(P, polso, dir_, palmo, chiusa, verso):
    a, b, c = assi(polso, dir_, palmo); q = np.stack([(P - polso) @ a, (P - polso) @ b * verso, (P - polso) @ c], -1)
    d = uovo(q, V(.045, 0, 0), V(.045, .038, .0165)); d = smin(d, osso(q, V(-.05, 0, 0), V(.02, 0, 0), .0262, .024), .02)
    for i, (y, l) in enumerate(((-.0285, .88), (-.0095, 1), (.0095, .95), (.0275, .75))):
        r = .0088 if i < 3 else .0076; k = V(.078 - abs(i - 1.2) * .004, y, 0)
        pieghe = ((-.05, .62), (-1.75, 1.0), (-2.9, .7)) if chiusa else ((.3, 1), (.75 + i * .06, .7), (1.15 + i * .08, .55))
        for ang, m in pieghe:
            L = .036 * l * m; s = -1 if chiusa else 1; e = k + L * V(np.cos(ang), 0, np.sin(abs(ang))); d = smin(d, osso(q, k, e, r, r * .92), .006); k = e; r *= .94
    if chiusa: pol = [V(.02, -.03, .008), V(.05, -.038, .03), V(.068, -.012, .044)]
    else: pol = [V(.012, -.03, .006), V(.045, -.054, .016), V(.075, -.058, .022)]
    for i in (0, 1): d = smin(d, osso(q, pol[i], pol[i + 1], .012 - i * .002, .0095 - i * .001), .01)
    return d

POSE = dict(su=[V(.47, 1.92, .1), V(-.47, 1.92, .1)], pugno=[V(.27, 1.88, .12), V(-.27, .86, .1)], batte=[V(.045, 1.17, .3), V(-.045, 1.17, .3)], giu=[V(.27, .84, .1), V(-.27, .84, .1)], asta=[V(.05, 1.36, .33), V(-.03, 1.08, .31)])
def braccio(m, s):
    sp = V(s * .185, 1.365, -.012); d = m - sp; l = min(np.linalg.norm(d), .57); k = np.sqrt(max(1e-4, .292 ** 2 - (l / 2) ** 2)); u = d / np.linalg.norm(d)
    v = V(s * .9, -.15 if m[1] > 1.4 else 0, -.55); v = v - (v @ u) * u; v /= np.linalg.norm(v); return sp, sp + u * l / 2 + v * k, m

def pieghe(P, forza):  # stoffa: grinze che scendono dalle spalle e si ammucchiano in vita
    a = np.arctan2(P[:, 0], P[:, 2]); y = P[:, 1]
    x = np.sin(a * 5 + y * 13 + 1.2 * np.sin(y * 9 + a * 2)) * scala(y, .95, 1.2) * .6 + np.sin(y * 58 + 2.2 * np.sin(a * 2.3 + 1) + 1.5 * np.sin(a * 5)) * (1 - scala(y, .86, 1.06)) * .9 + rumore(P, 17) * .6
    return x * forza
def busto(P, largo=0.):
    q = P * V(1 / 1.13, 1, 1 / .76); r = np.interp(P[:, 1], [.76, .86, 1, 1.12, 1.24, 1.32, 1.38, 1.43, 1.47], [.178, .178, .168, .176, .186, .184, .158, .11, .07]) + largo
    d = (np.hypot(q[:, 0], q[:, 2] + .004) - r) * .8
    for s in (1, -1): d = smin(d, uovo(P, V(s * .08, 1.27, .075), V(.085, .07, .05) + largo * .6), .05); d = smin(d, uovo(P, V(s * .085, 1.29, -.07), V(.08, .1, .05) + largo * .6), .05)
    return d
def maglia(P, mani, giacca=False):
    lg = .02 if giacca else .004; d = smax(busto(P, lg), P[:, 1] - 1.475, .015)
    for i, m in enumerate(mani):
        s = 1 if i == 0 else -1; sp, go, m = braccio(m, s); d = smin(d, osso(P, V(s * .06, 1.415, -.015), sp + V(0, .0, 0), .05 + lg, .062 + lg), .05)
        if giacca:
            t = lambda a, b: ((P - a) @ (b - a)) / ((b - a) @ (b - a)); onde = lambda a, b, n: np.sin(t(a, b) * n + 2 * np.sin(P[:, 0] * 30)) * .0035
            fine = go + (m - go) * .9; d = smin(d, osso(P, sp, go, .076, .062) + onde(sp, go, 24), .045); d = smin(d, osso(P, go, fine, .062, .05) + onde(go, fine, 30), .03)
        else:
            u = (go - sp) / np.linalg.norm(go - sp); L = np.linalg.norm(go - sp); t = (P - sp) @ u
            man = osso(P, sp, go, .072, .073) + np.sin(t * 95 + 3 * np.sin(P[:, 2] * 25)) * .0022; d = smin(d, smax(man, t - L * .72, .008), .045)
    d = smax(d, (.80 if not giacca else .76) - P[:, 1] + .008 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 3), .012)
    if giacca:  # cappuccio e bordi
        d = smin(d, uovo(P, V(0, 1.43, -.075), V(.115, .055, .05)), .03); d = smin(d, np.hypot(np.hypot(P[:, 0], P[:, 2] * 1.05 + .006) - .083, (P[:, 1] - 1.462) * .8) - .022, .02)
    else:
        d = smax(d, -osso(P, V(0, 1.44, -.012), V(0, 1.6, .02), .0605, .085), .008); q = P - V(0, 1.452, -.006); d = smin(d, np.hypot(np.hypot(q[:, 0], q[:, 2]) - .07, (q[:, 1] + q[:, 2] * .28) * .8) - .0085, .006)
    return d + pieghe(P, .0036 if not giacca else .0032) * scala(1.46 - P[:, 1], 0, .06)
def nude(P, mani):  # braccia
    d = np.full(len(P), 9.)
    for i, m in enumerate(mani):
        s = 1 if i == 0 else -1; sp, go, m = braccio(m, s); u = (m - go) / np.linalg.norm(m - go); polso = m - u * .055
        b = osso(P, sp, go, .05, .041); b = smin(b, uovo(P, sp * .45 + go * .55 + V(0, 0, .012), V(.045, .055, .045)), .03)
        b = smin(b, osso(P, go, polso, .04, .0255), .02); b = smin(b, osso(P, go + (polso - go) * .12, go + (polso - go) * .5, .042, .034), .03); d = np.minimum(d, b)
    return d
def dita(z, mani, tipo, h):
    for i, m in enumerate(mani):
        s = 1 if i == 0 else -1; sp, go, m = braccio(m, s); u = (m - go) / np.linalg.norm(m - go); polso = m - u * .055
        su = m[1] > 1.4; ch = tipo in ('su', 'asta') or su
        palmo = V(0, 0, 1) if tipo == 'su' else V(-s, 0, 0) if tipo in ('batte', 'giu') or not su else V(0, -.1, 1); dir_ = V(-s * .1, .55, .8) if tipo == 'batte' else V(s * .02, .95, .3) if tipo == 'su' else u
        z.add(lambda p: mano(p, polso, dir_, palmo, ch, -s if su or tipo == 'batte' else s), polso - .16, polso + .16, h, 'pelle')
    return z
def calzoni(P, corti=False):
    d = uovo(P, V(0, .87, -.005), V(.172, .11, .122))
    for s in (1, -1):
        an, gi, ca = V(s * .087, .84, -.005), V(s * .118, .47, .018), V(s * .132, .1, -.02); t = P[:, 1]
        x = osso(P, an, gi, .094, .073 if not corti else .092); d = smin(d, uovo(P, V(s * .075, .84, -.075), V(.085, .085, .06)), .05)
        if corti: x = smax(x, .52 - t, .01)
        else: x = smin(x, osso(P, gi, ca, .069, .062), .03) + np.sin(t * 75 + 2 * np.sin(P[:, 0] * 40 + 1) + s) * .0042 * ((1 - scala(t, .1, .27)) + .5 * np.exp(-((t - .46) / .07) ** 2)); x = smax(x, .055 - t, .012)
        d = smin(d, x, .025)
    return d + rumore(P, 24, 3) * .0022
def gambe(P):
    d = np.full(len(P), 9.)
    for s in (1, -1):
        gi, ca = V(s * .118, .47, .018), V(s * .132, .1, -.02); d = np.minimum(d, smin(smin(osso(P, V(s * .1, .62, 0), gi, .075, .052), osso(P, gi, ca, .046, .036), .03), uovo(P, V(s * .124, .34, -.02), V(.047, .1, .05)), .03))
    return d
def scarpe(P):
    d = np.full(len(P), 9.)
    for s in (1, -1):
        q = P - V(s * .137, 0, 0); a = s * .16; q = np.stack([q[:, 0] * np.cos(a) - q[:, 2] * np.sin(a), q[:, 1], q[:, 0] * np.sin(a) + q[:, 2] * np.cos(a)], -1)
        x = uovo(q, V(0, .04, .1), V(.05, .043, .085)); x = smin(x, uovo(q, V(0, .055, -.03), V(.04, .055, .062)), .05); x = smin(x, osso(q, V(0, .06, -.03), V(0, .1, -.032), .043, .044), .03)
        x = smin(x, smax(uovo(q, V(0, .012, .045), V(.054, .06, .152)), np.abs(q[:, 1] - .014) - .013, .006), .006); x = smax(x, .001 - q[:, 1], .004)
        for z in (.045, .062, .079): x = smin(x, osso(q, V(-.022, .1 - (z - .03) * .55, z), V(.022, .1 - (z - .03) * .55, z), .0035, .0035), .003)
        d = np.minimum(d, x)
    return d
def sciarpa(P):
    d = np.hypot(np.hypot(P[:, 0], P[:, 2] + .004) - .098, (P[:, 1] - 1.475) * .72) - .034; k = V(1, 1, 2.6)
    for a, b, r in ((V(.052, 1.44, .118), V(.058, 1.31, .19), .046), (V(.058, 1.31, .19), V(.066, 1.02, .196), .046), (V(-.034, 1.44, .118), V(-.044, 1.31, .188), .043), (V(-.044, 1.31, .188), V(-.054, 1.13, .192), .043)): d = smin(d, osso(P * k, a * k, b * k, r, r) * .55, .015)
    return d + np.sin(P[:, 1] * 60 + P[:, 0] * 22) * .0015

class Pezzo:
    def __init__(s): s.v, s.n, s.z, s.f, s.k = [], [], [], [], 0
    def add(s, f, lo, hi, h, zona):
        X, N, F = rete(f, lo, hi, h); z = np.full(len(X), ZONE[zona]) if isinstance(zona, str) else zona(X); s.v.append(X); s.n.append(N); s.z.append(z); s.f.append(F + s.k); s.k += len(X); return s
    def fine(s): return np.concatenate(s.v), np.concatenate(s.n), np.concatenate(s.z), np.concatenate(s.f)
def confini(mani): m = np.array(mani); return [min(-.3, m[:, 0].min() - .14), .72, -.24], [max(.3, m[:, 0].max() + .14), max(1.56, m[:, 1].max() + .16), max(.24, m[:, 2].max() + .16)]
def zonaTesta(X):
    y0 = 1.645; x = np.abs(X[:, 0]); lab = (((x / .0245) ** 2 + ((X[:, 1] - y0 + .064) / .0125) ** 2) < 1) & (X[:, 2] > .085); return np.where(lab, ZONE['labbra'], ZONE['pelle'])
def zonaCanta(X):
    y0 = 1.645; x = np.abs(X[:, 0]); y = X[:, 1] - y0 + .0725; e = (x / .0275) ** 2 + (y / .0185) ** 2; dentro = (((x / .021) ** 2 + (y / .0095) ** 2) < 1) & (X[:, 2] < .0905) & (X[:, 2] > .05); return np.where(dentro, ZONE['bocca'], np.where((e < 1) & (X[:, 2] > .083), ZONE['labbra'], ZONE['pelle']))

def scrivi(nome, pezzi):
    testo, corpo = {}, b''
    for k, (v, n, z, f) in pezzi.items():
        lungo = len(v) > 65535; blocco = np.round(np.clip(v / 2.2, -1, 1) * 32767).astype('<i2').tobytes(); blocco += b'\0' * (-len(blocco) % 4)
        blocco += np.concatenate([np.round(n * 127).astype('i1').astype('u1'), z[:, None].astype('u1')], 1).tobytes(); blocco += f.astype('<u4' if lungo else '<u2').tobytes(); blocco += b'\0' * (-len(blocco) % 4)
        testo[k] = [len(corpo), len(v), f.size, int(lungo)]; corpo += blocco
    t = json.dumps(testo).encode(); t += b' ' * (-len(t) % 4); open(nome, 'wb').write(np.uint32(len(t)).tobytes() + t + corpo); print(nome, {k: (a[1], a[2] // 3) for k, a in testo.items()}, (len(corpo) >> 10), 'KB', flush=True)

def vicine(nome, q, qt):  # il gruppo al 61, pezzi separati; qt = finezza del volto
    P = {}; T = ([-.12, 1.4, -.15], [.12, 1.78, .15])
    P['testa'] = Pezzo().add(lambda p: testa(p, False), *T, .0042 * qt, zonaTesta).fine(); P['canta'] = Pezzo().add(lambda p: testa(p, True), *T, .0042 * qt, zonaCanta).fine()
    P['capelli'] = Pezzo().add(capelli, [-.12, 1.52, -.15], [.12, 1.81, .12], .006 * q, 'capelli').fine()
    P['fascia'] = Pezzo().add(fascia, [-.14, 1.39, -.15], [.14, 1.67, .17], .0062 * qt, 'sciarpa').fine()
    P['calzoni'] = Pezzo().add(calzoni, [-.27, .02, -.2], [.27, 1.0, .2], .0145 * q, 'calzoni').add(scarpe, [-.27, -.02, -.16], [.27, .17, .28], .0085 * q, lambda X: np.where(X[:, 1] < .025, ZONE['suola'], ZONE['scarpe'])).fine()
    P['corti'] = Pezzo().add(lambda p: calzoni(p, True), [-.27, .4, -.2], [.27, 1.0, .2], .0145 * q, 'calzoni').add(gambe, [-.24, .04, -.15], [.24, .72, .15], .012 * q, lambda X: np.where(X[:, 1] < .4, ZONE['sciarpa'], ZONE['pelle'])).add(scarpe, [-.27, -.02, -.16], [.27, .17, .28], .0085 * q, lambda X: np.where(X[:, 1] < .025, ZONE['suola'], ZONE['scarpe'])).fine()
    for k, m in POSE.items():
        lo, hi = confini(m); P[k] = Pezzo().add(lambda p: maglia(p, m), lo, hi, .0125 * q, 'maglia').add(lambda p: nude(p, m), lo, hi, .0125 * q, 'pelle'); dita(P[k], m, k, .0044 * min(q, 1.7)); P[k] = P[k].fine()
    scrivi(nome, P)
def folla(nome, liv, fine):  # chi sta intorno: una figura intera per posa, a due distanze
    P = {}
    for sigla, h in liv:
        for k in ('giu', 'su', 'pugno'):
            m = [V(.285, 1.87, .12), V(-.285, 1.87, .12)] if k == 'su' else [V(.15, .97, .135), V(-.15, .97, .135)] if k == 'giu' else [V(.27, 1.95, .1), V(-.15, .97, .135)]; lo, hi = confini(m)
            parti = [(lambda p: maglia(p, m, True), lo, hi, h, 'maglia'), (lambda p: np.minimum(testa(p, False) - .001, 9), [-.14, 1.42, -.17], [.14, 1.8, .17], h * .62, 'pelle'), (capelli, [-.14, 1.48, -.17], [.14, 1.84, .16], h * .75, 'capelli'), (calzoni, [-.3, 0, -.24], [.3, 1, .24], h * 1.15, 'calzoni'), (scarpe, [-.3, -.05, -.2], [.3, .2, .32], h, 'scarpe'), (sciarpa, [-.2, .9, -.2], [.2, 1.6, .28], h * .8, 'sciarpa')]
            z = Pezzo(); [z.add(*a) for a in parti]
            for i, c in enumerate(m):  # chi ha le braccia basse tiene le mani in tasca
                if c[1] < 1.2: continue
                s = 1 if i == 0 else -1; _, go, _ = braccio(c, s); u = (c - go) / np.linalg.norm(c - go); z.add(lambda p: mano(p, c - u * .055, u, V(-s, 0, .2), c[1] > 1.4, s), c - .13, c + .13, h * .42, 'pelle')
            P[sigla + k] = z.fine()
    # chi ti passa accanto: corpo fine, la testa arriva da gruppo.bin. 'cinque' tiene la mano aperta verso chi sale
    h = fine
    for k in ('giu', 'su', 'pugno', 'cinque'):
        m = [V(.285, 1.87, .12), V(-.285, 1.87, .12)] if k == 'su' else [V(.15, .97, .135), V(-.15, .97, .135)] if k == 'giu' else [V(.27, 1.95, .1), V(-.15, .97, .135)] if k == 'pugno' else [V(.33, 1.4, .44), V(-.15, .97, .135)]; lo, hi = confini(m)
        z = Pezzo().add(lambda p: maglia(p, m, True), lo, hi, h, 'maglia').add(calzoni, [-.3, 0, -.24], [.3, 1, .24], h * 1.2, 'calzoni').add(scarpe, [-.3, -.05, -.2], [.3, .2, .32], h * .8, lambda X: np.where(X[:, 1] < .025, ZONE['suola'], ZONE['scarpe'])).add(sciarpa, [-.2, .9, -.2], [.2, 1.6, .28], h * .75, 'sciarpa')
        for i, c in enumerate(m):
            if c[1] < 1.2: continue
            s = 1 if i == 0 else -1; _, go, c = braccio(c, s); u = (c - go) / np.linalg.norm(c - go); polso = c - u * .055; aperta = k == 'cinque'
            z.add(lambda p: mano(p, polso, V(.05, .95, .12) if aperta else u, V(-.15, -.1, 1) if aperta else V(-s, 0, .2), not aperta, -s if aperta else s), c - .17, c + .17, h * .42, 'pelle')
        P['p' + k] = z.fine()
    P['berretto'] = Pezzo().add(berretto, [-.13, 1.62, -.16], [.13, 1.84, .14], h * .55, 'capelli').fine(); P['ciuffo'] = Pezzo().add(ciuffo, [-.13, 1.52, -.17], [.13, 1.84, .14], h * .5, 'capelli').fine()
    scrivi(nome, P)
def giocatori(nome, liv):  # chi gioca: braccia larghe e gambe dritte, a muoverle ci pensa src/giocatori.js
    P = {}; m = [V(.56, .98, .03), V(-.56, .98, .03)]; lo, hi = confini(m); suole = lambda X: np.where(X[:, 1] < .025, ZONE['suola'], ZONE['scarpe'])
    for k, h in liv:
        z = Pezzo().add(lambda p: maglia(p, m), lo, hi, h, 'maglia').add(lambda p: nude(p, m), lo, hi, h, 'pelle').add(lambda p: testa(p, False) - .001, [-.14, 1.42, -.17], [.14, 1.8, .17], h * .62, 'pelle').add(capelli, [-.14, 1.48, -.17], [.14, 1.84, .16], h * .75, 'capelli')
        z.add(lambda p: calzoni(p, True), [-.29, .4, -.22], [.29, 1.0, .22], h, 'calzoni').add(gambe, [-.26, .02, -.18], [.26, .74, .18], h * .85, lambda X: np.where(X[:, 1] < .42, ZONE['sciarpa'], ZONE['pelle'])).add(scarpe, [-.3, -.05, -.2], [.3, .2, .32], h * .8, suole)
        for i, c in enumerate(m):
            s = 1 if i == 0 else -1; _, go, c = braccio(c, s); u = (c - go) / np.linalg.norm(c - go); z.add(lambda p: mano(p, c - u * .055, u, V(-s, 0, .2), False, s), c - .15, c + .15, h * .5, 'pelle')
        P[k] = z.fine()
    scrivi(nome, P)
D = 'strumenti/grezzi/' # poi: node strumenti/snellisci.mjs
cosa = sys.argv[1] if len(sys.argv) > 1 else 'tutto'
if cosa in ('a', 'tutto'): vicine(D + 'gruppo.bin', 1.7, 1.3)
if cosa in ('b', 'tutto'): vicine(D + 'gruppo-tel.bin', 2.05, 1.8)
if cosa in ('c', 'tutto'): folla(D + 'folla.bin', (('v', .036), ('m', .062), ('l', .088)), .0165)
if cosa in ('d', 'tutto'): folla(D + 'folla-tel.bin', (('v', .045), ('m', .068), ('l', .092)), .022)
if cosa in ('e', 'tutto'): giocatori(D + 'giocatori.bin', (('v', .024), ('l', .05)))
