#include <tom.h>
#include <dwmapi.h>
#include <uxtheme.h>
#include <cwctype>

constexpr int PREVIEW=201;
bool expanded=false;
int sidebar=236,ex,er,cx,H,Wd,bottom,outputHeight=155,fileEnd,sideWidth=236;
bool explorer=true,preview=false,bottomDrag=false,sideDrag=false;
int previewWidth=520;
HWND live=nullptr;
DWORD livePid=0;
HANDLE liveProcess=nullptr;W previewFile;int retries;
HFONT tiny,rail,icon,codeSmall;
vector<pair<W,int>> outline;
COLORREF canvas=RGB(24,25,27),sheet=RGB(31,32,34),line=RGB(49,51,55),ink=RGB(230,233,240),dim=RGB(160,167,180),accent=RGB(105,172,255);
#include "dock.inc"
void layout(){
 RECT r;GetClientRect(win,&r);int w=Wd=r.right,h=H=r.bottom;
 if(w<600||h<300)return;
 if(expanded&&preview&&chatOpen&&live&&IsWindow(live)){
  for(auto c:buttons)ShowWindow(c,SW_HIDE);
  for(HWND c:{edit,logbox,files,chat,ask,queryBox,matchesBox,infoBox,connectBtn,backPage,nextPage,tablesBox})ShowWindow(c,SW_HIDE);
  SetWindowPos(live,HWND_TOP,0,39,w,h-39,SWP_NOACTIVATE|SWP_ASYNCWINDOWPOS|SWP_SHOWWINDOW);
  InvalidateRect(win,nullptr,FALSE);return;
 }
 expanded=false;ShowWindow(edit,SW_SHOWNA);
 int size=preview?previewWidth:width;
 sidebar=explorer&&(w>=975||toolMode)?(toolMode?max(300,sideWidth):sideWidth):48;
 if(w<975&&toolMode&&chatOpen)sidebar=244;
 size=clamp(size,250,max(250,w-sidebar-355));
 int cw=dockWidth=chatOpen?size:0;
 int start=sideRight?48:sidebar,end=sideRight?w-sidebar+48:w;
 explorerX=sideRight?end-48:0;explorerEdge=sideRight?end:sidebar;
 ex=start+(left?cw:0);er=end-10-(left?0:cw);cx=left?start:end-cw;
 edge=left?ex-5:er+5;
 int oh=panel?min(outputHeight,h-255):0;
 bottom=outputTop?78:h-24-oh;
 editorY=88+(outputTop?oh:0);editorEnd=outputTop?h-24:bottom;
 int places[][4]={{w/2-162,6,324,26},{er-72,46,28,25},{er-38,46,28,25},{w-89,6,78,26},{w-165,6,70,26},{ex+87,bottom+2,75,26},{6,242,33,34},{6,170,33,34},{cx+cw-74,45,28,25},{cx+cw-40,45,28,25},{cx+cw-77,h-87,58,42},{6,h-67,33,34}};
 for(int i=0;i<12;i++){
  auto a=places[i];MoveWindow(buttons[i],a[0],a[1],a[2],a[3],TRUE);
  bool visible=i==6||i==7?false:i==5?panel:i==8||i==9?chatOpen:i==10?chatOpen&&!preview:true;
  ShowWindow(buttons[i],visible?SW_SHOWNA:SW_HIDE);
 }
 int rows=min(10,max(2,(int)SendMessageW(files,LB_GETCOUNT,0,0)));
 fileEnd=104+rows*30;
 bool tool=toolMode&&sidebar>48,db=tool&&toolMode==DATA;
 for(HWND c:{queryBox,matchesBox,infoBox,connectBtn})ShowWindow(c,tool?SW_SHOWNA:SW_HIDE);
 for(HWND c:{tablesBox,backPage,nextPage})ShowWindow(c,db?SW_SHOWNA:SW_HIDE);
 if(tool){
  int x=explorerX+58,sw=sidebar-70,y=db?151:117;
  MoveWindow(connectBtn,x,79,sw,29,TRUE);MoveWindow(tablesBox,x,116,sw,260,TRUE);
  MoveWindow(queryBox,x,y,sw,27,TRUE);MoveWindow(infoBox,x,y+35,sw,21,TRUE);
  MoveWindow(matchesBox,x,y+60,sw,max(48,h-y-(db?134:94)),TRUE);
  MoveWindow(backPage,x,h-65,sw/2-4,29,TRUE);MoveWindow(nextPage,x+sw/2+4,h-65,sw/2-4,29,TRUE);
 }
 ShowWindow(files,!tool&&sidebar>48?SW_SHOWNA:SW_HIDE);
 if(sidebar>48)MoveWindow(files,explorerX+56,104,sidebar-66,rows*30,TRUE);
 MoveWindow(edit,ex+55,editorY,er-ex-60,editorEnd-editorY-6,TRUE);
 ShowWindow(logbox,panel?SW_SHOWNA:SW_HIDE);
 if(panel)MoveWindow(logbox,ex+17,bottom+42,er-ex-34,oh-52,TRUE);
 for(HWND c:{chat,ask})ShowWindow(c,chatOpen&&!preview?SW_SHOWNA:SW_HIDE);
 if(chatOpen&&!preview){
  MoveWindow(chat,cx+16,122,cw-42,h-239,TRUE);
  MoveWindow(ask,cx+18,h-85,cw-104,42,TRUE);
 }
 if(live&&IsWindow(live)){
  SetWindowPos(live,HWND_TOP,cx+1,109,max(0,cw-12),h-134,SWP_NOACTIVATE|SWP_ASYNCWINDOWPOS|(preview&&chatOpen?SWP_SHOWWINDOW:SWP_HIDEWINDOW));
 }
 InvalidateRect(win,nullptr,FALSE);
}
void stopLive(){
 expanded=false;KillTimer(win,4);if(live&&IsWindow(live))PostMessageW(live,WM_CLOSE,0,0);
 if(liveProcess){
  DWORD wait=MsgWaitForMultipleObjects(1,&liveProcess,FALSE,100,QS_SENDMESSAGE);
  for(int k=0;k<12&&wait==WAIT_OBJECT_0+1;k++){
   MSG message;PeekMessageW(&message,nullptr,0,0,PM_NOREMOVE);
   wait=MsgWaitForMultipleObjects(1,&liveProcess,FALSE,100,QS_SENDMESSAGE);
  }
  if(wait==WAIT_OBJECT_0&&!previewFile.empty())DeleteFileW(previewFile.c_str());
  CloseHandle(liveProcess);liveProcess=nullptr;
 }
 live=nullptr;livePid=0;previewFile.clear();
}
void embed(W path){
 stopLive();STARTUPINFOW si={sizeof(si)};PROCESS_INFORMATION pi={};
 W cmd=L"\""+path+L"\" --embed "+to_wstring((UINT_PTR)win);
 if(CreateProcessW(path.c_str(),cmd.data(),nullptr,nullptr,FALSE,0,nullptr,dir.c_str(),&si,&pi)){
  livePid=pi.dwProcessId;CloseHandle(pi.hThread);liveProcess=pi.hProcess;previewFile=path;retries=0;SetTimer(win,4,40,nullptr);
 }
}
W colored;
void highlight(){
 if(loading)return;
 loading=true;
 W s=text(edit);modified=s!=savedText;
 s.erase(remove(s.begin(),s.end(),L'\r'),s.end());
 if(s==colored){loading=false;damage(ex,39,er-ex,40);return;}
 size_t from=0,endPos=s.size(),oldEnd=colored.size();
 while(from<endPos&&from<oldEnd&&colored[from]==s[from])++from;
 while(endPos>from&&oldEnd>from&&colored[oldEnd-1]==s[endPos-1]){--oldEnd;--endPos;}
 while(from&&s[from-1]!='\n')--from;
 while(endPos<s.size()&&s[endPos]!='\n')++endPos;
 colored=s;outline.clear();
 if(s.size()>100000){loading=false;return;}
 s.erase(remove(s.begin(),s.end(),L'\r'),s.end());
 int ln=0;size_t offset=0;W row;
 while(offset<s.size()){size_t end=s.find(L'\n',offset);row=s.substr(offset,end-offset);offset+=row.size()+1;
  size_t start=row.find(L"Bx{\"");
  if(row.find(L"Canvas{")!=W::npos)outline.push_back({L"Canvas",ln});
  else if(row.find(L"Label{")!=W::npos&&row.find(L",700,")!=W::npos){
   size_t a=row.find(L"\",\"");if(a!=W::npos)outline.push_back({row.substr(a+3,row.find(L'"',a+3)-a-3),ln});
  }else if(start!=W::npos){
   start=row.find(L"\",\"",start+4);
   if(start!=W::npos)outline.push_back({row.substr(start+3,row.find(L'"',start+3)-start-3),ln});
  }else if((start=row.find(L"Ui{\""))!=W::npos)outline.push_back({row.substr(start+4,row.find(L'"',start+4)-start-4),ln});
  ++ln;
 }
 IUnknown *ole=nullptr;ITextDocument *doc=nullptr;
 const IID iid={0x8cc497c0,0xa1df,0x11ce,{0x80,0x98,0,0xaa,0,0x47,0xbe,0x5d}};
 if(SendMessageW(edit,EM_GETOLEINTERFACE,0,(LPARAM)&ole)&&ole){ole->QueryInterface(iid,(void**)&doc);ole->Release();}
 if(doc){
  long unused;doc->Freeze(&unused);doc->Undo(tomSuspend,nullptr);
  auto paint=[&](int a,int b,COLORREF color){
   ITextRange *range=nullptr;ITextFont *font=nullptr;
   if(b>a&&SUCCEEDED(doc->Range(a,b,&range))&&range){
    if(SUCCEEDED(range->GetFont(&font))&&font){font->SetForeColor(color);font->Release();}
    range->Release();
   }
  };
  paint(from,endPos,ink);
  for(size_t p=from;p<endPos;){
   size_t a=p;wchar_t c=s[p++];COLORREF color;
   if(c=='"'){
    while(p<s.size()){wchar_t ch=s[p++];if(ch=='\\'&&p<s.size())++p;else if(ch=='"'||ch=='\n')break;}
    color=RGB(227,153,118);
   }else if(iswalpha(c)||c=='@'){
    while(p<s.size()&&iswalnum(s[p]))++p;color=RGB(109,190,249);
   }else if(iswdigit(c)){while(p<s.size()&&iswdigit(s[p]))++p;color=RGB(170,213,165);}
   else continue;
   paint(a,p,color);
  }
  doc->Undo(tomResume,nullptr);doc->Unfreeze(&unused);doc->Release();
 }
 loading=false;damage(ex,39,er-ex,40);damage(explorerX+50,fileEnd,sidebar-50,H-fileEnd);cursorDamage();
}


bool completeVay(HWND h,bool manual){
 if(file.size()<4||_wcsicmp(file.c_str()+file.size()-4,L".vay"))return false;
 CHARRANGE sel;SendMessageW(h,EM_EXGETSEL,0,(LPARAM)&sel);
 if(sel.cpMin!=sel.cpMax)return false;
 WCHAR buf[40]={};TEXTRANGEW range={{max(0L,sel.cpMin-32),sel.cpMin},buf};
 SendMessageW(h,EM_GETTEXTRANGE,0,(LPARAM)&range);W prefix=buf;
 size_t start=prefix.find_last_not_of(L"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ");
 if(start!=W::npos)prefix.erase(0,start+1);
 if(!manual&&prefix.size()<2)return false;
 const WCHAR* values[]={L"Kit{5861,\"Studio controls\"}",L"Canvas{1440,900}",L"Rect{20,20,240,64,12,\"#232323\"}",L"Label{30,20,220,64,16,600,\"#ffffff\",\"Title\"}",L"Tap{20,20,240,64,\"active\",0}",L"When{\"active\",1}",L"End{}",L"Audio{}",L"Atlas{\"covers.png\",4,4}",L"Art{20,20,64,64,8,0}",L"Meter{20,90,300,24,\"volume\",68}",L"Fade{0,0,420,300,12,\"#392762\",\"#121212\"}",L"Initial{\"page\",1}",L"Viewport{849,510,720}"};
 HMENU menu=CreatePopupMenu();int count=0,id=0,n=0;
 for(auto item:values){++n;if(!_wcsnicmp(item,prefix.c_str(),prefix.size())){id=n;count++;AppendMenuW(menu,MF_STRING,n,item);}}
 if(manual&&count){POINT point={};GetCaretPos(&point);ClientToScreen(h,&point);id=TrackPopupMenu(menu,TPM_RETURNCMD|TPM_RIGHTBUTTON,point.x,point.y+21,0,h,NULL);}
 DestroyMenu(menu);
 if(!count||(!manual&&count!=1))return false;if(!id)return true;
 sel.cpMin-=prefix.size();SendMessageW(h,EM_EXSETSEL,0,(LPARAM)&sel);SendMessageW(h,EM_REPLACESEL,TRUE,(LPARAM)values[id-1]);return true;
}
WNDPROC previousEdit;
LRESULT CALLBACK editorProc(HWND h,UINT m,WPARAM a,LPARAM b){
 if(m==WM_PASTE|| (m==WM_KEYDOWN&&a=='V'&&GetKeyState(VK_CONTROL)<0)){
  SendMessageW(h,EM_PASTESPECIAL,CF_UNICODETEXT,0);return 0;
 }
 if(m==WM_CHAR&&a=='\t'){
  if(autoFill&&completeVay(h,false))return 0;
  SendMessageW(h,EM_REPLACESEL,TRUE,(LPARAM)L"  ");return 0;
 }
 if(m==WM_CONTEXTMENU){
  HMENU menu=CreatePopupMenu();
  AppendMenuW(menu,MF_STRING,1,L"Undo\tCtrl+Z");
  AppendMenuW(menu,MF_STRING,2,L"Redo\tCtrl+Y");
  AppendMenuW(menu,MF_SEPARATOR,0,nullptr);
  AppendMenuW(menu,MF_STRING,3,L"Cut\tCtrl+X");
  AppendMenuW(menu,MF_STRING,4,L"Copy\tCtrl+C");
  AppendMenuW(menu,MF_STRING,5,L"Paste\tCtrl+V");
  AppendMenuW(menu,MF_STRING,6,L"Select all\tCtrl+A");
  AppendMenuW(menu,MF_SEPARATOR,0,nullptr);
  AppendMenuW(menu,MF_STRING,7,L"Run\tF5");
  AppendMenuW(menu,MF_STRING,8,L"Preview\tF7");
  AppendMenuW(menu,MF_SEPARATOR,0,nullptr);
  AppendMenuW(menu,MF_STRING,9,L"Pixel Copy...\tCtrl+Shift+P");
  AppendMenuW(menu,MF_STRING|(autoSave?MF_CHECKED:0),10,L"Auto Save");
  AppendMenuW(menu,MF_STRING|(autoFill?MF_CHECKED:0),11,L"Auto Fill on Tab");
  AppendMenuW(menu,MF_STRING,12,L"Insert VAY snippet\tCtrl+Space");
  POINT p={GET_X_LPARAM(b),GET_Y_LPARAM(b)};if(b==-1)GetCursorPos(&p);
  int choice=TrackPopupMenu(menu,TPM_RETURNCMD|TPM_RIGHTBUTTON,p.x,p.y,0,h,nullptr);DestroyMenu(menu);
  if(choice==9)pixelCopy();
  if(choice==10){autoSave=!autoSave;if(autoSave&&modified)SetTimer(win,68,1100,nullptr);}
  if(choice==11)autoFill=!autoFill;
  if(choice==12)completeVay(h,true);
  UINT ops[]={0,EM_UNDO,EM_REDO,WM_CUT,WM_COPY,WM_PASTE,EM_SETSEL};
  if(choice>=1&&choice<=6)SendMessageW(h,ops[choice],0,choice==6?-1:0);
  if(choice==7||choice==8)PostMessageW(win,WM_COMMAND,choice==7?RUN:PREVIEW,0);
  return 0;
 }
 return CallWindowProcW(previousEdit,h,m,a,b);
}
