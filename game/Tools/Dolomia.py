"""Periodic relief of broken dolomitic ribs. Output four linear data channels
(normal u, normal v, cavity/edge light, runoff) for the material shaders."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
import gzip

n=512
rng=np.random.default_rng(216473)
Y,X=np.indices((n,n),dtype=np.float32)/n
def noise(nx,ny):
    grid=rng.standard_normal((ny,nx),dtype=np.float32)
    return map_coordinates(grid,(ny*Y,nx*X),order=3,mode='grid-wrap')
def clip(t): return np.clip(t,0,1)
def smooth(t):
    t=clip(t)
    return t*t*(3-2*t)
def blurred(f,width): return gaussian_filter(f,width,mode='wrap')
def cells(x,y,nx,ny):
    # Intersect angular slabs with irregularly spaced longitudinal joints.
    # Return distance from the fracture and a small tilt per broken plane.
    px=x*nx
    py=y*ny
    i,j=np.floor(px).astype(int),np.floor(py).astype(int)
    seeds=rng.uniform(.035,.965,(ny,nx,5))
    a=np.full_like(x,1e4)
    b=a.copy()
    face=np.zeros_like(x)
    for di in (-2,-1,0,1,2):
        for dj in (-2,-1,0,1,2):
            u,v,slant,tilt,value=np.moveaxis(seeds[(j+dj)%ny,(i+di)%nx],2,0)
            dx=px-i-di-u
            dy=py-j-dj-v
            # A clipped chamfer breaks the uniformity of a Voronoi mosaic.
            d=.51*(dx*dx+dy*dy)+.36*(np.abs(dx+.13*dy)+np.abs(dy-.095*dx))
            f=value-.5+.78*(slant-.5)*dx+.45*(tilt-.5)*dy
            face=np.where(d<a,f,face)
            b=np.minimum(b,np.maximum(d,a))
            a=np.minimum(a,d)
    return b-a,face
def groove(d,w):return 1-smooth(d/w)
slip=noise(5,3)
block=noise(7,11)
fan=noise(19,5)
chips=noise(48,55)
film=noise(121,107)
fines=noise(231,233)
x=X+.013*slip+.0045*block+.0028*noise(31,23)+.0017*chips+.00078*film
y=Y+.017*noise(4,4)+.007*noise(13,11)+.003*chips+.001*film
d,face=cells(x,y,13,4)
e,splinter=cells(x+.009*fan,y,29,13)
f,flag=cells(x+.018*block,y,11,32)
gap=groove(d,.24)
weather=smooth(.42+.51*noise(9,8)+.39*chips)
terrace=smooth(.5+.43*block+.27*noise(21,8))
breaks=groove(e,.22)*weather
bars=groove(f,.23)*terrace
# Hairline breaks never completely ring a block. Softer, iron-bearing
# strata dissolve first and leave a warm stain beneath the surviving lip.
flow=noise(53,5)*.49+noise(117,13)*.32+.36*fan+.27*slip
joints=gap*smooth(.84+.26*fan+.21*chips+.17*film)
ledge=noise(7,68)
thin=smooth(2.2*(ledge+.31*chips+.18*film))
grain=.024*film+.017*fines+.016*rng.standard_normal(X.shape)
relief=.32*blurred(face,.69)+.118*blurred(splinter,.67)+.085*flag*terrace+.074*slip
relief+=.059*flow+.05*chips+.034*block+.064*thin+.7*grain
relief-=.26*joints+.137*breaks+.137*bars+.072*groove(d,.054)
h=blurred(relief,.58)
dx,dy=[(np.roll(h,1,k)-np.roll(h,-1,k))*2.3+(np.roll(h,3,k)-np.roll(h,-3,k))*.87 for k in (1,0)]
norm=.5/np.sqrt(1+dx**2+dy**2)
lip=(relief-blurred(relief,2.4))*.74+(relief-blurred(relief,7))*.43
shade=.534+lip+.074*face+.043*thin-.195*joints-.103*breaks-.09*bars+grain
wash=.5+.216*flow+.147*noise(22,4)-.088*block+.046*ledge+.031*film
atlas=np.stack([.5+dx*norm,.5+dy*norm,shade,wash],axis=-1)
samples=np.rint(clip(atlas)*63).astype('uint8')*4+1
blob=gzip.compress(samples.tobytes(),compresslevel=7,mtime=0)
(Path(__file__).resolve().parents[1]/'docs'/'dolomia.bin').write_bytes(blob)
print(len(blob),np.std(samples,axis=(0,1)))
