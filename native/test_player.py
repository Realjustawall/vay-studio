import ctypes as c,ctypes.wintypes as wt,subprocess,time,sys
u=c.windll.user32
u.SetProcessDPIAware()
p=subprocess.Popen(sys.argv[1:])
h=0
try:
 for _ in range(100):
  h=u.FindWindowExW(0,h,'VayGraphics',None)
  if not h:time.sleep(.05);continue
  pid=wt.DWORD();u.GetWindowThreadProcessId(h,c.byref(pid))
  if pid.value==p.pid:break
 assert h and pid.value==p.pid
 time.sleep(.85)
 def bounds():
  r=wt.RECT();u.GetClientRect(h,c.byref(r));return r.right,r.bottom
 def press(k):
  u.PostMessageW(h,256,k,0);time.sleep(.28)
 before=bounds()
 press(122)
 print('full',bounds(),flush=True)
 assert bounds()==(u.GetSystemMetrics(0),u.GetSystemMetrics(1))
 press(27)
 assert bounds()==before
 press(32);press(39);press(37);press(32)
 print('restored',bounds(),flush=True)
 u.PostMessageW(h,16,0,0);p.wait(5)
 assert p.returncode==0
finally:
 if p.poll() is None:p.terminate()
