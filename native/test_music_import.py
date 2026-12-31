"""Exercise Windows player and shell dialogs with silent fixtures. Use a fresh test directory."""
import ctypes as c,ctypes.wintypes as wt,subprocess,time,sys,shutil
from pathlib import Path
u=c.windll.user32
u.SetProcessDPIAware()
send=u.SendMessageW
exe=Path(sys.argv[1]).resolve()
folder=Path(sys.argv[2]).resolve()
assert not (exe.parent/'VAY-Music.library').exists()
assert not (exe.parent/'VAY-Music.shared').exists()
def wait(fn,seconds=6):
 end=time.monotonic()+seconds
 while time.monotonic()<end:
  val=fn()
  if val:return val
  time.sleep(.05)
 raise AssertionError('Timed out: '+str(fn))
def top(cls):
 h=0
 while True:
  h=u.FindWindowExW(0,h,cls,None)
  if not h:return 0
  pid=wt.DWORD();u.GetWindowThreadProcessId(h,c.byref(pid))
  if pid.value==p.pid:return h
def start():
 global h,lib,p
 p=subprocess.Popen([exe])
 h=wait(lambda:top('VayGraphics'))
 lib=wait(lambda:u.FindWindowExW(h,0,'VayLocalLibrary',None))
 wait(lambda:u.IsWindowVisible(lib))
 u.SetWindowPos(h,0,-4000,30,0,0,21)
def close():
 u.PostMessageW(h,16,0,0);assert p.wait(12)==0
def title():
 buf=c.create_unicode_buffer(1024);u.GetWindowTextW(h,buf,1024);return buf.value
def get(i):return u.GetDlgItem(lib,i)
def click(i):u.PostMessageW(get(i),245,0,0)
def tap(x,y):
 print('tap',x,y, 'enabled',u.IsWindowEnabled(h),'visible',u.IsWindowVisible(h),flush=True)
 r=wt.RECT();u.GetClientRect(h,c.byref(r))
 xy=int(x*r.right/1440)+(int(y*r.bottom/900)<<16)
 u.PostMessageW(h,513,1,xy);u.PostMessageW(h,514,0,xy);time.sleep(.35)
def dialog(path):
 d=wait(lambda:top('#32770'))
 time.sleep(.45)
 children=[]
 @c.WINFUNCTYPE(c.c_bool,wt.HWND,wt.LPARAM)
 def enum(child,unused):
  b=c.create_unicode_buffer(100);u.GetClassNameW(child,b,100)
  if b.value=='Edit' and u.IsWindowVisible(child):children.append(child)
  return True
 for attempt in range(40):
  u.EnumChildWindows(d,enum,0)
  if children:break
  time.sleep(.1)
 if not children:
  b=c.create_unicode_buffer(100);u.GetWindowTextW(d,b,100)
  raise AssertionError("No visible file input: "+b.value)
 send(children[-1],12,0,str(path));time.sleep(.2)
 u.PostMessageW(u.GetDlgItem(d,1),245,0,0)
 wait(lambda:not u.IsWindow(d) and u.IsWindowEnabled(h));time.sleep(.35)
def count():return send(get(6),4100,0,0)
def row(n):
 coords=80+((n*52+20)<<16)
 u.PostMessageW(get(6),513,1,coords);u.PostMessageW(get(6),514,0,coords)
def info(label):print(label,count(),title().encode('ascii','replace'),flush=True)
try:
 start()
 click(1);dialog(folder/'Disc-0')
 wait(lambda:count()==50 and u.IsWindowEnabled(get(1)));info('Folder A')
 assert 'Silent-' not in title()
 row(0);wait(lambda:'Silent-' in title());first=title();info('First click')
 click(1);dialog(folder/'Disc-1')
 wait(lambda:count()==100 and u.IsWindowEnabled(get(1)));assert title()==first;info('Folder B during play')
 tap(239,95);dialog(folder/'Disc-2'/'Silent-100.mp3')
 wait(lambda:count()==101);assert title()==first;info('Add')
 click(5);dialog(folder/'Disc-2'/'Silent-100.mp3');time.sleep(.3)
 assert count()==101;info('Duplicate')
 click(5);dialog(folder/'Disc-2'/'Silent-101.mp3')
 wait(lambda:count()==102);info('Add files')
 send(get(7),12,0,'Silent-101');wait(lambda:count()==1);row(0);wait(lambda:'Silent-101' in title());info('Change track')
 close();start();wait(lambda:count()==102);info('Persisted')
 click(3);time.sleep(.5);assert count()==102;info('Refresh')
 click(4);wait(lambda:'Silent-' in title());info('Play now')
 click(13);wait(lambda:not u.IsWindowVisible(lib));tap(660,35);wait(lambda:u.IsWindowVisible(lib))
 close()
finally:
 if p.poll()==None:p.terminate()

