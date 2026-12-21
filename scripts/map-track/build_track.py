from PIL import Image, ImageDraw, ImageFilter
import numpy as np, math, json
from scipy import ndimage as ndi
W_ASP=52.0; KERB=12.0; TYRE_R=8.5; BLOCK=19.0
S=3
sk=np.load('sk.npy')
# order skeleton pixels into a chain; the checkered start line leaves a gap that closes straight
from scipy import ndimage as _n
nbc=_n.convolve(sk.astype(int),np.ones((3,3)),mode='constant')-sk
ends=[tuple(p) for p in np.argwhere(sk&(nbc==1))]
pts=set(map(tuple,np.argwhere(sk)))
start=ends[0] if ends else min(pts); loop=[start]; pts.remove(start)
while True:
    y,x=loop[-1]; nxt=None
    for dy,dx in [(0,1),(1,0),(0,-1),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)]:
        if (y+dy,x+dx) in pts: nxt=(y+dy,x+dx); break
    if nxt is None: break
    loop.append(nxt); pts.remove(nxt)
print('ordered',len(loop),'left',len(pts))
P=np.array([(x,y) for y,x in loop],float)
gap=np.hypot(*(P[0]-P[-1])); k=int(gap)
if k>1: P=np.vstack([P,P[-1]+(P[0]-P[-1])*np.arange(1,k)[:,None]/k])
# lengthen the east-west runs: everything east of the band moves right by STRETCH px
XA,XB,STRETCH=890.0,1050.0,112.0
u=np.clip((P[:,0]-XA)/(XB-XA),0,1); P[:,0]+=STRETCH*u*u*(3-2*u)
# even spacing before smoothing, so the stretched part is smoothed like the rest
dd=np.hypot(*np.diff(np.vstack([P,P[:1]]),axis=0).T); cc=np.concatenate([[0],np.cumsum(dd)]); tt=np.arange(int(cc[-1]))*cc[-1]/int(cc[-1])
Pq=np.vstack([P,P[:1]]); P=np.stack([np.interp(tt,cc,Pq[:,0]),np.interp(tt,cc,Pq[:,1])],1)
P=ndi.gaussian_filter1d(P,3,axis=0,mode='wrap')
# two neighbouring stretches need room for a tyre row each: ease the second run (the only
# movable part) away from the top run and the left diagonal until centres are ROOM px apart
from scipy.spatial import cKDTree
ROOM=107.5; M0,M1,RAMP=1010,1730,60
ii=np.arange(len(P)); win=np.clip(np.minimum(ii-M0,M1-ii)/RAMP,0,1); win=win*win*(3-2*win)
P0=P.copy(); D=np.zeros_like(P)
for it in range(400):
    P=P0+D; tr=cKDTree(P); push=np.zeros_like(P); worst=ROOM
    for i in np.nonzero(win>0)[0]:
        js=[j for j in tr.query_ball_point(P[i],ROOM) if min(abs(j-i),len(P)-abs(j-i))>250]
        if not js: continue
        dv=P[i]-P[js]; dl=np.hypot(dv[:,0],dv[:,1]); k=int(np.argmin(dl)); worst=min(worst,dl[k])
        push[i]=dv[k]/dl[k]*(ROOM-dl[k])
    if worst>ROOM-0.6: break
    D=ndi.gaussian_filter1d(D+push*0.6,10,axis=0,mode='wrap')*win[:,None]
P=P0+D; print('eased apart in',it,'passes, closest',round(float(worst),1),'max shift',round(float(np.hypot(D[:,0],D[:,1]).max()),1))
# resample at 1 px arc length
d=np.hypot(*np.diff(np.vstack([P,P[:1]]),axis=0).T); cum=np.concatenate([[0],np.cumsum(d)]); L=cum[-1]
n=int(round(L)); t=np.arange(n)*L/n
Pc=np.vstack([P,P[:1]])
C=np.stack([np.interp(t,cum,Pc[:,0]),np.interp(t,cum,Pc[:,1])],1)
T=np.roll(C,-3,0)-np.roll(C,3,0); T/=np.hypot(T[:,0],T[:,1])[:,None]
N=np.stack([-T[:,1],T[:,0]],1)
print('length px',L)
# make block count integral so the red/white pattern closes
nb=int(round(L/BLOCK/2))*2; blk=L/nb
np.save('center.npy',C)
Wc,Hc=1400,1281
H,Wd=Hc*S,Wc*S
line=np.ones((H,Wd),bool)
img=Image.new('1',(Wd,H),1); dr=ImageDraw.Draw(img)
dr.line([tuple(p*S) for p in np.vstack([C,C[:1]])],fill=0,width=1)
line=np.asarray(img)
# index map: nearest centreline sample
idxmap=np.full((H,Wd),-1,np.int32)
cs=np.round(C*S).astype(int)
dense=[]
for i in range(n):
    a=C[i]*S; b=C[(i+1)%n]*S
    for k in range(4):
        p=a+(b-a)*k/4; dense.append((int(round(p[0])),int(round(p[1])),i))
seed=np.ones((H,Wd),bool)
for x,y,i in dense:
    if 0<=x<Wd and 0<=y<H: seed[y,x]=False; idxmap[y,x]=i
dist,(iy,ix)=ndi.distance_transform_edt(seed,return_indices=True)
dist=dist/S
near=idxmap[iy,ix]
# the inside of the second run's left hairpin: the centreline stays, only the pointed inner
# kerb tip is rounded (grass side opened with a TIP_R disc, the freed tip becomes asphalt)
TIP_R=13.0; bx0,bx1,by0,by1=[v*S for v in (735,900,255,420)]
sub=dist[by0:by1,bx0:bx1]; G=sub>W_ASP/2
rr=int(TIP_R*S); dy_,dx_=np.ogrid[-rr:rr+1,-rr:rr+1]; disc=dy_*dy_+dx_*dx_<=rr*rr
Gp=np.pad(G,rr,mode='edge'); Go=ndi.binary_dilation(ndi.binary_erosion(Gp,disc),disc)[rr:-rr,rr:-rr]&G
sd=(ndi.distance_transform_edt(Go)-ndi.distance_transform_edt(~Go))/S
m_=np.zeros_like(G); m_[rr:-rr,rr:-rr]=True; m_&=(sub>W_ASP/2-8)
sub[m_]=W_ASP/2+sd[m_]
print('inner tip rounded, px changed',int((G&~Go).sum()/S/S))
yy,xx=np.mgrid[0:H,0:Wd]
vx=xx/S-C[near,0]; vy=yy/S-C[near,1]
side=np.sign(vx*N[near,0]+vy*N[near,1])
sarc=near.astype(float)
rng=np.random.default_rng(7)
out=np.zeros((H,Wd,4),np.float32)
half=W_ASP/2
asp=dist<=half
kerb=(dist>half)&(dist<=half+KERB)
# asphalt
lo=ndi.zoom(rng.normal(0,1,(H//48+2,Wd//48+2)),48,order=3)[:H,:Wd]
grain=rng.normal(0,1,(H,Wd))
base=np.array([70,82,113],np.float32)
shade=(lo*5+grain*3.5)[...,None]
col=base+shade+ ((dist/half)**2*(-6))[...,None]
out[asp,:3]=col[asp]; out[asp,3]=255
# white edge line
edge=asp&(dist>half-2.6)&(dist<=half-0.4)
out[edge,:3]=(225,230,238)
# dashed centre line
dash=asp&(dist<0.9)&((sarc%20)<11)
out[dash,:3]=out[dash,:3]*0.45+np.array([190,198,215])*0.55
# kerb blocks
red=(np.floor(sarc/blk).astype(int)%2==0)
kc=np.where(red[...,None],np.array([226,30,42],np.float32),np.array([246,246,244],np.float32))
kd=(dist-half)/KERB
kc=kc*(1-0.10*np.clip((kd-0.75)/0.25,0,1))[...,None]+ (grain*2)[...,None]
# thin dark seams between blocks
seam=np.abs(((sarc/blk)%1)-0.0); seam=np.minimum(seam,1-seam)*blk
out[kerb,:3]=kc[kerb]; out[kerb,3]=255
# dark outline around kerb outer edge
ol=(dist>half+KERB)&(dist<=half+KERB+1.3)
out[ol,:3]=(40,30,30); out[ol,3]=200
np.save('dist_small.npy',dist[::S,::S].astype(np.float32)); np.save('near_small.npy',near[::S,::S]); np.save('side_small.npy',side[::S,::S].astype(np.int8))
# start line
i0=int(np.argmin(np.hypot(C[:,0]-706,C[:,1]-609)))
u=(xx/S-C[i0,0])*T[i0,0]+(yy/S-C[i0,1])*T[i0,1]; v=(xx/S-C[i0,0])*N[i0,0]+(yy/S-C[i0,1])*N[i0,1]
sq=half*2/8
chk=(np.abs(u)<=sq*1.5)&(np.abs(v)<half-0.4)&(np.hypot(xx/S-C[i0,0],yy/S-C[i0,1])<half+5)
cb=((np.floor((u+sq*1.5)/sq)+np.floor((v+half)/sq))%2==0)
out[chk&cb,:3]=(245,245,245); out[chk&~cb,:3]=(22,22,26)
json.dump({'i0':i0,'n':n,'blk':blk},open('meta.json','w'))
Image.fromarray(out.clip(0,255).astype('uint8'),'RGBA').save('track_hi.png')
print('done',n,nb,blk,'start',C[i0])
