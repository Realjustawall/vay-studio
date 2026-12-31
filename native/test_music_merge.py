import subprocess,time,sys,ctypes as c,ctypes.wintypes as wt,shutil,tempfile,struct
from pathlib import Path
u=c.windll.user32
app=Path(sys.argv[1]).resolve()
root=Path(tempfile.mkdtemp(dir=app.parent))
test=root/'music.exe'
shutil.copyfile(app,test)
def start(path=None):
 p=subprocess.Popen([test]+([] if not path else ['--folder',path]))
 processes.append(p)
 for _ in range(100):
  h=0
  while True:
   h=u.FindWindowExW(0,h,'VayGraphics',None)
   if not h:break
   pid=wt.DWORD();u.GetWindowThreadProcessId(h,c.byref(pid))
   if pid.value==p.pid:
    lib=u.FindWindowExW(h,0,'VayLocalLibrary',None)
    if lib:return p,h,lib
  time.sleep(.04)
 raise RuntimeError('no window')
def count(w):return u.SendMessageW(u.GetDlgItem(w[2],6),4100,0,0)
def close(w):
 u.PostMessageW(w[1],16,0,0);w[0].wait(8);assert not w[0].returncode
def done(w):
 for _ in range(120):
  if count(w)>0 and u.IsWindowEnabled(u.GetDlgItem(w[2],1)):return
  time.sleep(.06)
 raise RuntimeError('not complete')
processes=[]
try:
 a=start(sys.argv[2]);b=start(sys.argv[3])
 done(a);done(b);print('individual',count(a),count(b))
 close(a);close(b)
 w=start();done(w);print('merged and restored',count(w));assert count(w)==302
 u.SendMessageW(u.GetDlgItem(w[2],3),245,0,0);done(w)
 assert count(w)==302;close(w)
 print('duplicate-free refresh OK')
finally:
 for p in processes:
  if p.poll() is None:p.terminate()
