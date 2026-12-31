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
 if(drag)(preview?previewWidth:width)+=(resizeX-edge)*(left?1:-1);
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
void prefs(bool write,bool reset=false){
 W path=dir+L"VayStudio.ini";
 auto setting=[&](const wchar_t* name,int value,int fallback,int lo,int hi){
  if(write)WritePrivateProfileStringW(L"Workspace",name,to_wstring(value).c_str(),path.c_str());
  return write?value:reset?fallback:clamp((int)GetPrivateProfileIntW(L"Workspace",name,fallback,path.c_str()),lo,hi);
 };
 autoSave=setting(L"AutoSave",autoSave,0,0,1);autoFill=setting(L"AutoFill",autoFill,1,0,1);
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
}
