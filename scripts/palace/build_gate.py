from PIL import Image
import numpy as np
from scipy import ndimage as ndi
W=np.array(Image.open('wall.webp').convert('RGBA')).astype(np.float32)
H,Wd=W.shape[:2]
A,B,C,D,DX,Y0=170,325,670,832,15,790
# 1. slide the tower-to-tower gate block right by DX; the two front wall runs stretch/shrink to stay joined
xs=np.arange(Wd,dtype=np.float32); src=xs.copy()
m1=(xs>=A)&(xs<B+DX); src[m1]=A+(xs[m1]-A)*(B-A)/(B+DX-A)
m2=(xs>=B+DX)&(xs<C+DX); src[m2]=xs[m2]-DX
m3=(xs>=C+DX)&(xs<D); src[m3]=C+(xs[m3]-C-DX)*(D-C)/(D-C-DX)
P=W.copy(); P[...,:3]*=P[...,3:]/255  # premultiplied for clean resampling
out=P.copy()
x0=np.floor(src).astype(int); t=(src-x0)[None,:,None]; x1=np.clip(x0+1,0,Wd-1)
out[Y0:]=P[Y0:,x0]*(1-t)+P[Y0:,x1]*t
# 2. the gate block between the two posts: both door leaves and the stone-and-blue arch over them,
# which swings with them. A straight column cut, half-covered edge columns antialiased.
L_EDGE,R_EDGE,BOT=432.5,567.5,963.0
def cut(grow=0.0):
    cx=np.arange(Wd,dtype=np.float32)
    col=np.clip(np.minimum(cx+1-(L_EDGE-grow),(R_EDGE+grow)-cx),0,1)
    cy=np.arange(H,dtype=np.float32)
    row=np.clip((BOT+grow)-cy,0,1)*(cy>=Y0)
    return row[:,None]*col[None,:]
door=cut(); doorBig=cut(1.2)
leaf=P.copy()*doorBig[...,None]
def unpre(p):
    a=p[...,3:]; rgb=np.where(a>0,p[...,:3]*255/np.maximum(a,1e-3),0)
    return np.clip(np.concatenate([rgb,a],-1)+.5,0,255).astype(np.uint8)
X0,X1,Y0c,Y1c=430,570,840,966   # leaf sheet rectangle in the old sprite
Image.fromarray(unpre(leaf)[Y0c:Y1c,X0:X1]).save('palace-gate-doors.png')
# hole in the moved wall
hole=np.roll(door,DX,axis=1)
out*= (1-hole)[...,None]
Image.fromarray(unpre(out)).save('palace-wall-open-gate.png')
# 3. what shows between the posts once the gate has swung away: the cobbled road, shaded by the posts
L=Image.open('lawn.webp').convert('RGB'); print('lawn',L.size)
lw,lh=L.size; LEFT,TOP,LW,LH=776.84,173,480.92,380.16
kx,ky=534/992,548/1072
mx0=750+(X0+DX)*kx; mx1=750+(X1+DX)*kx; my0=98.5+Y0c*ky; my1=98.5+Y1c*ky
print('doorway map rect',mx0,mx1,my0,my1)
up=70
box=((mx0-LEFT)/LW*lw,(my0-up-TOP)/LH*lh,(mx1-LEFT)/LW*lw,(my1-up-TOP)/LH*lh); print(box, lh)
inset=(box[2]-box[0])*.07  # the road is a little narrower up there: keep cobbles edge to edge
box=(box[0]+inset,box[1],box[2]-inset,box[3])
cob=np.array(L.crop(tuple(int(round(v)) for v in box)).resize((X1-X0,Y1c-Y0c),Image.LANCZOS)).astype(np.float32)
h,w=cob.shape[:2]; yy,xx=np.mgrid[0:h,0:w]
edge=np.minimum(xx,w-1-xx)/16.0; shade=.72+.28*np.clip(edge,0,1)
shade*=np.where(yy>h*.45,1,.97+0*yy)
cob=cob*shade[...,None]
# only under the gate's own outline (grown a little, feathered into the real road), so nothing
# of it shows around the closed gate
sil=ndi.binary_dilation(unpre(leaf)[Y0c:Y1c,X0:X1,3]>40,iterations=5).astype(np.float32)
sil[:, :3]=1; sil[:, -3:]=1   # the posts hide the side edges: keep them solid below the arch ends
sil[:int(h*.55), :3]=0; sil[:int(h*.55), -3:]=0
a=255.*np.clip(ndi.gaussian_filter(sil,2.0)*1.6-.3,0,1); a[int(BOT)-Y0c:]=0
Image.fromarray(np.clip(np.dstack([cob,a]),0,255).astype(np.uint8)).save('palace-gate-inside.png')
# preview
bg=Image.new('RGBA',(Wd,H),(60,160,40,255)); bg.alpha_composite(Image.open('palace-wall-open-gate.png'))
bg.crop((300,780,720,1000)).resize((1260,660),Image.LANCZOS).convert('RGB').save('prev_wall.png')
