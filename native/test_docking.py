import ctypes as c,ctypes.wintypes as wt,subprocess,time,sys
from PIL import Image
u=c.windll.user32;g=c.windll.gdi32
u.SetProcessDPIAware()
p=subprocess.Popen([sys.argv[1]])
time.sleep(2.7)
h=0
while True:
 h=u.FindWindowExW(0,h,'VayNative',None)
 if not h:raise Exception(p.poll())
 pid=wt.DWORD();u.GetWindowThreadProcessId(h,c.byref(pid))
 if pid.value==p.pid:break
r=wt.RECT();u.GetClientRect(h,c.byref(r));w,y=r.right,r.bottom
a=u.GetDC(h);d=g.CreateCompatibleDC(a);bmp=g.CreateCompatibleBitmap(a,w,y);old=g.SelectObject(d,bmp)
u.PrintWindow(h,d,3);g.SelectObject(d,old)
info=(c.c_int*10)(40,w,-y,0x200001)
pixels=c.create_string_buffer(w*y*4)
g.GetDIBits(d,bmp,0,y,pixels,info,0)
im=Image.frombytes('RGB',(w,y),pixels.raw,'raw','BGRX')

child=u.FindWindowExW(h,0,'VayGraphics',None)

assert child
def click(hwnd,x,y):
 for m in [513,514]:u.SendMessageW(hwnd,m,int(m==513),x+(y<<16))
def inside(hwnd):
 r=wt.RECT();u.GetClientRect(hwnd,c.byref(r));return r.right,r.bottom
def txt(hwnd):
 b=c.create_unicode_buffer(16000);u.SendMessageW(hwnd,13,16000,b);return b.value
def key(id):
 u.SendMessageW(h,273,id,0)
def shot():
 u.PrintWindow(h,d,3)
def capture():
 g.SelectObject(d,bmp);shot();g.SelectObject(d,old)
 g.GetDIBits(d,bmp,0,y,pixels,info,0)
 return Image.frombytes('RGB',(w,y),pixels.raw,'raw','BGRX')
def position(hwnd):
 r=wt.RECT();u.GetWindowRect(hwnd,c.byref(r))
 a=wt.POINT(r.left,r.top)
 u.ScreenToClient(h,c.byref(a))
 return a.x,a.y
def drag(x1,y1,x2,y2):
 u.SendMessageW(h,513,1,x1+(y1<<16))
 u.SendMessageW(h,512,1,x2+(y2<<16))
 u.SendMessageW(h,514,0,x2+(y2<<16))
 time.sleep(.09)
files=u.FindWindowExW(h,u.GetDlgItem(h,303),'ListBox',None)
editor=u.FindWindowExW(h,0,'RichEdit50W',None)
assert editor and files
print("drag baseline",position(files),position(child),position(editor))
drag(w-462,55,80,220)
print("preview",position(child))
assert position(child)[0]<400
drag(position(child)[0]+15,53,w-30,210)
assert position(child)[0]>400
drag(100,50,w-20,200)
print("explorer",position(files))
assert position(files)[0]>w-300
drag(position(files)[0]+30,53,10,400)
assert position(files)[0]<100
drag(256,y-160,360,100)
print("editor",position(editor))
assert position(editor)[1]>170
drag(256,95,340,y-20)
assert position(editor)[1]<100
drag(21,64,20,110)
drag(21,110,20,64)
print("panel drag, restore OK")
print('live',inside(child))
cw,ch=inside(child)
click(child,cw//2,ch-202)
time.sleep(.25)
assert capture().getpixel((w-210,220))!=im.getpixel((w-210,220))
print('night toggle OK')
key(108);time.sleep(.4)
assert not u.IsWindow(child)
key(109)
editor=u.FindWindowExW(h,0,'RichEdit50W',None)
assert editor
before=txt(editor)
assert 'Solstice' in before
u.SendMessageW(editor,177,0,0)
u.SendMessageW(editor,194,1,'X')
time.sleep(.35)
assert txt(editor)=='X'+before
u.SendMessageW(editor,199,0,0)
assert txt(editor)==before
print('edit / highlight / undo OK')
key(110)
w0,h0=inside(editor)
key(112)
assert inside(editor)[1]>h0
key(112)
print('output / dock OK')
files=u.FindWindowExW(h,u.GetDlgItem(h,303),'ListBox',None)
idx=u.SendMessageW(files,0x1a2,-1,'orbit.vay')
assert idx>=0
u.SendMessageW(files,0x186,idx,0)
u.SendMessageW(h,273,65536,files)
assert 'Orbit' in txt(editor)
print("Switch file OK")
u.PostMessageW(h,16,0,0)
p.wait(4)
assert p.returncode==0


