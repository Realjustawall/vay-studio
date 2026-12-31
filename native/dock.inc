int dockWidth=0;
int railOrder[]={0,OPEN,DEBUG,CHAT,PREVIEW,DATA};
int explorerX,explorerEdge,editorY,editorEnd,dragItem=-1,downX,downY,downAction=-1,overRail=-1;
int hoverX,hoverY,resizeX,resizeY;
bool sideRight=false,outputTop=false,pointerMoved=false,resizing=false;
const int railStep=46;
int railSlot(int x,int y){return x>=0&&x<48&&y>=42&&y<42+railStep*6?(y-42)/railStep:-1;}
void damage(int x,int y,int w,int h){
 RECT r={x,y,x+w,y+h};InvalidateRect(win,&r,FALSE);
}
void cursorDamage(){
 damage(ex,editorY-8,55,editorEnd-editorY+8);damage(Wd-260,H-24,260,24);
}
void layout();
void resizeNow(){
 KillTimer(win,7);resizing=false;
 if(drag)(preview?previewWidth:width)=clamp(dockWidth+(resizeX-edge)*(left?1:-1),250,max(250,Wd-sidebar-355));
 if(sideDrag)sideWidth=clamp(sideRight?Wd-resizeX+48:resizeX,185,348);
 if(bottomDrag)outputHeight=clamp(outputTop?resizeY-78:H-24-resizeY,95,max(95,H-255));
 layout();
}
void beginPanel(int which,int x,int y,int action=-1){
 dragItem=which;downX=hoverX=x;downY=hoverY=y;downAction=action;pointerMoved=false;SetCapture(win);
}
void command(int id);
void dockEnd(int x,int y){
 int which=dragItem,action=downAction;bool moved=pointerMoved;
 ReleaseCapture();
 if(moved){
  if(which<6){
   int dest=railSlot(x,y);
   if(dest>=0)swap(railOrder[which],railOrder[dest]);
   else if(railOrder[which]==0){sideRight=x>Wd/2;explorer=true;}
   else if(railOrder[which]==CHAT||railOrder[which]==PREVIEW){
    left=x<Wd/2;
    if(!chatOpen||preview!=(railOrder[which]==PREVIEW))command(railOrder[which]);
   }
  }else if(which==6)sideRight=x>Wd/2;
  else if(which==7)left=x<Wd/2;
  else if(which==8)outputTop=y<H/2;
  else if(which==9&&chatOpen)left=x>Wd/2;
 }else if(which<6&&railOrder[which]==0){explorer=toolMode?true:!explorer;toolMode=0;}
 else if(action==OPEN)command(203);
 else if(action>0)command(action);
 layout();
}
void dockHint(HDC dc){
 if(!pointerMoved||dragItem<0)return;
 RECT r={0,0,Wd,H};int slot=railSlot(hoverX,hoverY);
 if(slot>=0&&dragItem<6)r={2,42+slot*railStep,47,42+(slot+1)*railStep};
 else if(dragItem==8){r.left=ex;r.right=er;r.top=hoverY<H/2?78:H-outputHeight-24;r.bottom=r.top+outputHeight;}
 else {r.left=hoverX<Wd/2?48:Wd-230;r.right=r.left+226;r.top=40;r.bottom=H-24;}
 HBRUSH brush=CreateSolidBrush(RGB(87,159,255));FrameRect(dc,&r,brush);InflateRect(&r,-1,-1);FrameRect(dc,&r,brush);DeleteObject(brush);
}
bool fullscreen=false,priorExpand=false;
WINDOWPLACEMENT normalPlace={sizeof(normalPlace)};
void trueFullscreen(){
 if(!fullscreen){
  priorExpand=expanded;fullscreen=true;
  MONITORINFO mi={sizeof(mi)};GetWindowPlacement(win,&normalPlace);
  GetMonitorInfoW(MonitorFromWindow(win,MONITOR_DEFAULTTONEAREST),&mi);
  RECT r=mi.rcMonitor;
  SetWindowLongW(win,GWL_STYLE,GetWindowLongW(win,GWL_STYLE)&~WS_OVERLAPPEDWINDOW);
  SetWindowPos(win,HWND_TOP,r.left,r.top,r.right-r.left,r.bottom-r.top,SWP_FRAMECHANGED);
 }else{
  fullscreen=false;expanded=priorExpand;
  SetWindowLongW(win,GWL_STYLE,GetWindowLongW(win,GWL_STYLE)|WS_OVERLAPPEDWINDOW);
  SetWindowPlacement(win,&normalPlace);
  SetWindowPos(win,nullptr,0,0,0,0,SWP_NOMOVE|SWP_NOSIZE|SWP_NOZORDER|SWP_FRAMECHANGED);
 }
 layout();
}
bool prefs(bool write,bool reset=false,int slot=0){
 W section=slot?L"Layout"+to_wstring(slot):L"Workspace";
 bool ok=true;
 W path=dir+L"VayStudio.ini";
 if(slot&&!write&&!GetPrivateProfileIntW(section.c_str(),L"Saved",0,path.c_str()))return false;
 auto setting=[&](const wchar_t* name,int value,int fallback,int lo,int hi){
  if(write&&!WritePrivateProfileStringW(section.c_str(),name,to_wstring(value).c_str(),path.c_str()))ok=false;
  return write?value:reset?fallback:clamp((int)GetPrivateProfileIntW(section.c_str(),name,fallback,path.c_str()),lo,hi);
 };
 if(slot&&write&&!WritePrivateProfileStringW(section.c_str(),L"Saved",L"0",path.c_str()))return false;
 if(!slot&&!reset){
 autoSave=setting(L"AutoSave",autoSave,0,0,1);autoFill=setting(L"AutoFill",autoFill,1,0,1);
 }
 explorer=setting(L"ExplorerVisible",explorer,1,0,1);
 panel=setting(L"OutputVisible",panel,1,0,1);
 sideRight=setting(L"ExplorerRight",sideRight,0,0,1);
 left=setting(L"ToolsLeft",left,0,0,1);
 outputTop=setting(L"OutputTop",outputTop,0,0,1);
 sideWidth=setting(L"ExplorerWidth",sideWidth,236,185,348);
 previewWidth=setting(L"PreviewWidth",previewWidth,520,250,4096);
 width=setting(L"ChatWidth",width,310,250,4096);
 outputHeight=setting(L"OutputHeight",outputHeight,155,95,2160);
 int defaults[]={0,OPEN,DEBUG,CHAT,PREVIEW,DATA},order[6];bool valid=true;
 for(int i=0;i<6;i++){
  order[i]=setting((L"Button"+to_wstring(i)).c_str(),railOrder[i],defaults[i],0,PREVIEW);
  valid=valid&&find(defaults,defaults+6,order[i])!=defaults+6&&find(order,order+i,order[i])==order+i;
 }
 if(valid)copy(order,order+6,railOrder);
 if(slot&&write&&ok)setting(L"Saved",1,0,0,1);
 return ok;
}
enum {LAYOUT_SAVE=7601,LAYOUT_LOAD=7611,LAYOUT_RESET=7620,LAYOUT_MENU};
void changeLayout(int id){
 if(id==LAYOUT_MENU){
  HMENU m=CreatePopupMenu();
  for(int i=1;i<=3;i++){
   W caption=L"Restore layout "+to_wstring(i);
   AppendMenuW(m,MF_STRING,LAYOUT_LOAD+i-1,caption.c_str());
  }
  AppendMenuW(m,MF_SEPARATOR,0,nullptr);
  for(int i=1;i<=3;i++){
   W caption=L"Save current layout to "+to_wstring(i);
   AppendMenuW(m,MF_STRING,LAYOUT_SAVE+i-1,caption.c_str());
  }
  AppendMenuW(m,MF_SEPARATOR,0,nullptr);
  AppendMenuW(m,MF_STRING,LAYOUT_RESET,L"Reset layout\tCtrl+Shift+0");
  POINT pt;GetCursorPos(&pt);
  id=TrackPopupMenu(m,TPM_RETURNCMD|TPM_NONOTIFY,pt.x,pt.y,0,win,nullptr);
  DestroyMenu(m);
 }
 if(id>=LAYOUT_SAVE&&id<LAYOUT_SAVE+3){
  if(!prefs(true,false,id-LAYOUT_SAVE+1))
   MessageBoxW(win,L"Unable to write VayStudio.ini.",L"Save layout",MB_ICONERROR);
  return;
 }
 if(id==LAYOUT_RESET)prefs(false,true);
 else if(id>=LAYOUT_LOAD&&id<LAYOUT_LOAD+3){
  if(!prefs(false,false,id-LAYOUT_LOAD+1)){
   MessageBoxW(win,L"Save a layout to this slot first.",L"Restore layout",MB_OK);return;
  }
 }else return;
 expanded=false;layout();SetFocus(edit);
}
void savePlacement(){
 WINDOWPLACEMENT pos={sizeof(pos)};
 if(fullscreen)pos=normalPlace;
 else if(!GetWindowPlacement(win,&pos))return;
 auto r=pos.rcNormalPosition;
 int values[]={r.left,r.top,r.right,r.bottom,pos.showCmd==SW_SHOWMAXIMIZED||bool(pos.flags&WPF_RESTORETOMAXIMIZED)};
 W s;
 for(int n:values)s+=to_wstring(n)+L" ";
 WritePrivateProfileStringW(L"Window",L"Normal",s.c_str(),(dir+L"VayStudio.ini").c_str());
}
void showWorkspace(int requested){
 wchar_t data[160]={};
 GetPrivateProfileStringW(L"Window",L"Normal",L"",data,160,(dir+L"VayStudio.ini").c_str());
 WINDOWPLACEMENT pos={sizeof(pos)};
 RECT &r=pos.rcNormalPosition;
 int zoom=0;
 if((requested==SW_SHOWNORMAL||requested==SW_SHOWDEFAULT||requested==SW_SHOW)&&
    swscanf(data,L"%ld %ld %ld %ld %d",&r.left,&r.top,&r.right,&r.bottom,&zoom)==5){
  auto w=(long long)r.right-r.left,h=(long long)r.bottom-r.top;
  if(w>=800&&h>=460&&w<=32768&&h<=32768&&MonitorFromRect(&r,MONITOR_DEFAULTTONULL)){
   pos.showCmd=zoom?SW_SHOWMAXIMIZED:SW_SHOWNORMAL;
   if(SetWindowPlacement(win,&pos))return;
  }
 }
 ShowWindow(win,requested);
}
