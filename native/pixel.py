"""Pixel Copy. Local PNG/JPEG to VAY, via desktop, CLI or stdio MCP."""
import sys, json, os, subprocess, uuid, math
from pathlib import Path
from PIL import Image
base=Path(__file__).resolve().parent
actions=['paint','label','fullscreen','toggle','open','playing','previous','next','mute','seek','volume','repeat','shuffle','like','library','liked','recent','search','settings','menu','transport']
def recognize(file):
    ps=Path(os.environ['SystemRoot'])/'System32/WindowsPowerShell/v1.0/powershell.exe'
    try:
        result=subprocess.run([ps,'-NoProfile','-NonInteractive','-File',base/'pixel-ocr.ps1',file],capture_output=True,timeout=30,creationflags=0x8000000,check=True)
        return json.loads(result.stdout.decode('utf-8-sig'))
    except Exception:
        return None
def generate(inputs,parent,regions,ocr=True,build=False):
    if not 1<=len(inputs)<=16 or len(regions)>120:raise ValueError('1–16 images, up to 120 controls')
    images=[];area=0
    for file in inputs:
        with Image.open(file) as img:
            if img.format not in ('PNG','JPEG') or not all(100<=v<=4096 for v in img.size):raise ValueError('Use PNG or JPEG, 100–4096 px')
            area+=img.width*img.height
            if area>4096*4096:raise ValueError('Total image area exceeds atlas limit')
            images.append(img.convert('RGB'))
    w=max(i.width for i in images);h=max(i.height for i in images)
    cols=min(4096//w,math.ceil(math.sqrt(len(images))))
    rows=math.ceil(len(images)/cols)
    if rows*h>4096:raise ValueError('Combined atlas must fit 4096 x 4096')
    folder=Path(parent)/('Pixel-'+uuid.uuid4().hex[:16])
    folder.mkdir(mode=0o755)
    atlas=Image.new('RGB',(w*cols,h*rows))
    audio=any(r['action'] in actions[4:] for r in regions)
    lines=['@A.','Cn{}','Canvas{%d,%d}'%(w,h)]
    if audio:lines.append('Audio{}')
    lines.append('Initial{"page",1}')
    lines.append('Atlas{"screen.png",%d,%d}'%(cols,rows))
    words=[]
    for page,img in enumerate(images):
        atlas.paste(img,(page%cols*w,page//cols*h))
        tokens=recognize(inputs[page]) if ocr else None
        words.append(tokens)
        for token in tokens or []:
            x,y,rw,rh=(int(token[k]) for k in ('x','y','w','h'))
            box=img.crop((max(0,x-2),max(0,y-2),min(img.width,x+rw+2),min(img.height,y+rh+2)))
            if box.width and box.height:
                token['background']='#%02x%02x%02x'%box.getpixel((0,0))
                low,high=box.convert('L').getextrema()
                token['foreground']='#ffffff' if low+high<260 else '#121212'

        lines+=['When{"page",%d}'%(page+1),'Art{0,0,%d,%d,0,%d}'%(w,h,page)]
        for n,r in enumerate(regions):
            if not 0<=r.get('page',0)<len(images):raise ValueError('Unknown page')
            if r.get('page',0)!=page:continue
            x,y,rw,rh=[int(r[k]) for k in ('x','y','w','h')]
            if min(x,y)<0 or min(rw,rh)<1 or x+rw>img.width or y+rh>img.height:raise ValueError('Region outside image')
            box='%d,%d,%d,%d'%(x,y,rw,rh)
            a=r['action']
            if a in ('paint','label'):
                import re
                color=r.get('color','#%02x%02x%02x'%img.getpixel((x,y)))
                ink=r.get('ink','#ffffff')
                if not all(re.fullmatch('#[0-9a-fA-F]{6}',c) for c in (color,ink)):raise ValueError('Use #rrggbb')
                lines.append('Rect{%s,0,"%s"}'%(box,color))
                if a=='label':
                    matches=[t['text'] for t in tokens or [] if x<=t['x']+t['w']/2<x+rw and y<=t['y']+t['h']/2<y+rh]
                    value=r.get('text',' '.join(matches))
                    if not isinstance(value,str) or not value or len(value.encode())>512:raise ValueError('Provide text or select recognized words')
                    lines.append('Label{%s,%d,600,"%s",%s}'%(box,max(6,min(256,int(rh*.7))),ink,json.dumps(value,ensure_ascii=False)))
            elif a=='transport':
                if rw<960 or rh<60:raise ValueError('Transport needs a region at least 960 x 60')
                cx=x+rw//2
                cy=y+rh//2
                lines.extend(['When{"loaded",1}','Rect{%s,0,"#000000"}'%box,
                  'Label{%d,%d,%d,26,16,600,"#ffffff","$title"}'%(x+20,cy-24,rw//4-48),
                  'Label{%d,%d,%d,22,14,400,"#b3b3b3","$index"}'%(x+20,cy+2,rw//4-48),
                  'When{"playing",1}','Glyph{%d,%d,38,38,22,400,"#ffffff","E769"}'%(cx-19,cy-27),'End{}',
                  'When{"playing",0}','Glyph{%d,%d,38,38,22,400,"#ffffff","E768"}'%(cx-19,cy-27),'End{}',
                  'Meter{%d,%d,%d,16,"seek",0}'%(cx-rw//6,cy+11,rw//3),
                  'Label{%d,%d,55,21,13,400,"#bbbbbb","$time"}'%(cx-rw//6-50,cy+8),
                  'Label{%d,%d,55,21,13,400,"#bbbbbb","$length"}'%(cx+rw//6+12,cy+8)])
                for off,icon in [(-60,'E892'),(60,'E893'),(-110,'E8B1'),(110,'E8EE')]:
                    lines.append('Glyph{%d,%d,38,38,18,400,"#ffffff","%s"}'%(cx+off-19,cy-27,icon))
                lines.extend(['Glyph{%d,%d,32,32,17,400,"#ffffff","E767"}'%(x+rw-235,cy-16),
                  'Meter{%d,%d,112,20,"volume",68}'%(x+rw-193,cy-10),
                  'Glyph{%d,%d,36,36,18,400,"#ffffff","E740"}'%(x+rw-48,cy-18),'End{}'])
                for off,key in [(0,'playing'),(-60,'previous'),(60,'next'),(-110,'shuffle'),(110,'repeat')]:
                    lines.append('Tap{%d,%d,40,40,"%s",0}'%(cx+off-20,cy-28,key))
                lines.extend(['Tap{%d,%d,42,42,"fullscreen",0}'%(x+rw-51,cy-21),
                              'Tap{%d,%d,36,36,"mute",0}'%(x+rw-237,cy-18),
                              'Tap{%d,%d,%d,%d,"open",0}'%(x,y,rw//4,rh)])
            elif a=='page':
                t=int(r['target'])
                if not 0<=t<len(images):raise ValueError('Unknown destination')
                lines.append('Tap{%s,"page",%d}'%(box,t+1))
            elif a=='toggle':
                lines+=['Tap{%s,"switch%d",0}'%(box,n),'When{"switch%d",1}'%n,'Rect{%d,%d,%d,3,1,"#1ed760"}'%(x,max(y,y+rh-3),rw),'End{}']
            elif a in ('seek','volume'):lines.append('Meter{%s,"%s",%d}'%(box,a,68 if a=='volume' else 0))
            elif a in actions:lines.append('Tap{%s,"%s",0}'%(box,a))
            else:raise ValueError('Unknown action')
        lines.append('End{}')
    atlas.save(folder/'screen.png')
    if (folder/'screen.png').stat().st_size>16777216:raise ValueError('PNG exceeds 16 MB')
    source=folder/'screen.vay'
    source.write_text('\n'.join(lines)+'\n',encoding='utf8')
    (folder/'layout.json').write_text(json.dumps(dict(words=words,regions=regions,size=[w,h]),ensure_ascii=False,indent=2),encoding='utf8')
    if build:subprocess.run([base/'vay.exe','build',source,folder/'screen.exe'],check=True,timeout=90)
    return dict(source=str(source),words=[len(x) if x!=None else None for x in words],size=[w,h])
def server(root):
    root=root.resolve(strict=True)
    if not root.is_dir():raise ValueError('Expected workspace')
    def local(name):
        p=(root/name).resolve(strict=True)
        if not p.is_relative_to(root) or not p.is_file() or p.suffix.lower() not in ('.png','.jpg','.jpeg'):raise ValueError('Choose an image inside the configured workspace')
        return p
    fields={k:{'type':'integer','minimum':0} for k in ('x','y','w','h','page','target')}
    fields.update({k:{'type':'string'} for k in ('color','ink','text')})
    fields['action']={'enum':actions+['page']}
    tool={'name':'pixel_copy','description':'Convert local screenshots to VAY with OCR sidecar. Regions and page targets are zero-based. No execution.','inputSchema':{'type':'object','required':['images'],'properties':{'images':{'type':'array','items':{'type':'string'},'maxItems':16},'regions':{'type':'array','items':{'type':'object','properties':fields,'required':['x','y','w','h','action']}}}}}
    for line in sys.stdin:
        msg={}
        try:
            msg=json.loads(line)
            if 'id' not in msg:continue
            method=msg['method'];p=msg.get('params',{})
            if method=='initialize':data={'protocolVersion':'2024-11-05','capabilities':{'tools':{}},'serverInfo':{'name':'vay-pixel','version':'1.0'}}
            elif method=='ping':data={}
            elif method=='tools/list':data={'tools':[tool]}
            elif method=='tools/call' and p['name']=='pixel_copy':
                args=p['arguments']
                result=generate([local(i) for i in args['images']],root,args.get('regions',[]))
                data={'content':[{'type':'text','text':json.dumps(result)}]}
            else:raise ValueError('Unknown request')
            reply={'result':data}
        except Exception as e:reply={'error':{'code':-32602,'message':str(e)}}
        print(json.dumps(dict(jsonrpc='2.0',id=msg.get('id'),**reply)),flush=True)
def desktop():
    import tkinter as tk
    from tkinter import ttk,filedialog,messagebox,simpledialog,colorchooser
    from PIL import ImageTk
    app=tk.Tk();app.withdraw();app.title('VAY Studio   /   Pixel Copy')
    files=filedialog.askopenfilenames(title='Choose screens',filetypes=[('Screens','*.png *.jpg *.jpeg')])
    if not files:return
    app.deiconify()
    bar=ttk.Frame(app,padding=10);bar.pack(fill='x')
    canvas=tk.Canvas(app,bg='#121212',highlightthickness=0);canvas.pack(fill='both',expand=True)
    regions=[];pics=[];scales=[]
    for f in files:
        im=Image.open(f)
        if max(im.size)>4096 or len(files)>16:raise ValueError('Image size or count exceeds limit')
        width=im.width;im.thumbnail((1050,650));pics.append(ImageTk.PhotoImage(im));scales.append(width/im.width)
    def combo(label,options):
        ttk.Label(bar,text=label).pack(side='left',padx=6)
        c=ttk.Combobox(bar,values=options,width=11,state='readonly');c.current(0);c.pack(side='left');return c
    page=combo('Screen',list(range(1,len(files)+1)))
    action=combo('Drag to bind',actions+['page']);action.current(3);target=combo('Target',list(range(1,len(files)+1)))
    def redraw(*unused):
        i=page.current();pic=pics[i];canvas.config(width=pic.width(),height=pic.height());canvas.delete('all')
        canvas.create_image(0,0,anchor='nw',image=pic)
        for r in regions:
            if r['page']!=i:continue
            x,y,w,h=[r[k]/scales[i] for k in ('x','y','w','h')]
            canvas.create_rectangle(x,y,x+w,y+h,outline='#1ed760',width=2)
            canvas.create_text(x,y,anchor='sw',fill='#1ed760',text=r['action'])
    def start(e):canvas.origin=(e.x,e.y)
    def drag(e):
        canvas.delete('drag');canvas.create_rectangle(*canvas.origin,e.x,e.y,outline='white',tags='drag')
    def end(e):
        i=page.current();z=scales[i]
        x,y=canvas.origin;l,r=sorted((x,e.x));t,b=sorted((y,e.y))
        if r-l>3 and b-t>3:
            region=dict(page=i,x=round(l*z),y=round(t*z),w=round(r*z)-round(l*z),h=round(b*z)-round(t*z),action=action.get(),target=target.current())
            if action.get()=='paint':
                color=colorchooser.askcolor(title='Region fill')[1]
                if not color:return redraw()
                region['color']=color
            if action.get()=='label':
                value=simpledialog.askstring('Editable label','New text, or leave blank to use OCR')
                if value==None:return redraw()
                if value:region['text']=value
            regions.append(region)
        redraw()
    def export():
        dest=filedialog.askdirectory()
        if not dest:return
        try:
            result=generate([Path(f) for f in files],dest,regions,build=True)
            subprocess.Popen([base/'VayStudio.exe',result['source']]);app.destroy()
        except Exception as e:messagebox.showerror('Pixel Copy',str(e))
    ttk.Button(bar,text='Undo',command=lambda:(regions and regions.pop(),redraw())).pack(side='left',padx=8)
    ttk.Button(bar,text='Build and edit',command=export).pack(side='right')
    page.bind('<<ComboboxSelected>>',redraw);canvas.bind('<Button-1>',start);canvas.bind('<B1-Motion>',drag);canvas.bind('<ButtonRelease-1>',end)
    redraw();app.mainloop()
if __name__=='__main__':
    if len(sys.argv)==1:desktop()
    elif sys.argv[1]=='--mcp':server(Path(sys.argv[2]))
    else:
        cfg=json.loads(Path(sys.argv[1]).read_text(encoding='utf-8-sig'))
        print(generate([Path(f).resolve() for f in cfg['images']],Path(sys.argv[1]).resolve().parent,cfg.get('regions',[]),build='--build' in sys.argv))


