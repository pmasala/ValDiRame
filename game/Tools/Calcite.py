"""Periodic 4.7 m close material. RG tangent normal, B mineral with baked
sky visibility, A relief. All fields are linear and share a single mip chain."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
import gzip

N = 1024
rng = np.random.default_rng(34964)
y,x = np.indices((N,N), dtype=np.float32)/N
def field(nx,ny=None):
    if ny is None: ny=nx
    seed = rng.standard_normal((ny,nx),dtype=np.float32)
    return map_coordinates(seed,(ny*y,nx*x),order=3,mode='grid-wrap')
def blur(a,r): return gaussian_filter(a,r,mode='wrap')
def clip(t): return np.clip(t,0.,1.)
def rise(t):
    t=clip(t)
    return t*t*(3.-2.*t)

def fissures(u,v,cols,rows,oblique):
    """Truncate each tilted slab at the neighbouring fracture plane.
    The two smallest distances give the width of the intact stone."""
    X=u*cols
    Y=v*rows
    i,j=np.floor(X).astype(int),np.floor(Y).astype(int)
    seeds=rng.uniform(-.5,.5,(rows,cols,7)).astype('f')
    first=np.full_like(u,1000.)
    second=first.copy()
    face,oxide=0.,0.
    for a in range(-2,3):
        for b in range(-2,3):
            sx,sy,k,tu,tv,p,tilt=np.moveaxis(seeds[(j+b)%rows,(i+a)%cols],-1,0)
            dx=X-(i+a+.5+.81*sx)
            dy=Y-(j+b+.5+.73*sy)
            # Unequal joint families, intersecting planes with chipped corners.
            X0=np.abs(dx+.18*dy+.09*tilt*dy)
            Y0=np.abs(dy+oblique*dx)
            dist=np.maximum(np.maximum(X0,Y0),.736*(X0+Y0))
            dist=.61*dist+.39*(dx*dx+dy*dy)+.066*k
            face=np.where(dist<first,k+.5*tu*dx+.64*tv*dy,face)
            oxide=np.where(dist<first,p,oxide)
            second=np.minimum(second,np.maximum(dist,first))
            first=np.minimum(first,dist)
    return second-first,face,oxide

tilt=field(4,3)
block=field(8,9)
chip=field(28,38)
flake=field(81,103)
sand=field(209,187)
grit=rng.standard_normal(x.shape,dtype='f')
# Bound the shear to preserve straight stretches between the chipped edges.
u=x+.014*tilt+.005*block+.0027*chip+.0011*flake+.00053*sand
v=y+.011*field(5,3)+.003*field(12,9)+.0017*chip+.00080*flake+.00042*sand
d,slab,rust=fissures(u,v,5,8,.14)
e,piece,light=fissures(u+.021*tilt,v+.006*block,14,23,-.27)
f,crumb,iron=fissures(u-.009*chip,v,41,37,.16)
weak=rise(.53+.45*field(6,9)+.26*chip+.16*flake)
shear=rise(.47+.65*field(8,18)+.21*flake+.16*sand)
width=clip(.97+.24*chip+.12*flake)+.26
joint=(1.-rise(d/(.135*width)))*(.61+.39*weak)
lip=rise(d/.035)*(1.-rise(d/(.26*width)))*rise(.39+.38*block+.21*flake)
crack=(1.-rise(e/.137))*weak
chipout=rise(.4+chip*.57+flake*.31+rust*.61)
pits=rise((.43*sand+.27*grit+.29*flake-.8)*3.)
split=(1.-rise(f/.22))*chipout
# Thin broken limestone beds split obliquely to the main mass.
bed=32*v+3*u+.26*tilt+.11*block+.061*chip+.024*flake
lamina=rise(.5+2.7*np.sin(bed*6.283185307))
thrust=lamina*shear
# Calcite fills selected joints in a different stress direction.
z=3*u-4*v+.23*field(4,4)+.036*chip+.014*flake+.003*sand
seam=rise(1.-abs(z-np.rint(z))/.019)*rise(.41+.69*field(6)+.28*flake)
residue=rise(.51+.74*field(37,71)+.31*sand)
grain=.013*flake+.007*sand+.005*grit
h=.51+.29*slab+.131*piece*weak+.096*crumb*chipout+.046*tilt+.028*chip+.025*block
h+=.039*thrust+.022*seam-.25*joint-.136*crack-.061*split+.061*lip-.033*pits+grain
h=blur(clip(h),.57)
# Integrate the visible horizon around each point at six distances. A
# narrow slot stays dark even when the average surface normal faces up.
sky=0.
for a in np.arange(12)*np.pi/6:
    occlusion=0.
    for distance in (2,4,8,15,28,51):
        delta=(int(round(np.sin(a)*distance)),int(round(np.cos(a)*distance)))
        slope=(np.roll(h,delta,(0,1))-h)*(25./distance)
        occlusion=np.maximum(occlusion,slope)
    sky+=1./np.sqrt(1.+occlusion*occlusion)
sky/=12.
rim=h-blur(h,4.7)
pigment=.535+.093*rust+.084*light*weak+.073*iron*chipout+.056*thrust+.034*flake+.025*sand+.018*grit
pigment+=.034*residue+.071*lip+.33*seam+.72*rim-.09*joint-.12*crack-.068*split-.085*pits-.62*(1.-sky)
dx,dy=[(np.roll(h,1,k)-np.roll(h,-1,k))*6.4+(np.roll(h,3,k)-np.roll(h,-3,k))*1.45 for k in (1,0)]
norm=.5/np.sqrt(1.+dx*dx+dy*dy)
data=np.stack([.5+norm*dx,.5+norm*dy,pigment,h],axis=2)
packed=np.rint(clip(data)*127).astype('uint8')*2+1
blob=gzip.compress(packed.tobytes(),compresslevel=7,mtime=0)
(Path(__file__).resolve().parents[1]/'docs'/'calcite.bin').write_bytes(blob)
print(len(blob),np.mean(packed,(0,1)),np.std(packed,(0,1)))
