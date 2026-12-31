import json
from pathlib import Path
from PIL import Image
import numpy as np
p=Path(__file__).parent/'results';rows=[]
def compare(a,b):
    x=np.asarray(Image.open(a).convert('RGB'),dtype=np.int16);y=np.asarray(Image.open(b).convert('RGB'),dtype=np.int16)
    if x.shape!=y.shape: return {'base':a.name,'candidate':b.name,'shapeMismatch':True}
    d=np.abs(x-y)
    return {'base':a.name,'candidate':b.name,'mean':float(d.mean()),'p99':float(np.percentile(d,99)),'max':int(d.max()),'pixelsAbove5Pct':float((d.max(2)>5).mean()*100)}
for a in sorted(p.glob('audit-base-*.png')):
    b=p/a.name.replace('audit-base-','audit-candidate-group-combined-')
    if b.exists():rows.append(compare(a,b))
(p/'visual-audit.json').write_text(json.dumps(rows,indent=2)+'\n')
