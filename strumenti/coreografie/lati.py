# Continua ogni coreografia fino ai bordi della curva: dove finisce la foto si cuciono pezzi della foto stessa
# (stessa altezza, stessi cartoncini, stessa luce), senza stirarla e senza tagliare il disegno.
# uso: python -I lati.py <cartella foto> <cartella uscita> [nome...]   Misure in millesimi di 900 px di larghezza, v dall'alto.
import sys, numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
W, H, K = 3072, 512, 3072 / 900
# s, d = dove finisce la parte buona a sinistra e a destra: (v, x). da = da dove prendere la stoffa: (x0, x1, v0, v1). dv = quanto puo' cambiare d'altezza
D = {
 '1994': dict(s=[(0, 312), (1, 262)], d=[(0, 600), (.8, 625), (1, 645)], das=[(300, 385, 0, .5), (275, 330, .5, .8)], dad=[(515, 605, .1, .8)], dv=.6),
 '1999': dict(s=[(0, 186), (1, 112)], d=[(0, 738), (1, 818)], das=[(180, 234, .02, .6), (135, 232, .5, .88)], dad=[(674, 738, .02, .6), (674, 790, .5, .88)], dv=.15),
 '2010': dict(s=[(0, 245), (.55, 175), (.8, 105), (1, 70)], d=[(0, 688), (.6, 742), (1, 742)], das=[(240, 340, .03, .5), (150, 250, .45, .84)], dad=[(560, 688, .05, .55), (660, 742, .5, .86)], dv=.3),
 '2013': dict(s=[(0, 250), (1, 184)], d=[(0, 640), (.5, 672), (1, 695)], das=[(235, 330, .2, .56)], dad=[(585, 640, .4, .62), (640, 668, .15, .42)], dv=.5),
 '2014': dict(s=[(0, 178), (.8, 146), (1, 135)], d=[(0, 745), (.5, 780), (.8, 808), (1, 812)], das=[(180, 290, .05, .74)], dad=[(180, 290, .05, .74), (640, 775, .5, .76)], dv=.35),
 '2015': dict(s=[(0, 236), (1, 214)], d=[(0, 555), (1, 655)], das=[(520, 575, .05, .42), (232, 246, 0, 1), (560, 640, .66, .9)], dad=[(520, 575, .05, .42), (232, 246, 0, 1), (560, 640, .66, .9)], dv=.12),
 '2017': dict(s=[(0, 296), (.5, 272), (1, 250)], d=[(0, 696), (.5, 712), (1, 765)], das=[(596, 636, .06, .5), (270, 480, .52, .84)], dad=[(596, 636, .06, .5), (500, 740, .52, .84)], dv=.2),
 '2020': dict(s=[(0, 216), (.6, 168), (.84, 118), (1, 112)], d=[(0, 668), (.5, 738), (.84, 850), (1, 852)], das=[(215, 360, .05, .5), (150, 350, .5, .83)], dad=[(590, 670, .05, .45), (610, 730, .45, .83)], dv=.25),
 '2024': dict(s=[(0, 254), (1, 218)], d=[(0, 610), (.5, 630), (1, 670)], das=[(250, 330, .05, .6), (225, 280, .5, .9)], dad=[(250, 330, .05, .6), (225, 280, .5, .9)], dv=.25),
 '2025-apr': dict(s=[(0, 242), (1, 218)], d=[(0, 640), (1, 662)], das=[(236, 250, 0, 1), (340, 380, .05, .5), (235, 262, .5, .95)], dad=[(516, 540, .05, .5), (640, 655, .1, .95), (235, 262, .55, .95)], dv=.12),
 '2025-gen': dict(s=[(0, 258), (.5, 240), (.7, 250), (1, 275)], d=[(0, 638), (.5, 645), (1, 662)], das=[(530, 548, .02, .4), (629, 648, .05, .42), (638, 656, .55, .92)], dad=[(530, 548, .02, .4), (629, 648, .05, .42), (638, 656, .55, .92)], dv=.7),
 '2025-set': dict(s=[(0, 142), (.4, 140), (.65, 143), (1, 160)], d=[(0, 745), (.4, 770), (.6, 748), (1, 738)], das=[(690, 765, .1, .42), (738, 762, .42, .6)], dad=[(690, 765, .1, .42), (738, 762, .42, .6)], dv=1.2),
 '2026': dict(s=[(0, 96), (.6, 92), (1, 108)], d=[(0, 803), (1, 803)], das=[(248, 280, 0, 1), (628, 660, 0, 1)], dad=[(248, 280, 0, 1), (628, 660, 0, 1)], dv=.15),
}
P, PASSO = 60, 42
def liscia(m, n):  # media mobile su due assi
    for ax in (0, 1):
        c = np.cumsum(np.pad(m, [(n + 1, n) if a == ax else (0, 0) for a in (0, 1)], mode='edge'), ax)
        m = (np.take(c, range(2 * n + 1, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - 2 * n - 1), ax)) / (2 * n + 1)
    return m
def cuci(o, pieno, fonti, dv, lato, rng, src):
    # colonne dalla foto verso l'esterno
    usati = []; xs = np.where(~pieno)[1]; x0, x1 = xs.min(), xs.max() + 1
    colonne = range(x1 - P, x0 - PASSO, -PASSO) if lato == 0 else range(x0, x1 - P + PASSO, PASSO)
    for cx in colonne:
        cx = min(max(cx, 0), W - P)
        for y in list(range(0, H - P, PASSO)) + [H - P]:
            m = pieno[y:y + P, cx:cx + P]
            if m.all(): continue
            N, g = 260, 4   # candidati, confrontati su un punto ogni quattro: stesso risultato, molto piu' svelto
            f = np.array(fonti)[rng.integers(len(fonti), size=N)]
            sx = np.minimum((f[:, 0] * K).astype(int) + (rng.random(N) * (np.maximum(0, (f[:, 1] - f[:, 0]) * K - P) + 1)).astype(int), W - P)
            sy = np.minimum((f[:, 2] * H).astype(int) + (rng.random(N) * (np.maximum(0, (f[:, 3] - f[:, 2]) * H - P) + 1)).astype(int), H - P)
            dist = abs(sy - y) / H; s = np.zeros(N); r = np.arange(0, P, g); mm = m[::g, ::g]
            if mm.any():
                q = src[(sy[:, None] + r)[:, :, None], (sx[:, None] + r)[:, None, :]][:, mm]; e = q - o[y:y + P, cx:cx + P][::g, ::g][mm]
                s = np.sqrt((e ** 2).mean((1, 2))) + 18 * abs(e.mean((1, 2))) / 40
            s = s + 90 * np.maximum(0, dist - dv / 2) + 14 * dist
            for vx, vy in usati[-14:]: s = s + 25 * ((abs(sx - vx) < 30) & (abs(sy - vy) < 30))   # non lo stesso pezzo due volte vicine
            i = np.argsort(s)[rng.integers(4)]; sx, sy = int(sx[i]), int(sy[i]); usati.append((sx, sy))
            q = src[sy:sy + P, sx:sx + P].copy()
            if rng.random() < .5 and not m.any(): q = q[:, ::-1]
            if m.any(): q *= np.clip((o[y:y + P, cx:cx + P][m].mean() + 20) / (q[m].mean() + 20), .86, 1.14)
            w = np.clip(1.15 - liscia(m.astype(float), 5) * 1.25, 0, 1); w[~m] = 1
            o[y:y + P, cx:cx + P] = o[y:y + P, cx:cx + P] * (1 - w[..., None]) + q * w[..., None]; pieno[y:y + P, cx:cx + P] = True
def fai(a):
    n, dentro, fuori = a; d = D[n]; im = np.asarray(Image.open(f'{dentro}/{n}.webp').convert('RGBA'), np.float32); o = im[..., :3].copy(); al = im[..., 3]; src = o.copy(); rng = np.random.default_rng(61)
    v = (np.arange(H) + .5) / H; X = np.arange(W)[None, :]
    riga = lambda p: np.interp(v, [q[0] for q in p], [q[1] * K for q in p])[:, None]
    ond = np.interp(np.arange(H), np.arange(0, H + 24, 12), rng.normal(0, 7, H // 12 + 2 + (H % 12 > 0)))[:H, None]  # taglio irregolare: niente riga dritta
    for lato, (taglio, da) in enumerate(((d['s'], d['das']), (d['d'], d['dad']))):
        pieno = (X >= riga(taglio) + ond) if lato == 0 else (X <= riga(taglio) + ond); cuci(o, pieno, da, d['dv'], lato, rng, src)
    al = np.where(al < 20, 0, 255)
    Image.fromarray(np.dstack([np.clip(o, 0, 255), al]).astype('uint8'), 'RGBA').save(f'{fuori}/{n}.webp', quality=80, method=4, exact=True); return n
if __name__ == '__main__':
    dentro, fuori = sys.argv[1:3]; chi = sys.argv[3:] or list(D)
    with ProcessPoolExecutor(4) as p:
        for n in p.map(fai, [(n, dentro, fuori) for n in chi]): print(n, flush=True)
