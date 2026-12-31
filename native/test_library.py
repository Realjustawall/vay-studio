import ctypes as c,ctypes.wintypes as wt,subprocess,time,sys
from PIL import Image
u=c.windll.user32;g=c.windll.gdi32
u.SetProcessDPIAware()
p=subprocess.Popen([sys.argv[1]]+sys.argv[3:])
time.sleep(2)
h=0
while True:
 h=u.FindWindowExW(0,h,'VayGraphics',None)
 if not h:raise Exception(p.poll())
 pid=wt.DWORD();u.GetWindowThreadProcessId(h,c.byref(pid))
 if pid.value==p.pid:break
owner=h;h=u.FindWindowExW(owner,0,'VayLocalLibrary',None);assert h
r=wt.RECT();u.GetClientRect(h,c.byref(r));w,y=r.right,r.bottom
a=u.GetDC(h);d=g.CreateCompatibleDC(a);bmp=g.CreateCompatibleBitmap(a,w,y);old=g.SelectObject(d,bmp)
u.PrintWindow(h,d,3);g.SelectObject(d,old)
info=(c.c_int*10)(40,w,-y,0x200001)
pixels=c.create_string_buffer(w*y*4)
g.GetDIBits(d,bmp,0,y,pixels,info,0)
im=Image.frombytes('RGB',(w,y),pixels.raw,'raw','BGRX')
im.thumbnail((1150,720));im.save('E:/Codex-VAY/library.png')
child=u.FindWindowExW(h,0,'VayLocalLibrary',None)
print(p.pid,child,w,y)
if '--close' in sys.argv:u.PostMessageW(owner,16,0,0);p.wait(4)


