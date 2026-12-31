"""Compare every candidate to the nearest original run with the same viewport."""
import json
from pathlib import Path
from PIL import Image
import numpy as np
p=Path(__file__).parent/'results'
batches=['confirmation','targeted','finalists','traced','native-cache','lifecycle']
rows=[]
for batch in batches:
    f=p/(batch+'.json')
    if not f.exists(): continue
    runs=json.loads(f.read_text())
    bases=[r for r in runs if r['mode']=='base']
    for run in runs:
        if not run['mode'].startswith('candidate'): continue
        base=min(bases,key=lambda x:abs(x['run']-run['run']))
        for state in ['home','library','player','held-swipe','held-player']:
            paths=[p/f"{r['mode']}-1-{r['run']}-{state}.png" for r in (base,run)]
            if not all(f.exists() for f in paths): continue
            a,b=[np.asarray(Image.open(f).convert('RGB'),dtype=np.int16) for f in paths]
            d=np.abs(a-b)
            rows.append(dict(batch=batch,mode=run['mode'],run=run['run'],base=base['run'],state=state,mean=float(d.mean()),p99=float(np.percentile(d,99)),max=int(d.max()),pixelsAbove5Pct=float((d.max(axis=2)>5).mean()*100)))
(p/'pixel-audit.json').write_text(json.dumps(rows,indent=2)+'\n')
