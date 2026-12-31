import ctypes as c,ctypes.wintypes as wt,subprocess,time,sys
u=c.windll.user32
u.SetProcessDPIAware()
p=subprocess.Popen([sys.argv[1],'--database',sys.argv[2]])
try:
 time.sleep(1.5)
 h=0
 while True:
  h=u.FindWindowExW(0,h,'VayNative',None)
  if not h:raise Exception(p.poll())
  pid=wt.DWORD();u.GetWindowThreadProcessId(h,c.byref(pid))
  if pid.value==p.pid:break
 def widget(id):return u.GetDlgItem(h,id)
 def txt(hwnd):
  b=c.create_unicode_buffer(2048);u.SendMessageW(hwnd,13,2048,b);return b.value
 def select():
  u.SendMessageW(widget(303),0x186,0,0)
  u.SendMessageW(h,273,303+(2<<16),widget(303))
 def click(x,y):
  for m in (513,514):u.SendMessageW(h,m,int(m==513),x+(y<<16))
 print(txt(widget(302)))
 assert '50 rows' in txt(widget(302))
 select()
 edits=[];ed=0
 while True:
  ed=u.FindWindowExW(h,ed,'Edit',None)
  if not ed:break
  edits.append(txt(ed))
 assert any('body' in t.lower() for t in edits)
 u.SendMessageW(widget(307),245,0,0);time.sleep(.6)
 print(txt(widget(302)));assert 'Page 2' in txt(widget(302))
 u.SendMessageW(widget(301),12,0,'zzz-nonexistent-8877')
 time.sleep(.8);assert '0 rows' in txt(widget(302))
 click(24,110)
 time.sleep(.3);u.SendMessageW(widget(301),12,0,'Moonlight')
 time.sleep(.7)
 print(txt(widget(302)));assert u.SendMessageW(widget(303),0x18B,0,0)>0
 select()
 ed=u.FindWindowExW(h,0,'RichEdit50W',None)
 selection=u.SendMessageW(ed,176,0,0)
 assert (selection>>16)-(selection&65535)==9
 print('Search jump OK')
 u.PostMessageW(h,16,0,0);p.wait(4)
finally:
 if p.poll() is None:p.terminate()
