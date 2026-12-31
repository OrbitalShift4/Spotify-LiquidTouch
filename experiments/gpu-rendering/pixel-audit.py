"""Measure absolute RGB differences, separately from timing."""
import json
from pathlib import Path
from PIL import Image
import numpy as np
p=Path(__file__).parent/'results'
rows=[]
for stage in ['home','library','player','held-swipe','held-player']:
    for first,second in [('base-0.25-0','webgl2-0.25-0'),('base-0.25-1','webgl2-0.25-1'),('base-0.25-0','base-0.25-1')]:
        a,b=[np.array(Image.open(p/f'{x}-{stage}.png').convert('RGB'),dtype=np.int16) for x in (first,second)]
        d=np.abs(a-b)
        rows.append(dict(stage=stage,first=first,second=second,mean=float(d.mean()),p95=float(np.percentile(d,95)),p99=float(np.percentile(d,99)),pixelsAbove5Pct=float((d.max(axis=2)>5).mean()*100)))
(p/'pixel-audit.json').write_text(json.dumps(rows,indent=2)+'\n')
