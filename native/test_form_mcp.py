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
        for buffers in [[[0,2,20],[2,4,32]],[[1,1,5]],[[0,1,"invalid"]]]:
            requests.append({'id':len(requests)+1,'method':'tools/call','params':{'name':'vay_plan_memory','arguments':{'intervals':buffers,'budget':256}}})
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
    if '--hyper' in sys.argv:
        assert len(result[0]['result']['tools'])==3
    if len(result[0]['result']['tools'])==3:
        plan=json.loads(result[4]['result']['content'][0]['text'])
        assert plan['fits'] and plan['offsets']==[0,0]
    else:
        assert 'error' in result[4]
    assert 'error' in result[5] and 'error' in result[6]
    assert 'error' in result[2] and 'error' in result[3]
print('MCP passed: hash gate, tool discovery, valid form and invalid sources')
