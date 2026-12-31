import ctypes as c,ctypes.wintypes as wt,subprocess,time,sys
from PIL import Image
u=c.windll.user32;g=c.windll.gdi32
u.SetProcessDPIAware()
p=subprocess.Popen([sys.argv[1],'--showcase'])
time.sleep(4)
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
im.thumbnail((1150,720));im.save('E:/Codex-VAY/workbench.png')
child=u.FindWindowExW(h,0,'VayGraphics',None)
print(p.pid,child,w,y)
assert child
def size(hwnd):
 r=wt.RECT();u.GetClientRect(hwnd,c.byref(r));return r.right
small=size(child)
def click(x,y):
 for m in [513,514]:u.SendMessageW(h,m,int(m==513),x+(y<<16))
 time.sleep(.35)
click(w-35,94)
print(small,size(child),w)
assert size(child)==w
click(w-35,21)
assert size(child)==small
if '--close' in sys.argv:u.PostMessageW(h,16,0,0);p.wait(4)
