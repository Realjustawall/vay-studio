import ctypes as c,ctypes.wintypes as wt,subprocess,time,sys
u=c.windll.user32
u.SetProcessDPIAware()
send=u.SendMessageW
def run(args):
 start=time.perf_counter()
 p=subprocess.Popen([sys.argv[1]]+args)
 try:
  while time.perf_counter()-start<20:
   h=0
   while True:
    h=u.FindWindowExW(0,h,'VayGraphics',None)
    if not h:break
    pid=wt.DWORD();u.GetWindowThreadProcessId(h,c.byref(pid))
    if pid.value==p.pid:break
   lib=u.FindWindowExW(h,0,'VayLocalLibrary',None) if h else 0
   get=lambda i:u.GetDlgItem(lib,i)
   count=lambda:send(get(6),4100,0,0)
   if lib and count()==300:break
   time.sleep(.015)
  assert lib and count()==300
  print('scan' if args else 'cached',round(time.perf_counter()-start,3))
  def click(i):
   send(get(i),245,0,0)
   time.sleep(.1)
  if not args and '--play' in sys.argv:
   click(4)
   assert not u.IsWindowVisible(lib)
   r=wt.RECT();u.GetClientRect(h,c.byref(r))
   z=min(r.right/1440,r.bottom/900)
   def tap(x,y):
    xy=int(x*r.right/1440)+(int(y*r.bottom/900)<<16)
    send(h,513,1,xy);send(h,514,0,xy);time.sleep(.13)
   tap(245,850)
   tap(764,832)
   tap(50,147)
   assert u.IsWindowVisible(lib)
   print('likes',count());assert count()==1
   click(12);print('recent',count());assert count()==2
   click(10);assert count()==300
   click(13);assert not u.IsWindowVisible(lib)
   tap(652,35);assert u.IsWindowVisible(lib)
  u.PostMessageW(h,16,0,0);p.wait(5)
 finally:
  if p.poll() is None:p.terminate()
if '--scan' in sys.argv:run(['--folder',sys.argv[2]])
run([])
