# Una immagine sola per persona: corpo a sinistra, testa a destra. In quella dei rilievi il blu dice dov'e' la stoffa da colorare.
import sys,os,glob
from PIL import Image
S,T,OUT=sys.argv[1:4]
f=lambda n,k:glob.glob(f'{S}/{n}/*{k}.tga')
for n in sys.argv[4:]:
  corpo=Image.open(f'{T}/{n}_corpo.png');testa=Image.open(f(n,'head_color')[0]).convert('RGB').resize((1024,1024),Image.LANCZOS);st=Image.open(f'{T}/{n}_stoffa.png')
  A=Image.new('RGB',(2048,1024));A.paste(corpo,(0,0));A.paste(testa,(1024,0));N=Image.new('RGB',(2048,1024))
  for j,k in enumerate(('body_normal','head_normal')):
    r,g,b=Image.open(f(n,k)[0]).convert('RGB').resize((1024,1024),Image.LANCZOS).split();N.paste(Image.merge('RGB',(r,g,st if j==0 else Image.new('L',(1024,1024)))),(j*1024,0))
  s=n.replace('_Adult_','').replace('Female','d').replace('Male','u').lower()
  for suf,la,ln,q in(('',2048,1536,80),('-tel',1280,768,76)):
    A.resize((la,la//2),Image.LANCZOS).save(f'{OUT}/{s}{suf}.webp',quality=q,method=6);N.resize((ln,ln//2),Image.LANCZOS).save(f'{OUT}/{s}-r{suf}.webp',quality=q-4,method=6)
  o=f(n,'opacity_color')
  if o:Image.open(o[0]).resize((512,512),Image.LANCZOS).save(f'{OUT}/{s}-c.webp',quality=80,alpha_quality=70,method=6)
