# Lo striscione vero di "Finche' vedrai" (Roma-Athletic 2-1, 6 marzo 2025): dalla foto del gruppo, raddrizzato e ripulito dalle teste davanti.
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
foto, out = sys.argv[1:3]; W, H, Z = 2048, 138, 2048 / 436.
i = Image.open(foto).convert('RGB').crop((50, 230, 520, 285)); i = i.resize((i.width * 8, i.height * 8), Image.LANCZOS); a = np.asarray(i, float)
U, V = np.meshgrid((np.arange(W * 2) + .5) / W / 2, (np.arange(H * 2) + .5) / H / 2); px = 66 + U * 436; py = 244.4 - 2.4 * U + V * (29 + 1.4 * U)
q = a[np.clip((py - 230) * 8, 0, a.shape[0] - 1).astype(int), np.clip((px - 50) * 8, 0, a.shape[1] - 1).astype(int)]
m = Image.fromarray(np.clip((q[..., 1] - 75) * 2.2, 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5)); d = ImageDraw.Draw(m); B = lambda x: (x - 66) * Z * 2; C = lambda y: y / 29.5 * H * 2
G, R = 255, 0
d.rectangle([0, 0, W * 2, 17], fill=G); d.rectangle([0, H * 2 - 12, W * 2, H * 2], fill=G); d.rectangle([0, 0, B(70.5), H * 2], fill=G)
d.rectangle([B(76.4), C(18.6), B(97), H * 2], fill=G); d.rectangle([B(70.7), C(15), B(76.4), C(27.6)], fill=R)   # gamba della F, dietro al tifoso in verde
d.rectangle([B(456), 0, W * 2, H * 2], fill=G)
for x in (460, 473.5, 487): d.rectangle([B(x), C(22.4), B(x + 8.6), C(27.8)], fill=R)
for x0, x1, y0 in ((251, 259, 17), (385.5, 393.5, 21.5), (369.6, 373.6, 0)): d.rectangle([B(x0), C(y0), B(x1), H * 2], fill=G)
d.polygon([(B(421), C(22.2)), (B(431.5), C(22.2)), (B(435), C(29.5)), (B(418), C(29.5))], fill=G); d.polygon([(B(423), C(2)), (B(429), C(2)), (B(446), C(27.8)), (B(436), C(27.8))], fill=R)   # gamba della A, dietro a una bandiera
m = np.asarray(m.filter(ImageFilter.GaussianBlur(2)), float) / 255; t = np.clip((m - .5) * 5 + .5, 0, 1)[..., None]
rng = np.random.default_rng(5); pieghe = 1 + .05 * np.sin(px * .55 + np.sin(py * .4) * 1.5) + .035 * np.sin(px * 1.7 + py * .3) + rng.normal(0, .012, px.shape); ombra = (.86 + .16 * (1 - V)) * pieghe
o = (t * np.array([236, 184, 34]) + (1 - t) * np.array([134, 24, 44])) * ombra[..., None]
Image.fromarray(np.clip(o, 0, 255).astype('uint8')).resize((W, H), Image.LANCZOS).save(out, quality=88, method=5)
