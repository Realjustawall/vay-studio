import sys,json,subprocess,time
from pathlib import Path
sys.path.insert(0,str(Path(sys.argv[1]).resolve()))
import ultimate as u
base=u.ROOT
import tempfile
base=Path(tempfile.mkdtemp(dir=u.ROOT)).resolve()
paths=[base/s for s in ['demo.jsx','demo.py','bad.py','bad.jsx']]
for p,t in zip(paths,['export default function Demo(){ return <main><h1>Forecast</h1><p>Tomorrow</p></main> }','print("Tomorrow")','import os','export default function Demo(){ return <button>Save</button> }']):
 p.write_text(t)
d=u.generate(paths,base)
assert [e['status'] for e in json.loads((d/'project.json').read_text())['screens']]==['partial','partial','unsupported','unsupported']
assert (u.generate(paths,base)/'screen0.vay').read_bytes()==(d/'screen0.vay').read_bytes()
base=u.ROOT
ref=u.check(d/'screen0.vay')/'wide.png'
ocr=u.generate([ref,ref],base)
assert 'Forecast' in (ocr/'screen1.vay').read_text()
print('OCR round trip',u.check(ocr/'screen0.vay',ref))
print(d)
t=time.monotonic()
out=u.check(d/'screen1.vay',ref)
print('Python check',time.monotonic()-t,(out/'result.json').read_text())
print('OCR',list(u.analyze(ref))[:1])
reqs=[{'method':'initialize'},{'method':'tools/list'},{'method':'tools/call','params':{'name':'vay_lookup','arguments':{'query':'button'}}}]
p=subprocess.run([sys.executable,base/'ultimate.py','--mcp'],input=''.join(json.dumps(dict(r,id=i,jsonrpc='2.0'))+'\n' for i,r in enumerate(reqs)),text=True,capture_output=True,check=True)
assert 'Ui{' in json.loads(p.stdout.splitlines()[2])['result']['content'][0]['text']
print('MCP OK')
