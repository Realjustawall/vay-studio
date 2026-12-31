"""Long-running playback test on silent audio fixtures only."""
import ctypes as c,ctypes.wintypes as wt,subprocess,time,sys,psutil
from pathlib import Path
u=c.windll.user32
u.SetProcessDPIAware()
exe=Path(sys.argv[1])
seconds=int(sys.argv[2])
p=subprocess.Popen([exe,'--folder',r'E:\Codex-VAY\audio-scale'])
process=psutil.Process(p.pid)
log=exe.parent/'soak.log'
def report(*fields):
 with log.open('a') as f:print(round(time.monotonic()-start,2),*fields,file=f)
def title():
 buf=c.create_unicode_buffer(300);u.GetWindowTextW(h,buf,300);return buf.value
def post(msg,a=0,b=0):u.PostMessageW(h,msg,a,b)
def click(x,y):
 rect=wt.RECT();u.GetClientRect(h,c.byref(rect))
 xy=int(x*rect.right/1440)+(int(y*rect.bottom/900)<<16)
 post(513,1,xy);post(514,0,xy)
start=time.monotonic()
try:
 h=0;lib=0;previous=0;steps=0;changes=0;name=''
 while time.monotonic()-start<seconds:
  assert p.poll()==None
  if not h:
   while True:
    h=u.FindWindowExW(0,h,'VayGraphics',None)
    if not h:break
    pid=wt.DWORD();u.GetWindowThreadProcessId(h,c.byref(pid))
    if pid.value==p.pid:break
   if not h:time.sleep(.02);continue
  if not lib:lib=u.FindWindowExW(h,0,'VayLocalLibrary',None)
  if not lib:time.sleep(.02);continue
  count=u.SendMessageW(u.GetDlgItem(lib,6),4100,0,0)
  if count!=previous:
   if not previous or count==300:report('scan',count)
   if not previous:
    assert 0<count<300
    u.PostMessageW(u.GetDlgItem(lib,4),245,0,0)
   previous=count
  if title()!=name:
   name=title();report('title',name.encode('ascii','replace'));changes+=1
  elapsed=time.monotonic()-start
  if elapsed>8:assert count==300 and 'silent' in name.lower() and not u.IsHungAppWindow(h)
  if elapsed>=steps*30:
   m=process.memory_info()
   report('sample',steps,round(m.rss/1048576,2),round(m.private/1048576,2),process.num_handles(),changes)
   if steps%4==1:u.ShowWindow(h,6)
   if steps%4==2:u.ShowWindow(h,9)
   if steps%4==3:click(764,831)
   steps+=1
  time.sleep(.02 if count<300 else .75)
 assert changes>max(2,seconds//20)
 post(16);p.wait(12)
 assert not p.returncode
 report('PASS',changes)
finally:
 if p.poll() is None:p.terminate()
