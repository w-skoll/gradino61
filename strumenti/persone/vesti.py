# Rende neutra (grigia) la stoffa di maglie e giacche tenendo pieghe e cuciture della foto: il colore lo sceglie poi il sito. La zona di ogni punto viene dalle ossa che lo muovono.
import sys,os,glob,json,re
import numpy as np
from PIL import Image,ImageFilter
S,OUT=sys.argv[1:3]; chi=sys.argv[3:]
NERO,BORD,GRIG=(.021,.021,.025),(.155,.012,.032),(.05,.05,.058)  # colori a schermo (sRGB lineare circa)
# nome: (colore busto, colore maniche o None, forza delle pieghe, quanto sono liscie le scritte da togliere)
ABITI={'Male_Adult_04':(NERO,None,.9,0),'Male_Adult_05':(NERO,BORD,.9,0),'Male_Adult_06':(BORD,None,.9,0),'Male_Adult_07':(NERO,None,.9,0),'Male_Adult_08':(NERO,None,1,0),'Male_Adult_09':(NERO,None,.8,1),
'Male_Adult_10':(BORD,None,.9,0),'Male_Adult_11':(NERO,None,1,0),'Male_Adult_12':(NERO,None,.9,0),'Male_Adult_13':(NERO,None,.8,2),'Male_Adult_14':(NERO,None,1,0),'Male_Adult_16':(NERO,None,.8,1),
'Male_Adult_17':(NERO,BORD,.8,2),'Male_Adult_18':(GRIG,None,1,0),'Male_Adult_20':(NERO,None,1,0),'Female_Adult_01':(NERO,None,.9,0),'Female_Adult_07':(NERO,None,.9,0),'Female_Adult_12':(NERO,None,.8,2),'Female_Adult_13':(NERO,None,.9,0),'Female_Adult_17':(BORD,None,1,0)}
R=1024
def blur(a,s): # sfocatura che non mischia zone diverse
  return np.asarray(Image.fromarray(a.astype(np.float32),'F').filter(ImageFilter.GaussianBlur(s))) if False else gb(a,s)
def gb(a,s):
  r=int(s*2.5);k=np.exp(-np.arange(-r,r+1)**2/(2*s*s));k/=k.sum()
  f=lambda v:np.convolve(np.pad(v,r,'edge'),k,'valid')
  return np.apply_along_axis(f,0,np.apply_along_axis(f,1,a))
def mappa(d,mi): # per ogni pixel: osso dominante
  uv=np.array(d['uv']).reshape(-1,2);si=np.array(d['si']).reshape(-1,4);T=np.array(d['tri'][mi]).reshape(-1,3);U=np.stack([uv[:,0]%1.0001,1-uv[:,1]%1.0001],1)*R
  o=np.full((R,R),-1,np.int16);iso=np.full((R,R),-1,np.int32)
  # isole: triangoli che si toccano sulla texture
  chi={};pad=list(range(len(uv)))
  def tr(a):
    while pad[a]!=a:pad[a]=pad[pad[a]];a=pad[a]
    return a
  for q,u in enumerate(np.round(U,1)):
    k=(u[0],u[1]);chi.setdefault(k,q);pad[tr(q)]=tr(chi[k])
  for a,b,c in T:pad[tr(a)]=tr(b);pad[tr(b)]=tr(c)
  for t in T:
    p=U[t];x0,y0=np.floor(p.min(0)-1.5).astype(int);x1,y1=np.ceil(p.max(0)+1.5).astype(int);x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,R),min(y1,R)
    if x1<=x0 or y1<=y0 or x1-x0>500:continue
    X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5);a,b,c=p;D=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
    if abs(D)<1e-9:continue
    l=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/D;m=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/D;n=1-l-m;e=-.06;k=(l>e)&(m>e)&(n>e)
    v=np.where((l>=m)&(l>=n),0,np.where(m>=n,1,2));o[y0:y1,x0:x1][k]=si[t[v[k]],0];iso[y0:y1,x0:x1][k]=tr(t[0])
  return o,iso
for n in chi:
  d=json.load(open(f'{S}/banco/dati/{n}.json'));mi=d['mats'].index('body');nomi=[b['n'] for b in d['scheletro']]
  f=lambda k:glob.glob(f'{S}/rocketbox/{n}/*{k}.tga')[0]
  A=np.asarray(Image.open(f('body_color')).convert('RGB').resize((R,R),Image.LANCZOS)).astype(np.float32)/255
  Z,I=mappa(d,mi);tipo=lambda r:np.array([bool(re.search(r,x)) for x in nomi]+[False])[Z]
  busto=tipo(r'Spine|Neck|Pelvis|Clavicle|Head');braccia=tipo(r'UpperArm|Forearm');mani=tipo(r'Hand|Finger')
  L=(A**2.2)@np.array([.21,.72,.07])
  # pelle: tinta delle mani
  m=mani&(L>.02);pc=np.median(A[m],0) if m.any() else np.array([.8,.6,.5]);cr=lambda a:np.stack([a[...,0]/(a.sum(-1)+.02),a[...,2]/(a.sum(-1)+.02)],-1)
  dist=np.abs(cr(A)-cr(pc)).sum(-1);chiaro=L/(pc**2.2@np.array([.21,.72,.07]))
  pelle=(dist<.085)&(chiaro>.3)&(chiaro<2.6);pelle=gb(pelle.astype(float),3)>.5
  C,M,forza,liscia=ABITI[n];gambe=tipo(r'Thigh|Calf|Foot|Toe');stoffa=np.zeros((R,R),bool);man=np.zeros((R,R),bool)
  for i in np.unique(I[I>=0]):
    q=I==i;tot=q.sum()
    if (gambe&q).sum()>.3*tot or (mani&q).sum()>.35*tot:continue
    if n!='Female_Adult_01' and (pelle&q).sum()>.6*tot and (braccia&q).sum()>.4*tot:continue
    if n=='Female_Adult_01' and (braccia&q).sum()>.6*tot and np.median(A[q][:,2])<np.median(A[q][:,1]):continue
    stoffa|=q&~(pelle&(dist<.05)&busto) if n.startswith('Fem') and n!='Female_Adult_01' else q
    if (braccia&q).sum()>.6*tot:man|=q
  # anche il margine attorno ai pezzi, altrimenti da lontano spunta il colore vecchio
  F=Z>=0
  for _ in range(30):
    for ax,sh in((0,1),(0,-1),(1,1),(1,-1)):
      g=np.roll(F,sh,ax);nu=g&~F;stoffa|=nu&np.roll(stoffa,sh,ax);man|=nu&np.roll(man,sh,ax);F|=nu
  braccia=man
  w=stoffa.astype(float)+1e-4;s=[26,14,7][liscia];lg=np.log(L+.012);base=gb(lg*w,s)/gb(w,s);det=np.clip(np.exp((lg-base)*forza*[1,.8,.4][liscia]),.45,1.75)
  # pieghe dalla mappa dei rilievi, per dove la foto non aiuta
  Nn=np.asarray(Image.open(f('body_normal')).convert('RGB').resize((R,R),Image.LANCZOS)).astype(np.float32)/255*2-1;det=det*np.clip(1+.55*(Nn[...,1])+.12*Nn[...,0],.5,1.6)
  nuovo=np.repeat(np.clip(.2*det[...,None],0,1)**(1/2.2),3,-1);k=gb(stoffa.astype(float),1.1)[...,None];Bf=A*(1-k)+nuovo*k
  Image.fromarray((np.clip(Bf,0,1)*255).astype(np.uint8)).save(f'{OUT}/{n}_corpo.png');Image.fromarray((np.clip(k[...,0],0,1)*255).astype(np.uint8)).save(f'{OUT}/{n}_stoffa.png')
  print(n,'stoffa',round(stoffa.mean(),2),'pelle',round(pelle.mean(),2),flush=True)
