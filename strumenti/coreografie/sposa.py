# "Sei tu l'unica mia sposa" (Roma-Lazio 1-0, 6 aprile 2024): lupa da una foto, ASR da un'altra, striscione da una terza.
# Per ogni foto si trova da dove e' stata scattata, poi si riporta ogni punto della curva al suo posto.
import sys, numpy as np
from PIL import Image, ImageFilter, ImageDraw
from lati import cuci, liscia, H, W, K
A, OUT = sys.argv[1:3]; G = np.pi / 180
rag = lambda f: np.where(f < 40, 54.4 + (f - 1) * .71, 83 + (f - 41) * .68); quo = lambda f: np.where(f < 40, 2 + (f - 1) * .33, 15.3 + (f - 41) * .4)
def vedi(p, g, r, y):
    cx, cy, cz, yaw, pit, lf = p[:6]; X, Y, Z = r * np.sin(g) - cx, y - cy, 44.5 + r * np.cos(g) - cz
    a, b = X * np.cos(yaw) - Z * np.sin(yaw), X * np.sin(yaw) + Z * np.cos(yaw); d = b * np.cos(pit) + Y * np.sin(pit); e = Y * np.cos(pit) - b * np.sin(pit); f = np.exp(lf)
    d = np.where(d > 1, d, np.nan); return f * a / d, -f * e / d
def trova(foto, p0):
    w, h = foto['dim']; gg = np.linspace(-62, 62, 249) * G
    def err(p):
        e = []
        for linea, f, su in ((foto['cima'], 75, 1.9), (foto['fondo'], 1, 1.3)):
            u, v = vedi(p, gg, float(rag(np.array(f))), float(quo(np.array(f))) + su); q = np.array(linea, float); ok = np.isfinite(u)
            if ok.sum() < 20 or np.any(np.diff(u[ok]) <= 0): return np.full(foto['n'], 400.)
            e += list((np.interp(q[:, 0], u[ok] + w / 2, v[ok] + h / 2) - q[:, 1]))
        for (x, y), s in zip(foto['tab'], (-1, 1)):
            g = np.arctan2(7.3 * s, 97.1); u, v = vedi(p, g, 97.4, p[6]); e += [(u + w / 2 - x), (v + h / 2 - y) * .5]
        for g, f, x, y in foto.get('punti', []): u, v = vedi(p, g * G, float(rag(np.array(f))), float(quo(np.array(f))) + 1.3); e += [(u + w / 2 - x), v + h / 2 - y]
        return np.nan_to_num(np.array(e), nan=400.) / (w / 1000)
    foto['n'] = len(foto['cima']) + len(foto['fondo']) + 4 + 2 * len(foto.get('punti', []))
    meglio = None; rng = np.random.default_rng(3)
    for giro in range(24):   # minimi quadrati smorzati, da partenze diverse
        p = np.array(p0, float) + rng.normal(0, 1, 7) * [12, 3, 12, .12, .04, .2, 1.5] * (giro > 0); lam = 1e-1; e = err(p)
        for _ in range(90):
            J = np.stack([(err(p + d) - e) / 1e-4 for d in np.eye(7) * 1e-4], 1); M = J.T @ J
            q = p - np.linalg.solve(M + lam * np.diag(np.diag(M) + 1e-6), J.T @ e); eq = err(q)
            if (eq ** 2).sum() < (e ** 2).sum(): p, e, lam = q, eq, lam / 3
            else: lam = min(lam * 3, 1e7)
        if meglio is None or (e ** 2).sum() < meglio[0]: meglio = ((e ** 2).sum(), p, e)
    print('posto', np.round(meglio[1], 2), 'errori', np.round(meglio[2], 1)); return meglio[1]
def camp(a, X, Y):
    h, w = a.shape[:2]; X = np.clip(np.nan_to_num(X), 0, w - 1.01); Y = np.clip(np.nan_to_num(Y), 0, h - 1.01); x = X.astype(int); y = Y.astype(int); fx = (X - x)[..., None]; fy = (Y - y)[..., None]
    return a[y, x] * (1 - fx) * (1 - fy) + a[y, x + 1] * fx * (1 - fy) + a[y + 1, x] * (1 - fx) * fy + a[y + 1, x + 1] * fx * fy
LUPA = dict(f='k19', dim=(2048, 1536), cima=[(20, 680), (300, 692), (560, 705), (840, 718), (1060, 722), (1380, 726), (1850, 738), (2030, 708)], fondo=[(180, 1100), (300, 1100), (560, 1112), (770, 1120), (1100, 1142), (1410, 1160)], tab=[(1408, 850), (1742, 850)])
ASR = dict(f='w24', dim=(1080, 730), cima=[(20, 432), (172, 454), (402, 477), (600, 486), (700, 485), (800, 482), (900, 478), (1000, 471), (1070, 464)], fondo=[(300, 588), (500, 597), (650, 598), (800, 597), (950, 592)], tab=[(465, 519), (571, 519)])
g = ((np.arange(W) + .5) / W - .5) * 124 * G; v = 1 - (np.arange(H) + .5) / H; alt = 2 + v * 26.9
fi = np.arange(1, 76); fi = fi[(fi < 39) | (fi > 40)]; ff = np.interp(alt, quo(fi), fi); R = np.interp(alt, quo(fi), rag(fi)); GG, RR = np.meshgrid(g, R); AA = np.repeat(alt[:, None], W, 1) + 1.7
pezzi = []
for d, p0 in ((LUPA, [35, 9, 0, -.25, .12, 7.4, 21]), (ASR, [-20, 3, -10, .1, .05, 6.6, 21])):
    im = Image.open(f"{A}/{d['f']}.jpg").convert('RGB'); assert im.size == d['dim']; p = trova(d, p0); u, w = vedi(p, GG, RR, AA); u += im.width / 2; w += im.height / 2
    a = np.asarray(im.filter(ImageFilter.UnsharpMask(1.5, 80, 2)), float); o = camp(a, u, w); dn = (u > 1) & (u < im.width - 2) & (w > 1) & (w < im.height - 2); lo, hi = np.percentile(o[dn].max(1)[::50], [2, 99.3]); o = np.clip((o - lo * .6) / (hi - lo * .6), 0, 1) ** (1 / 1.12); m = o.mean(2, keepdims=True); pezzi.append((np.clip(m + (o - m) * 1.15, 0, 1) * 255, dn))
    Image.fromarray(np.where(dn[..., None], pezzi[-1][0], 0).astype('uint8')).save(f"{OUT}/pz-{d['f']}.png")
# confine fra giallo e bordeaux nelle due foto stese (in 1800 x 300): la lupa si riallarga in basso finche' combacia con quello visto di fronte
y3 = (np.arange(H) + .5) / H * 300; S6 = W / 1800
b1 = np.interp(y3, [0, 90, 150, 200, 250, 300], [880, 872, 835, 790, 735, 690]) * S6; b2 = np.interp(y3, [0, 90, 150, 200, 250, 300], [884, 890, 895, 900, 905, 910]) * S6
X = np.arange(W)[None].repeat(H, 0).astype(float); Yv = np.arange(H)[:, None].repeat(W, 1).astype(float)
sx = X * (b1 / b2)[:, None]; lupa = camp(pezzi[0][0], sx, Yv); dl = camp(pezzi[0][1][..., None].astype(float), sx, Yv)[..., 0] > .99
t = np.clip((X - b2[:, None]) / 14 + .5, 0, 1); asr = pezzi[1][0]; asr = np.clip(asr * lupa[dl].mean() / asr[pezzi[1][1]].mean() * .94, 0, 255)
o = lupa * (1 - t[..., None]) + asr * t[..., None]; dn = np.where(t < .5, dl, pezzi[1][1])
# tabellone: buco vero, come nelle altre
FF = np.repeat(ff[:, None], W, 1); al = np.where((FF > 50) & (np.abs(GG) / G < 5.9 + (FF - 50) / 25 * 3), 0, 255)
# lati e angoli mancanti: cuciti con la stoffa delle foto
src = np.where(dn[..., None], o, 0).astype(np.float32); o = src.copy(); rng = np.random.default_rng(61); XX = np.arange(W)[None]
def bordo(lato):
    b = np.array([(np.argmax(r) if lato == 0 else W - 1 - np.argmax(r[::-1])) for r in dn]); return np.convolve(np.pad(b, 6, mode='edge'), np.ones(13) / 13, 'valid')[:, None]
b0 = bordo(0); pieno = XX >= np.where(b0 > 2, b0 + 14, 0)
if not pieno.all(): cuci(o, pieno, [(150, 300, .3, .62), (170, 330, .03, .4)], .5, 0, rng, src)
b9 = bordo(1); pieno = XX <= np.where(b9 < W - 3, b9 - 14, W)
if not pieno.all(): cuci(o, pieno, [(822, 850, .3, .52), (470, 520, .45, .8)], .8, 1, rng, src)
# striscione
st = np.asarray(Image.open(f'{A}/w32.jpg').convert('RGB'), float); w, h = 1400, 68; U, V = np.meshgrid((np.arange(w * 2) + .5) / w / 2, (np.arange(h * 2) + .5) / h / 2); px = 194 + U * 1268
su = np.interp(px, [193, 500, 800, 1100, 1250, 1464], [937, 955, 991, 1034, 1062, 1113]); giu = np.interp(px, [193, 500, 800, 1100, 1400, 1464], [1017, 1046, 1078, 1121, 1186, 1199])
tl = camp(st, px, su + V * (giu - su)); tl = np.clip((tl - 45) * 1.35, 0, 250); tl = np.asarray(Image.fromarray(tl.astype('uint8')).resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 90, 1)), float)
x0, y0 = W // 2 - w // 2, H - h - 6; o[y0:y0 + h, x0:x0 + w] = tl
Image.fromarray(np.dstack([np.clip(o, 0, 255), al]).astype('uint8'), 'RGBA').save(f'{OUT}/dopo/2024-apr.webp', quality=80, method=4, exact=True)
