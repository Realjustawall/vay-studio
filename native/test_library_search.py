import ctypes as c,ctypes.wintypes as wt,subprocess,time,sys
u=c.windll.user32
p=subprocess.Popen([sys.argv[1]])
try:
 time.sleep(.8)
 h=0
 while True:
  h=u.FindWindowExW(0,h,'VayGraphics',None)
  if not h:raise Exception(p.poll())
  pid=wt.DWORD();u.GetWindowThreadProcessId(h,c.byref(pid))
  if pid.value==p.pid:break
 owner=h;h=u.FindWindowExW(owner,0,'VayLocalLibrary',None);assert h
 get=lambda id:u.GetDlgItem(h,id)
 send=u.SendMessageW
 count=lambda:send(get(6),4100,0,0)
 print('restart:',count())
 assert count()==300
 assert send(get(8),0x146,0,0)==7
 send(get(8),0x14e,6,0)
 send(h,273,8+(1<<16),get(8))
 print('folder:',count())
 assert count()==50
 send(get(7),12,0,'Silent-299')
 time.sleep(.4)
 print('search:',count())
 assert count()==1
 if '--play' in sys.argv:
  u.PostMessageW(get(7),256,13,0);time.sleep(.1)
  u.PostMessageW(get(6),256,13,0);time.sleep(1)
  assert not u.IsWindowVisible(h)
  print('Play selection OK')
 u.PostMessageW(owner,16,0,0)
 p.wait(4)
finally:
 if p.poll() is None:p.terminate()
