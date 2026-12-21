from PIL import Image, ImageDraw, ImageFilter
import numpy as np, json
S=3; W_ASP=52.0; KERB=12.0; R=8.5; SP=15.5
C=np.load('center.npy'); n=len(C)
T=np.roll(C,-3,0)-np.roll(C,3,0); T/=np.hypot(T[:,0],T[:,1])[:,None]
N=np.stack([-T[:,1],T[:,0]],1)
dist=np.load('dist_small.npy')
off=W_ASP/2+KERB+R-1.5
# Entry mouth: west side of the left straight where the dirt road arrives
MOUTH=(997,1057)
tyres=[]; tags=[]
for sgn in (1,-1):
    Q=C+N*off*sgn
    d=np.hypot(*np.diff(np.vstack([Q,Q[:1]]),axis=0).T); cum=np.concatenate([[0],np.cumsum(d)])
    m=int(cum[-1]//SP)
    for k in range(m):
        s=k*cum[-1]/m; i=min(int(np.searchsorted(cum,s)),n-1)
        x,y=Q[i]
        if not(0<=int(y)<dist.shape[0] and 0<=int(x)<dist.shape[1]): continue
        if dist[int(round(y)),int(round(x))]<off-1.0: continue      # would sit on another stretch of track
        if x<700 and MOUTH[0]-R<y<MOUTH[1]+R and x<C[i,0]: continue  # entry mouth stays open
        # only another stretch's row may crowd this tyre out; its own neighbours are evenly spaced
        if any((x-a)**2+(y-b)**2<(SP*0.9)**2 for (a,b),(g,j) in zip(tyres,tags) if g!=sgn or min(abs(j-i),n-abs(j-i))>60): continue
        tyres.append((x,y)); tags.append((sgn,i))
print('tyres',len(tyres))
json.dump(tyres,open('tyres.json','w'))
trk=Image.open('track_hi.png')
a=np.asarray(trk).copy()
# open the kerb at the mouth too
H,Wd=a.shape[:2]
yy,xx=np.mgrid[0:H,0:Wd]
dh=np.repeat(np.repeat(dist,S,0),S,1)[:H,:Wd]
mouth=(yy/S>MOUTH[0])&(yy/S<MOUTH[1])&(xx/S<700)&(dh>W_ASP/2)
a[mouth,3]=0
trk=Image.fromarray(a,'RGBA')
ty=Image.new('RGBA',trk.size,(0,0,0,0)); sh=Image.new('L',trk.size,0)
d=ImageDraw.Draw(ty); ds=ImageDraw.Draw(sh)
r=R*S
for x,y in sorted(tyres,key=lambda p:p[1]):
    x*=S; y*=S
    ds.ellipse([x-r*1.05+3,y-r*0.9+r*0.75,x+r*1.25+3,y+r*1.1+r*0.75],fill=150)
for x,y in sorted(tyres,key=lambda p:p[1]):
    x*=S; y*=S; lift=r*0.42
    d.ellipse([x-r,y-r*0.86+lift,x+r,y+r*0.86+lift],fill=(14,14,16,255))                 # lower tyre wall
    d.rectangle([x-r,y,x+r,y+lift],fill=(22,22,25,255))
    d.ellipse([x-r,y-r*0.86,x+r,y+r*0.86],fill=(40,41,46,255),outline=(8,8,10,255),width=3)   # top tyre
    d.ellipse([x-r*0.8,y-r*0.69,x+r*0.8,y+r*0.69],outline=(84,86,94,255),width=3)          # tread highlight
    d.ellipse([x-r*0.5,y-r*0.42,x+r*0.5,y+r*0.42],fill=(6,6,8,255),outline=(58,60,66,255),width=3)
    d.arc([x-r*0.86,y-r*0.74,x+r*0.86,y+r*0.74],200,290,fill=(128,131,140,255),width=3)
sh=sh.filter(ImageFilter.GaussianBlur(6))
bg=Image.open('final3.png').convert('RGB')
prev=np.asarray(Image.open('cur.png').convert('RGB')).astype(float)   # the previously published map: source of the tree and lamp sprites
def stamp(dst,src,box,cx,cy,f=12):
    x0,y0,x1,y1=box; p=src[y0:y1,x0:x1]; h,w=p.shape[:2]
    dx=int(round(cx-w/2)); dy=int(round(cy-h/2))
    sx0=max(0,-dx); sy0=max(0,-dy); sx1=min(w,dst.shape[1]-dx); sy1=min(h,dst.shape[0]-dy)
    ay=np.clip(np.minimum(np.arange(h),h-1-np.arange(h))/f,0,1)[:,None]; ax=np.clip(np.minimum(np.arange(w),w-1-np.arange(w))/f,0,1)[None,:]
    al=(ay*ax)[...,None][sy0:sy1,sx0:sx1]
    d=dst[dy+sy0:dy+sy1,dx+sx0:dx+sx1]; d[:]=d*(1-al)+p[sy0:sy1,sx0:sx1]*al
g=np.asarray(bg).astype(float).copy(); g0=g.copy()
stamp(g,prev,(750,690,900,830),825,760)            # infield stays empty: the old flower is already gone in prev
stamp(g,g0,(1134,372,1198,432),1166,333)           # lift the two flowers the longer track now reaches
stamp(g,g0,(1153,832,1217,892),1185,923)
bg=Image.fromarray(g.clip(0,255).astype('uint8'))
# carry the dirt road on to the asphalt: repeat its last clean stretch, mirrored, edge grass included
b=np.asarray(bg).astype(float).copy()
x0,x1,y0,y1=556,602,984,1068
strip=b[y0:y1,x0:x1]
fy=np.clip(np.minimum(np.arange(y1-y0)-0,(y1-y0-1)-np.arange(y1-y0))/8,0,1)[:,None,None]
for k in range(3):
    t=strip[:,::-1] if k%2==0 else strip
    xs=x1+k*(x1-x0); xe=min(xs+(x1-x0),1400)
    b[y0:y1,xs:xe]=b[y0:y1,xs:xe]*(1-fy)+t[:,:xe-xs]*fy
bg=Image.fromarray(b.clip(0,255).astype('uint8'))
big=bg.resize(trk.size,Image.BICUBIC)
big=Image.composite(Image.new('RGB',trk.size,(10,40,5)),big,sh.point(lambda v:int(v*0.55)))
big.paste(trk,(0,0),trk); big.paste(ty,(0,0),ty)
out=big.resize(bg.size,Image.LANCZOS)
o=np.asarray(out).astype(float).copy()
COL=1366   # one column in front of the right edge: trees, lamp posts and the two moved flowers
for y in (135,520,875,1187): stamp(o,prev,(1300,y-45,1374,y+45),COL,y)
for y in (328,693,1048): stamp(o,prev,(1256,y-62,1324,y+62),COL,y)
stamp(o,g0,(1136,304,1196,362),COL,232); stamp(o,g0,(1157,896,1213,950),COL,960)
out=Image.fromarray(o.clip(0,255).astype('uint8'))
out.save('withtrack.png')
out.crop((480,0,1400,1281)).resize((690,960)).save('wt_small.png')
out.crop((560,880,900,1180)).resize((1020,900),Image.LANCZOS).save('wt_zoom2.png')
out.crop((560,60,900,360)).resize((1020,900),Image.LANCZOS).save('wt_zoom1.png')
