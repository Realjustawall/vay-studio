import ctypes as c,ctypes.wintypes as wt,subprocess,time,sys,statistics
u=c.windll.user32
p=subprocess.Popen([sys.argv[1],sys.argv[2]])
h=0
for _ in range(100):
 h=u.FindWindowExW(0,h,'VayNative',None)
 if not h:time.sleep(.045);continue
 pid=wt.DWORD();u.GetWindowThreadProcessId(h,c.byref(pid))
 if pid.value==p.pid:break
time.sleep(.5)
editor=u.FindWindowExW(h,0,'RichEdit50W',None)
assert editor
def test(msg,w,l,count):
 values=[]
 for _ in range(count):
  start=time.perf_counter()
  u.SendMessageW(h,msg,w,l)
  u.UpdateWindow(h)
  values.append((time.perf_counter()-start)*1000)
 print('ms median / max',round(statistics.median(values),3),round(max(values),3))
samples=[]
for j in range(12):
 u.SendMessageW(editor,177,4,4)
 start=time.perf_counter()
 u.SendMessageW(editor,194,1," ")
 u.SendMessageW(h,275,3,0)
 u.UpdateWindow(h)
 samples.append((time.perf_counter()-start)*1000)
 u.SendMessageW(editor,199,0,0)
 u.SendMessageW(h,275,3,0)
print('type and color ms median',round(statistics.median(samples),3))
test(275,3,0,6)
test(273,0x602<<16,editor,50)
u.PostMessageW(h,16,0,0);p.wait(5)
