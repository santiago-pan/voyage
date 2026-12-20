"""Generate Voyage's original sky and planet textures from seeded noise."""
import numpy as np
from PIL import Image
from math import pi
import json
library=json.load(open('src/catalog.json'))
def clamp(x):return np.clip(x,0,1)
def render(i,hero=False):
 rng=np.random.default_rng(i+1967)
 w,h=(2560,1200) if hero else (880,530)
 y,x=np.mgrid[:h,:w].astype(np.float32)/h
 noise=rng.random((512,512),dtype=np.float32)
 def n(x,y):
  a=x.astype(np.int32);b=y.astype(np.int32);u=x-a;v=y-b
  u=u*u*(3-2*u);v=v*v*(3-2*v)
  return ((1-v)*((1-u)*noise[b%512,a%512]+u*noise[b%512,(a+1)%512])+v*((1-u)*noise[(b+1)%512,a%512]+u*noise[(b+1)%512,(a+1)%512])).astype('f')
 def fb(x,y,k=7):
  x=x+61;y=y+62
  z=0
  for b in range(k):
   z=z+(n(x,y)-.5)*.57**b
   x,y=x*1.94-y*.78,x*.78+y*1.94
  return z
 def color(a):return np.array(a,dtype='f')
 def tint(v,c):return v[...,None]*color(c)
 palettes=[([41,112,133],[255,198,144]),([49,69,178],[155,202,255]),([106,57,152],[255,166,218]),([159,58,33],[255,188,109]),([42,77,145],[111,248,218]),([152,86,39],[255,210,151]),([68,86,149],[238,143,214])]
 cold,warm=palettes[i%7] if not hero else ([75,66,156],[255,172,129])
 if not hero and i>=17:
  rgb=[list(bytes.fromhex(c[1:])) for c in library[i]['colors']]
  cold=np.array(rgb[1])*.79;warm=np.array(rgb[0])*.65+np.array(rgb[2])*.35
 cx,cy,r=(1.54,.47,.284) if hero else [(.81,.52,.28),(1.06,.53,.33),(.68,.53,.19),(.94,.49,.29),(.84,.5,.18)][i%5]
 if not hero and i==23:
  cx,cy,r=.54,.68,.235
  cold,warm=[26,81,110],[132,242,219]
 if not hero and i==24:
  cold,warm=[53,108,155],[243,187,154]
 if not hero and i==26:
  cold,warm=[32,69,159],[226,143,194]
 X=x-cx;Y=y-cy
 a=fb(x*3,y*3);b=fb(6*x+1.5*a,6*y+a+12);c=fb(x*13+2*b,y*13+2*a)
 cloud=Y+.46*X+.32*a+.08*b+.04*c
 if not hero and i in (23,24,26):
  cloud=cloud-.82*X
 dust=np.exp(-abs(cloud)*6.5)
 im=color([5,6,16])+tint((.16+1.45*dust)*clamp(.65+a+b*.6+c*.31)**1.55,cold)
 im+=tint(np.exp(-abs(cloud-.02)*20)*clamp(b+.48+c*.25)**2,warm)
 im+=tint(np.exp(-((X+.24)**2+(Y+.1)**2)*7)*(.48+b*.38),cold)
 if hero:im*=.44+.56*clamp(x-.24)[...,None]
 for count,size in [(w*5,1),(w*2,2)]:
  xx=rng.integers(0,w,count);yy=rng.integers(0,h,count)
  light=(rng.random(count)**4*.93+.07)*(.34+dust[yy,xx]*.8)
  for dy in range(size):
   im[yy-dy,xx,:]+=light[:,None]*color([200,207,255])
 for j in range(w//9):
  xx=rng.integers(25,w-25);yy=rng.integers(25,h-25)
  m,l=np.mgrid[-23:24,-23:24];d=m*m+l*l
  s=(rng.random()**5+.17)*(1 if hero else .57)
  im[yy-23:yy+24,xx-23:xx+24]+=tint(np.exp(-d/(2*s*s))*1.6+.3*np.exp(-d/(38*s*s))+.15*np.exp(-abs(m*l)/1.8-d/83)*s, [203,219,255] if j%4 else [255,213,167])
 def planet(dx,dy,r,ring,angle,moon=False):
  nonlocal im
  u=(x-dx)/r;v=(y-dy)/r
  U=u*np.cos(angle)-v*np.sin(angle);V=u*np.sin(angle)+v*np.cos(angle)
  ds=np.hypot(u,v)
  z=np.sqrt(clamp(1-ds*ds))
  lit=-u*.80-v*.56-z*.46
  belt=V*.95+.29*z
  detail=fb(4*U+10,5*belt+.18*c,5)
  bands=fb(U*1.3,36*belt+.5*detail,5)+.6*detail+.23*c
  light=clamp(lit+.02)**.74
  edge=np.exp(-abs(ds-1)*34)*clamp(lit+.3)
  im+=tint(np.exp(-abs(ds-1)*4)*.57,cold)
  planet=color([6,6,17])+tint(.11+(.3+bands*.11)*clamp(-u-v*.4)+.05*detail,cold)
  planet+=tint(light*(.44+bands*.31),warm)+tint(light*(.66+bands*.44),cold)
  planet+=tint((1-z)**3*(.36+light*.83),cold)
  mask=clamp((1-ds)*r*h)
  im=im*(1-mask[...,None])+planet*mask[...,None]
  im+=tint(edge*.54+np.exp(-abs(ds-1)*230)*clamp(lit+.12)*1.5,warm)
  if ring:
   q=np.hypot(U,V/.175)
   freq=fb(q*82,q*3,4)
   visible=np.where(V>0,1,1-mask)
   lines=(.38+.45*freq+.075*np.sin(q*470))*clamp((q-1.11)*4)*clamp((2.26-q)*6)
   lines*=1-.88*np.exp(-((q-1.92)/.032)**4)
   lines+=.6*np.exp(-abs(q-2.31)*240)+.42*np.exp(-abs(q-1.52)*130)+.36*np.exp(-abs(q-2.17)*240)
   hot=np.exp(-((U+1.05)/.86)**2)
   im+=tint(visible*(lines+.13*np.exp(-abs(q-1.8)*3))*(.48+.85*hot),warm)
   im+=tint(visible*lines*.58,cold)
 if not hero and i in [2,3,7,9,11,14,17,20,24,26]:
  u=x-.82;v=y-.5
  if i in (2,7,14,17,24,26):
   if i in (24,26):v=-v
   u,v=u*.94-v*.34,(v*.94+u*.34)*(1.55 if i==14 else 2.3)
   q=np.hypot(u,v)
   f=np.arctan2(v,u)-np.log(.075+q)*2.5
   arm=clamp(.65*np.sin(2*f+b*2.7)+.42+c*.66)
   im*=.56
   im+=tint((arm+.24)*np.exp(-q*2.7)*(1.8+c),cold)
   im+=tint((arm*.9+c*.45+.45)*np.exp(-q*2.7)+1.4*np.exp(-q*10),warm)
   im+=tint(rng.random(q.shape)**14*arm*np.exp(-q*2.8)*1.8,[237,227,255])
   sx,sy=.82,.5
  else:
   im*=.7
   for j in range(2):
    dist=u+.22-j*.43
    path=v+dist*(.48+j*.13)+.085-j*.22
    glow=np.exp(-abs(path)/(.003+.033*abs(dist))-abs(dist)*(3+70*(dist<0)))
    im+=tint(glow*(1.4+.68*c)+1.6*np.exp(-np.hypot(dist,path)*19),warm)
   sx,sy=.6,.415
 elif hero or i%5!=4:planet(cx,cy,r,hero or i%5 in [0,2],.34 if hero else .5-.11*(i%7))
 if hero:
  planet(.98,.31,.043,False,0,True);planet(1.98,.59,.024,False,0,True)
 if i==23 and not hero:planet(1.09,.34,.087,False,0,True)
 if i==24 and not hero:planet(.34,.77,.191,False,0,True)
 if i==12 and not hero:planet(1.18,.27,.078,False,0,True)
 if hero or i not in (2,3,7,9,11,14,17,20,24,26):sx,sy=(cx-.74*r,cy-.67*r)
 d=np.hypot(x-sx,y-sy)
 im+=tint(.44*np.exp(-d*4/r)+.9*np.exp(-d*22/r)+np.exp(-abs(y-sy)*380-abs(x-sx)*7)*.53,warm)
 im+=rng.normal(0,1.65,(h,w,1))
 name='hero' if hero else library[i]['id']
 Image.fromarray(np.uint8(np.clip(im,0,255))).save('public/art/'+name+'.webp',quality=93)
if __name__=='__main__':
 render(14,True)
 for i in [*range(15),*range(17,len(library))]:render(i)
