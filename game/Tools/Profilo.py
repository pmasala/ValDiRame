import math,struct
from pathlib import Path
# Generate a new height silhouette and vegetation mask. No external images.
shape=[(0,240),(215,145),(326,218),(432,125),(632,254),(803,128),(965,190),(1100,144),(1320,260),(1535,229)]
out=bytearray()
for x in range(1536):
 (a,u),(b,v)=next((a,b) for a,b in zip(shape,shape[1:]) if a[0]<=x<=b[0])
 y=u+(x-a)*(v-u)/(b-a)+11*math.sin(x*.082)+7*math.sin(x*.134)+3*math.sin(x*.39)
 out.extend(struct.pack('<H',round(y)))
for y in range(266):
 for x in range(384):
  out.append(round(255*min(1,max(0,(y-94+13*math.sin(x*.09))/28))*(.60+.18*math.sin(x*.32+y*.46)+.21*math.cos(x*.17-y*.06))))
Path('docs/conca').mkdir(exist_ok=True)
Path('docs/conca/profilo.bin').write_bytes(out)
