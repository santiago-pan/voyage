"""Generate two original celestial cover backgrounds."""
from PIL import Image
import numpy as np
rng=np.random.default_rng(39)
h,w=680,1200
y,x=np.mgrid[:h,:w]/h
def rgb(v,c):return v[...,None]*np.array(c)
def cloud(wx,wy):
 out=0
 for i in range(7):
  layer=Image.fromarray(rng.normal(size=(wy,wx)).astype('f')).resize((w,h),Image.Resampling.BICUBIC)
  out=out+np.asarray(layer)*.6**i;wx*=2;wy*=2
 return out
def star(im,x0,y0,r,c):
 u=x-x0;v=y-y0;d=np.hypot(u,v)
 im+=rgb(np.exp(-d/r)*.44+np.exp(-d/r*6)*1.5+np.exp(-d/r*20)*1.6,c)
 im+=rgb(np.exp(-(abs(u)*.6+abs(v)*33)/r)*.46+np.exp(-(abs(v)+abs(u)*25)/r)*.42,c)
def save(im,slug):
 im+=rng.normal(0,1.8,(h,w,1))
 Image.fromarray(np.uint8(np.clip(im,0,255))).save('public/art/'+slug+'.webp',quality=94)
def sky():
 im=np.zeros((h,w,3))+[4,7,22]
 im+=rgb(np.clip(.4+cloud(7,5)*.24,0,1),[13,27,64])
 k=rng.random((h,w))
 im+=rgb(k**430*rng.random((h,w))*210,[.82,.9,1])
 for i in range(70):star(im,rng.random()*1.8,rng.random(),rng.uniform(.002,.011),[170,206,255])
 return im
im=sky()
ang=np.arctan2(y-.8,x+.13)
ds=np.hypot(x+.13,y-.8)
r=.75
delta=ds-r
noise=cloud(30,26)
im+=rgb(np.exp(-np.abs(delta)*4)*np.clip(.65+.2*cloud(11,10),0,1),[238,69,21])
im+=rgb(np.exp(-np.abs(delta)*17)*np.clip(.77+.24*noise,0,2),[255,128,26])
im+=rgb(np.exp(-np.abs(delta)*68),[255,232,153])
im[ds<r]=rgb((.55+.28*noise+np.exp(delta*8)*.5),[242,76,15])[ds<r]+[94,25,4]
im+=rgb(np.exp(-np.abs(delta)*33),[89,185,111])
star(im,.559,.5,.195,[255,209,127])
for i in range(3):
 u=x-1.09;v=y-.54+u*.44+.04*i*u
 im+=rgb(np.exp(-abs(v)/(.002+np.maximum(0,u)*.045)-abs(u)*(2+120*(u<0))),[135,196,255])
star(im,1.09,.54,.11,[199,239,255])
save(im,'perihelion')
im=sky()
a=cloud(6,4);b=cloud(32,16)
im+=rgb(np.clip(.75+.25*a+.13*b,0,2)*np.exp(-abs(y-.46+.22*(x-.85)+.03*a)*7),[61,98,133])
im+=rgb(np.exp(-abs(y-.72)*5.5),[215,102,57])
for j in range(4):
 line=.68+.026*j-.25*abs(x-.9)+.036*cloud(8+j*4,2)[0]
 mask=y>line
 im[mask]=[37-9*j,47-11*j,75-14*j]
u=x-.92
water=y>.755
f=cloud(9,124)
im[water]=rgb(np.exp(-abs(y-.75)*5),[31,46,74])[water]
im+=rgb(np.exp(-abs(u)/(.033+.24*abs(y-.75))-abs(y-.75)*7)*np.clip(.78+.46*f,0,1.6)*water,[232,145,67])
for i in range(50):
 xx=rng.uniform(-.1,1.85);yy=rng.uniform(.28,.64)
 star(im,xx,yy,.032*rng.random()**2,[255,164,50])
star(im,.92,.725,.12,[255,161,53])
star(im,.92,.255,.11,[255,236,191])
save(im,'the-light-you-left-on')
