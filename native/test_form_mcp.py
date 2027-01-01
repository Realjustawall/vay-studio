"""Exercise the stdio VAY Perfect protocol in a separate temporary bundle."""
import json, shutil, subprocess, sys, tempfile
from pathlib import Path
with tempfile.TemporaryDirectory() as d:
    root=Path(d)
    for f in ['ultimate.py','pixel.py']:
        shutil.copy(Path(__file__).with_name(f),root)
    def probe():
        requests=[{'id':1,'method':'tools/list'}]
        for source in ['@A.Form{total=price*quantity}','@A.Form{x=a+a}','@A.Cn{}Canvas{720,600}']:
            requests.append({'id':len(requests)+1,'method':'tools/call','params':{'name':'vay_form_info','arguments':{'source':source}}})
        raw=''.join(json.dumps(r)+'\n' for r in requests)
        return list(map(json.loads,subprocess.check_output([sys.executable,'-B','ultimate.py','--mcp'],cwd=d,input=raw,text=True,timeout=25).splitlines()))
    target=root/'vay-form.exe'
    target.write_bytes(b'invalid')
    denied=probe()
    assert len(denied[0]['result']['tools'])==1 and 'error' in denied[1]
    shutil.copy(sys.argv[1],target)
    result=probe()
    assert result[0]['result']['tools'][1]['name']=='vay_form_info'
    form=json.loads(result[1]['result']['content'][0]['text'])
    assert form['rows'][2]['operator']=='*' and form['slots'][2]['name']=='total'
    assert 'error' in result[2] and 'error' in result[3]
print('MCP passed: hash gate, tool discovery, valid form and invalid sources')
