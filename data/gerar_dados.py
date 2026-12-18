from pathlib import Path
import csv, json
p=Path(__file__).resolve().parent
with (p/'fishdatashort.csv').open(newline='', encoding='utf-8-sig') as f:
    r=csv.reader(f); h=next(r)
    fields=['frame','id','x','y','speed']; cols=[h.index(k) for k in fields]
    raw=','.join(fields)+'\n'+'\n'.join(','.join(row[i] for i in cols) for row in r)+'\n'
(p/'fishdata.js').write_text('// Generated from CSV\nwindow.CIRCULAR_RUG_CSV = '+json.dumps(raw)+';\nwindow.CIRCULAR_RUG_PALETTE = '+(p/'palette.json').read_text()+';\n', encoding='utf-8')
