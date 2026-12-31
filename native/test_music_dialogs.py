import ctypes as c,ctypes.wintypes as wt,subprocess,time,sys
u=c.windll.user32
p=subprocess.Popen([sys.argv[1]])
def find(cls):
 h=0
 while True:
  h=u.FindWindowExW(0,h,cls,None)
  if not h:return 0
  pid=wt.DWORD();u.GetWindowThreadProcessId(h,c.byref(pid))
  if pid.value==p.pid:return h
try:
 time.sleep(.7)
 root=find('VayGraphics')
 h=u.FindWindowExW(root,0,'VayLocalLibrary',None)
 assert root and h
 get=lambda i:u.GetDlgItem(h,i)
 for i in [1,5]:
  u.PostMessageW(get(i),245,0,0)
  for _ in range(60):
   time.sleep(.06)
   dlg=find('#32770')
   if dlg:break
  assert dlg,i
  time.sleep(.3)
  u.PostMessageW(dlg,16,0,0)
  time.sleep(.45)
  assert not find('#32770')
  print('dialog',i,'OK')
 for i,num in [(11,1),(12,4),(10,300)]:
  u.SendMessageW(get(i),245,0,0)
  count=u.SendMessageW(get(6),4100,0,0)
  print(i,count)
  assert count==num
 u.SendMessageW(get(3),245,0,0)
 time.sleep(.65)
 assert u.IsWindowEnabled(get(1)) and u.SendMessageW(get(6),4100,0,0)==300
 print('refresh OK')
 u.PostMessageW(root,16,0,0);p.wait(5)
finally:
 if p.poll() is None:p.terminate()

