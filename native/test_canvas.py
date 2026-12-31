import ctypes as c,ctypes.wintypes as wt,subprocess,time,sys
from PIL import Image
u=c.windll.user32;g=c.windll.gdi32
u.SetProcessDPIAware()
p=subprocess.Popen([sys.argv[1]])
time.sleep(.6)
h=0
while True:
 h=u.FindWindowExW(0,h,'VayGraphics',None)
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
im.save('E:/Codex-VAY/music-original.png')
def send(x,y,msg=513):
 z=min(w/1440,yh/900)
 x=round(x*z+(w-z*1440)/2)
 y=round(y*z+(yh-z*900)/2)
 u.SendMessageW(h,msg,0,x+(y<<16))
 time.sleep(.09)
 g.SelectObject(d,bmp);u.PrintWindow(h,d,3);g.SelectObject(d,old)
 g.GetDIBits(d,bmp,0,yh,pixels,info,0)
 return Image.frombytes('RGB',(w,yh),pixels.raw,'raw','BGRX')
yh=y
post=send(510,415,512)

post=send(510,415)
assert post.crop((w-285,95,w-120,205)).tobytes()!=im.crop((w-285,95,w-120,205)).tobytes(),'selection'
post=send(720,834);post=send(720,834,512)
post.thumbnail((1050,680));post.save('E:/Codex-VAY/music-selected.png')
print("Card selection OK")
child=u.FindWindowExW(h,0,'VayGraphics',None)
print(p.pid,child,w,y)
if '--close' in sys.argv:u.PostMessageW(h,16,0,0);p.wait(4)

