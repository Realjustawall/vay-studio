"""Studio Tools. Local, non-executing source import and native Surface verification."""
import ast, hashlib, json, re, subprocess, sys, tempfile
from pathlib import Path
from xml.etree import ElementTree as ET
from PIL import Image, ImageChops, ImageStat
from pixel import recognize

ROOT = Path(__file__).resolve().parent

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest().upper()

def verify():
    lock = json.loads((ROOT/'core-lock.json').read_text())
    if {r['name'] for r in lock} != {'vay.exe','surface2.json','surface-design.md','hypercore.md','infinity.md'}:
        raise ValueError('Incomplete knowledge package')
    for r in lock:
        if digest(ROOT/r['name']) != r['sha256']:
            raise ValueError('Core package drift in '+r['name'])
    return lock

def migrate(path):
    if path.stat().st_size > 2_000_000:
        raise ValueError('Source exceeds 2 MB')
    text = path.read_text(encoding='utf-8-sig')
    if path.suffix.lower()=='.py':
        for stmt in ast.parse(text).body:
            call = getattr(stmt,'value',None)
            if not (isinstance(stmt,ast.Expr) and isinstance(call,ast.Call)
                    and isinstance(call.func,ast.Name) and call.func.id=='print'
                    and not call.keywords and len(call.args)==1
                    and isinstance(call.args[0],ast.Constant) and isinstance(call.args[0].value,str)):
                raise ValueError(f'Unsupported Python statement at line {stmt.lineno}')
            yield ('body',call.args[0].value,{'line':stmt.lineno})
    else:
        m = re.fullmatch(r'\s*export\s+default\s+function\s+[A-Z]\w*\(\s*\)\s*\{\s*return\s+(<[^{}&!]+>)\s*;?\s*\}\s*',text)
        if not m:
            raise ValueError('Expected a static default component with one literal JSX return')
        root = ET.fromstring(m[1])
        for i,e in enumerate(root.iter()):
            if e.attrib or (e.tail or '').strip():
                raise ValueError('Unsupported JSX attributes or mixed text')
            if e.tag in ('main','section','div') and not (e.text or '').strip():
                continue
            if e.tag not in ('h1','h2','p','span') or len(e):
                raise ValueError('Unsupported JSX element '+e.tag)
            yield ({'h1':'title','h2':'heading'}.get(e.tag,'body'),(e.text or '').strip(),{'element':i})

def analyze(path):
    with Image.open(path) as img:
        if img.format not in ('PNG','JPEG') or img.width*img.height>16000000:
            raise ValueError('Expected PNG or JPEG up to 16 MP')
        words = recognize(str(path))
        if not words:
            raise ValueError('Windows OCR unavailable or no text found')
        lines=[]
        for w in sorted(words,key=lambda w:(w['y']+w['h']/2,w['x'])):
            if not lines or abs(w['y']-lines[-1][0]['y'])>w['h']*.55:
                lines.append([])
            lines[-1].append(w)
        for group in lines:
            group.sort(key=lambda w:w['x'])
            yield ('heading' if max(w['h'] for w in group)>24 else 'body',
                   ' '.join(w['text'] for w in group),{'words':group,'size':img.size})

def generate(paths,parent):
    lock=verify()
    if not 1<=len(paths)<=16:
        raise ValueError('Select 1 to 16 inputs')
    stage=Path(tempfile.mkdtemp(prefix='studio-',dir=parent))
    report={'schema':1,'core':lock,'screens':[]}
    for index,path in enumerate(paths):
        entry={'source':str(path),'status':'unsupported','mapping':[]}
        report['screens'].append(entry)
        try:
            image=path.suffix.lower() in ('.png','.jpg','.jpeg')
            entry['sha256']=digest(path) if path.stat().st_size<64000000 else None
            if not entry['sha256']:
                raise ValueError('Input too large')
            rows=list(analyze(path) if image else migrate(path))
            if not 1<=len(rows)<=200:
                raise ValueError('Expected 1 to 200 text nodes')
            src=['@A.Cn{}','Ui{"surface","app","Studio","auto"}']
            for i,(role,value,origin) in enumerate(rows):
                if not value or any(c in value for c in '"\\{}') or not value.isprintable():
                    raise ValueError('Unsafe or empty Surface text')
                src.append(f'Ui{{"label","n{i}","{value}","{role}"}}')
                entry['mapping'].append(dict(origin,node=f'n{i}',line=len(src)))
            target=stage/f'screen{index}.vay'
            target.write_text('\n'.join(src)+'\n',encoding='utf8')
            diag=run([ROOT/'vay.exe','diagnose',target],stage)
            entry.update(file=target.name,diagnostics=json.loads(diag),status='partial',
                         gap='Text only. Layout and interactions require review. Python stdout becomes labels.')
        except Exception as e:
            entry.update(error=str(e),mapping=[])
        (stage/'project.json').write_text(json.dumps(report,indent=2),encoding='utf8')
    return stage

def run(args,cwd):
    p=subprocess.run(args,cwd=cwd,capture_output=True,timeout=90,creationflags=0x8000000)
    out=(p.stdout+p.stderr).decode('utf8','replace')
    if p.returncode:
        raise ValueError(out[:1500] or f'Exit {p.returncode}')
    return out

def check(source,reference=None):
    verify()
    dest=Path(tempfile.mkdtemp(prefix='verification-',dir=source.parent))
    exe=dest/'screen.exe'
    # Only launch known, declarative text surfaces.
    lines=source.read_text(encoding='utf8').splitlines()
    if lines[:2]!=['@A.Cn{}','Ui{"surface","app","Studio","auto"}'] or len(lines)<3 or not all(
        re.fullmatch(r'Ui\{"label","n\d+","[^"\\{}]+","(title|heading|body)"\}',s) for s in lines[2:]):
        raise ValueError('Only generated label surfaces can be auto-run')
    copy=dest/'input.vay'
    copy.write_text('\n'.join(lines)+'\n',encoding='utf8')
    run([ROOT/'vay.exe','build',copy,exe],dest)
    run([exe,'--smoke'],dest)
    run([exe,'--snapshot'],dest)
    result={'bytes':exe.stat().st_size,'smoke':'passed','source':digest(copy)}
    with Image.open(dest/'wide.png') as out:
        result['size']=out.size
        if reference:
            with Image.open(reference) as ref:
                if ref.width*ref.height>16000000:
                    raise ValueError('Reference too large')
                result['referenceSize']=ref.size
                from collections import Counter
                def tokens(path):
                    words=recognize(str(path))
                    return Counter(w['text'] for w in words) if words else None
                a,b=tokens(reference),tokens(dest/'wide.png')
                result['ocrMissing']=list((a-b).elements()) if a and b else None
                result['ocrAdded']=list((b-a).elements()) if a and b else None
                diff=ImageChops.difference(out.convert('RGB'),ref.convert('RGB').resize(out.size))
                diff.save(dest/'difference.png')
                result['resizedMeanAbsoluteError']=sum(ImageStat.Stat(diff).mean)/3
    (dest/'result.json').write_text(json.dumps(result,indent=2))
    return dest

MIGRATION = """Experimental migration/universal-01 only. Shift+Build or Ctrl+Shift+B requires a separately trusted vay-experimental.exe. Stable Build uses vay.exe.
Windows x64 forms: build-native input.vay output.exe windows-x64. Shared event host, 32 matched traces.
Linux GTK 3 forms: linux-gtk-x64 outputs .elf with VAY_ZIG and VAY_GTK_LIB. X11 calculator tested. No Surface parity or GPU certification.
Linux file reductions: linux-x64, linux-arm64 and linux-x86 produce .elf. ARM64 and x86 ran in QEMU. HTTP reduction tested on x64 loopback only.
Android android-jni-source emits C. android-arm64-abi-probe emits a .so. Neither creates an APK. Use native/universal/android/build.ps1 in VAY for debug APK builds. Android calculator APK verified on API 26 x86 emulator using verify_device.py. ARM device execution and production use are unverified.
Do not route VayFy or general Surface applications through these experimental targets."""

def knowledge(query):
    verify()
    if not isinstance(query,str) or not query.strip():
        raise ValueError('Enter a search term')
    results = [line for line in MIGRATION.splitlines() if query.casefold() in line.casefold()]
    results.extend(f'{name} L{i}  {line}' for name in
        ('surface-design.md','infinity.md','hypercore.md','surface2.json')
        for i,line in enumerate((ROOT/name).read_text(encoding='utf8').splitlines(),1)
        if query.casefold() in line.casefold())
    return '\n'.join(results)[:8000] or 'No local matches'

# Optional reviewed compiler alongside ultimate.py. Never launch a project executable.
HYPER_CORE='8F5860C479C88221608071F900FA26B48B783F8104B997D109D388B1DF4E2596'
FORM_CORE='86CA58C9142450667CD347A1483D12BB26430F1F48004C047094DD531D2C5576'
def form_info(source):
    core=ROOT/'vay-form.exe'
    if not core.is_file() or digest(core) not in (FORM_CORE,HYPER_CORE):
        raise ValueError('Missing or unverified native form compiler')
    if not isinstance(source,str) or not 1<=len(source.encode('utf8'))<=65536:
        raise ValueError('Expected 1 to 65536 bytes of VAY form source')
    with tempfile.TemporaryDirectory() as folder:
        path=Path(folder)/'input.vay'
        path.write_bytes(source.encode('utf8'))
        p=subprocess.run([core,'analyze',path],cwd=folder,capture_output=True,timeout=8)
        if p.returncode:
            raise ValueError(p.stderr[:512].decode('utf8','replace'))
        return json.loads(p.stdout)

def memory_plan(args):
    core=ROOT/'vay-form.exe'
    if not core.is_file() or digest(core)!=HYPER_CORE:
        raise ValueError('Verified Hypercore compiler required')
    intervals=args['intervals']
    if not isinstance(intervals,list) or not 1<=len(intervals)<=512:
        raise ValueError('Expected 1 to 512 buffers')
    if any(not isinstance(row,list) or len(row)!=3 for row in intervals):
        raise ValueError('Expected [start, completion, bytes]')
    rows=[[args['budget'],args.get('alignment',256)],*intervals]
    if any(type(n)!=int or n<0 or n>=2**64 for row in rows for n in row):
        raise ValueError('Expected unsigned integers')
    with tempfile.TemporaryDirectory() as folder:
        path=Path(folder)/'buffers.txt'
        path.write_text('\n'.join(' '.join(map(str,row)) for row in rows))
        p=subprocess.run([core,'plan-memory',path],cwd=folder,capture_output=True,timeout=5)
        if p.returncode:
            raise ValueError(p.stderr[:512].decode('utf8','replace'))
        return json.loads(p.stdout)

def serve():
    for line in sys.stdin:
        rid=None
        try:
            req=json.loads(line)
            if 'id' not in req:
                continue
            rid=req['id']
            method=req['method']
            params=req.get('params',{})
            if method=='initialize':
                data={'protocolVersion':'2025-06-18','capabilities':{'tools':{}},
                      'serverInfo':{'name':'vay-perfect','version':'0.1'}}
            elif method=='ping':
                data={}
            elif method=='tools/list':
                data={'tools':[{'name':'vay_lookup','description':'Search bundled VAY documentation',
                    'inputSchema':{'type':'object','properties':{'query':{'type':'string'}},'required':['query']}}]}
                if (ROOT/'vay-form.exe').is_file() and digest(ROOT/'vay-form.exe') in (FORM_CORE,HYPER_CORE):
                    data['tools'].append({'name':'vay_form_info','description':'Inspect VAY numeric form slots, row IDs and UTF-8 offsets without running the app. Example @A.Form{total=price*quantity}',
                        'inputSchema':{'type':'object','properties':{'source':{'type':'string','maxLength':65536}},'required':['source'],'additionalProperties':False}})
                    if digest(ROOT/'vay-form.exe')==HYPER_CORE:
                        data['tools'].append({'name':'vay_plan_memory','description':'Estimate aligned arena offsets for [start, exclusive completion, bytes] triples. No GPU allocation or fit guarantee.',
                            'inputSchema':{'type':'object','properties':{'budget':{'type':'integer','minimum':0},'alignment':{'type':'integer','minimum':1},'intervals':{'type':'array','minItems':1,'maxItems':512,'items':{'type':'array','minItems':3,'maxItems':3,'items':{'type':'integer','minimum':0}}}},'required':['budget','intervals']}})
            elif method=='tools/call' and params.get('name')=='vay_plan_memory':
                data={'content':[{'type':'text','text':json.dumps(memory_plan(params['arguments']))}]}
            elif method=='tools/call' and params.get('name')=='vay_form_info':
                data={'content':[{'type':'text','text':json.dumps(form_info(params['arguments']['source']))}]}
            elif method=='tools/call' and params.get('name')=='vay_lookup':
                data={'content':[{'type':'text','text':knowledge(params['arguments']['query'])}]}
            else:
                print(json.dumps(dict(jsonrpc='2.0',id=rid,error=dict(code=-32601,message='Unknown method'))),flush=True)
                continue
            reply=dict(result=data)
        except Exception as e:
            reply=dict(error=dict(code=-32602,message=str(e)))
        print(json.dumps(dict(jsonrpc='2.0',id=rid,**reply)),flush=True)

def desktop():
    import tkinter as tk
    from tkinter import filedialog as fd, ttk
    from concurrent.futures import ThreadPoolExecutor
    import os
    window=tk.Tk()
    window.title('VAY Studio   /   Engineering tools')
    window.geometry('860x540')
    window.configure(bg='#16191e')
    bar=tk.Frame(window,bg='#16191e')
    bar.pack(fill='x',padx=16,pady=16)
    view=tk.Text(window,bg='#20242a',fg='#eef1f5',font=('Consolas',11),wrap='word',padx=18,pady=18,relief='flat')
    view.pack(fill='both',expand=True,padx=16,pady=(0,16))
    pool=ThreadPoolExecutor(1)
    def show(value):
        view.config(state='normal')
        view.delete('1.0','end')
        view.insert('end',value)
        view.config(state='disabled')
    def submit(fn):
        task=pool.submit(fn)
        show('Working locally...')
        def wait():
            if not task.done():
                window.after(100,wait)
                return
            try:
                value=task.result()
                if isinstance(value,Path):
                    report=value/('result.json' if (value/'result.json').exists() else 'project.json')
                    show(str(value)+'\n\n'+report.read_text(encoding='utf8'))
                    os.startfile(value)
                else:
                    show(value)
            except Exception as e:
                show(str(e))
        wait()
    def collect(ext):
        files=fd.askopenfilenames(filetypes=[('Inputs',ext)])
        if files:
            parent=fd.askdirectory(title='Choose output parent')
            if parent:
                submit(lambda:generate(list(map(Path,files)),Path(parent)))
    def test():
        src=fd.askopenfilename(filetypes=[('Generated Surface','*.vay')])
        if src:
            ref=fd.askopenfilename(title='Optional reference image. Cancel to skip comparison',filetypes=[('Images','*.png *.jpg *.jpeg')])
            submit(lambda:check(Path(src),ref))
    for title,ext in [('Picture to Pixel','*.png *.jpg *.jpeg'),('REMO-React','*.jsx *.tsx'),('REMO-Py','*.py')]:
        ttk.Button(bar,text=title,command=lambda x=ext:collect(x)).pack(side='left',padx=3)
    ttk.Button(bar,text='JustBuild check',command=test).pack(side='left',padx=3)
    query=ttk.Entry(bar,width=18)
    query.pack(side='left',padx=6)
    query.insert(0,'button')
    def search():
        term=query.get()
        submit(lambda:knowledge(term))
    ttk.Button(bar,text='VAY Perfect',command=search).pack(side='left')
    submit(lambda:'EXPERIMENTAL    /    Windows x64\n\nCompiler verified against local lock\n'+verify()[0]['sha256']+
        '\n\nImport text from images, static JSX or literal Python print calls.\nEach import creates a separate folder with editable screens and a mapping report.\n\nJustBuild tests generated text screens. It can compare a reference with a native snapshot.\n\nSearch the bundled documentation using VAY Perfect.')
    window.mainloop()

if __name__=='__main__':
    serve() if '--mcp' in sys.argv else desktop()
