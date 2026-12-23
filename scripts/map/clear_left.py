import numpy as np, random
from PIL import Image, ImageDraw, ImageFilter
random.seed(7); np.random.seed(7)
im = Image.open('/tmp/map.webp').convert('RGB'); W,H = im.size
# owner's red line, in map px (screenshot px / 1.39)
line = [(417,0),(417,11),(432,72),(504,108),(547,173),(615,209),(637,288),(655,396),(680,540),(660,590),(645,626),(640,691),(640,741),(640,755),(640,813),(680,878),(680,935),(691,1036),(712,1079),(719,1216),(722,H)]
poly = [(0,0)] + line + [(0,H)]
mask = Image.new('L',(W,H),0); ImageDraw.Draw(mask).polygon(poly, fill=255)
# clean grass source
sx0,sy0,sx1,sy1 = 650,120,1130,735
src = np.asarray(im.crop((sx0,sy0,sx1,sy1))).astype(np.float32); sh,sw = src.shape[:2]
# mirror-tiled base
row = np.concatenate([src, src[:, ::-1]], axis=1)
base = np.concatenate([row, row[::-1], row], axis=0)[:H, :760].copy()
# random feathered stamps to break the symmetry
P = 150
yy,xx = np.mgrid[0:P,0:P]; d = np.hypot(xx-P/2+.5, yy-P/2+.5)/(P/2)
a = np.clip((1-d)/.45,0,1)[...,None]; a = a*a*(3-2*a)
for _ in range(900):
    x = random.randint(-P//2, 760-P//2); y = random.randint(-P//2, H-P//2)
    u = random.randint(0, sw-P); v = random.randint(0, sh-P)
    patch = src[v:v+P, u:u+P]
    x0,y0 = max(x,0), max(y,0); x1,y1 = min(x+P,760), min(y+P,H)
    pa = a[y0-y:y1-y, x0-x:x1-x]; pp = patch[y0-y:y1-y, x0-x:x1-x]
    base[y0:y1, x0:x1] = base[y0:y1, x0:x1]*(1-pa) + pp*pa
grass = Image.new('RGB',(W,H)); grass.paste(Image.fromarray(base.clip(0,255).astype(np.uint8)),(0,0))
soft = mask.filter(ImageFilter.GaussianBlur(7))
out = Image.composite(grass, im, soft)
out.save('pinewood-map-left-cleared.webp', quality=92, method=6)
out.save('out.jpg', quality=85)
dbg = im.copy(); ImageDraw.Draw(dbg).line(line, fill=(255,0,0), width=3); dbg.save('dbg.jpg', quality=80)
