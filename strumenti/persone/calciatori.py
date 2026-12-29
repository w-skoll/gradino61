# L'immagine dei calciatori: a sinistra il corpo con la divisa resa neutra (il colore lo mette src/calciatori.js), attorno otto volti.
# Stoffa grigia con le pieghe prese dai rilievi; dove tende al rosso e' profilo. Nei rilievi il blu dice dov'e' la stoffa.
# uso: python -I calciatori.py <cartella rocketbox> <cartella dei .json> <uscita> <volti...>
import sys, glob, json, numpy as np
from PIL import Image, ImageFilter
S, D, OUT = sys.argv[1:4]; volti = sys.argv[4:]
BUSTO = 'Sports_Male_02'
f = lambda n, k: glob.glob(f'{S}/{n}/*{k}.tga')[0]
apri = lambda n, k, r: Image.open(f(n, k)).convert('RGB').resize((r, r), Image.LANCZOS)
A = np.asarray(apri(BUSTO, 'body_color', 1024), np.float32) / 255; Nm = apri(BUSTO, 'body_normal', 1024); N = np.asarray(Nm, np.float32) / 255 * 2 - 1
Y, X = np.mgrid[:1024, :1024]; X = np.minimum(X, 1023 - X)  # e' simmetrica
stoffa = (Y < 210) | ((X > 262) & (Y < 640)) | ((Y > 322) & (Y < 566) & (X < 300)) | ((X > 332) & (Y < 870))
sfoca = lambda m, s: np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(s)), np.float32) / 255
r, g, b = A[..., 0], A[..., 1], A[..., 2]
profilo = sfoca((r > .4) & (r > g * 2.2) & ~((Y > 600) & (Y < 700) & (X > 400)), 1.2) * stoffa
piega = np.clip(1 + .62 * N[..., 1] + .16 * N[..., 0], .45, 1.6) * np.clip(N[..., 2], .55, 1)
trama = 1 + np.random.default_rng(61).normal(0, .025, piega.shape)
grigio = np.clip(.2 * piega * trama, 0, 1) ** (1 / 2.2); k = sfoca(stoffa, .8)[..., None]
nuovo = np.stack([grigio, grigio * (1 - .8 * profilo), grigio * (1 - .8 * profilo)], -1)
corpo = Image.fromarray((np.clip(A * (1 - k) + nuovo * k, 0, 1) * 255).astype('uint8'))
lin = lambda a: (a.reshape(-1, 3) ** 2.2)
pelle = np.median(lin(A[700:860, 60:200]), 0)
C = Image.new('RGB', (2048, 1536)); C.paste(corpo, (0, 0)); R = Image.new('RGB', (2048, 1536), (128, 128, 0))
u, v, _ = Nm.split(); R.paste(Image.merge('RGB', (u, v, Image.fromarray((k[..., 0] * 255).astype('uint8')))), (0, 0))
celle = [(1024, 0), (1536, 0), (1024, 512), (1536, 512), (0, 1024), (512, 1024), (1024, 1024), (1536, 1024)]; toni = {}
for n, c in zip(volti, celle):
    t = apri(n, 'head_color', 512); C.paste(t, c); a, z, _ = apri(n, 'head_normal', 512).split(); R.paste(Image.merge('RGB', (a, z, Image.new('L', (512, 512)))), c)
    T = np.asarray(t, np.float32) / 255; toni[n] = [round(float(x), 3) for x in np.median(lin(T[290:320, 226:286]), 0) / pelle]  # la gola: e' li' che il volto incontra il corpo
for s, l, q in (('', 2048, 80), ('-tel', 1024, 78)):
    C.resize((l, l * 3 // 4), Image.LANCZOS).save(f'{OUT}/calciatori{s}.webp', quality=q, method=6)
    R.resize((l * 3 // 4, l * 9 // 16), Image.LANCZOS).save(f'{OUT}/calciatori-r{s}.webp', quality=q - 6, method=6)
json.dump({'celle': celle[:len(volti)], 'toni': toni}, open(f'{D}/calciatori-toni.json', 'w')); print(toni)
