#define _UNICODE
#define NOMINMAX
#include <windows.h>
#include <windowsx.h>
#include <commdlg.h>
#include <shellapi.h>
#include <shobjidl.h>
#include <richedit.h>
#include <string>
#include <vector>
#include <algorithm>
#include <cstdio>
using namespace std;
using W=wstring;
int toolMode=0;
HWND queryBox,matchesBox,tablesBox,infoBox,connectBtn,backPage,nextPage;
HWND win,edit,logbox,files,chat,ask,buttons[12];
HFONT normal,mono,bold;
HBRUSH dark,base,blue;
W dir,file,root,original,savedText,conversation;
bool autoSave=false,autoFill=true;
void pixelCopy(){
 W exe=dir+L"vay.exe";
 if((INT_PTR)ShellExecuteW(win,L"open",exe.c_str(),L"pixel-copy",dir.c_str(),SW_HIDE)<=32)
 MessageBoxW(win,L"Could not launch Pixel Copy.",L"VAY Studio",MB_ICONERROR);
}
bool modified=false,loading=false,panel=true,chatOpen=false,left=false,drag=false,busy=false;
int width=310,edge;
enum {OPEN=101,SAVE,CHECK,BUILD,RUN,DEBUG,DATA,CHAT,DOCK,CLOSECHAT,SEND,OUTPUT};
const wchar_t *labels[]={L"Open",L"Save",L"Check",L"Build",L"Run  F5",L"Debug",L"Database",L"Chat",L"Move",L"Close",L"Send",L"Output"};
W parent(W path){return path.substr(0,path.find_last_of(L"\\/")+1);}
W leaf(W path){return path.substr(path.find_last_of(L"\\/")+1);}
W utf(const string& s){
 int n=MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,s.data(),s.size(),nullptr,0);
 W result(n,0);if(n)MultiByteToWideChar(CP_UTF8,0,s.data(),s.size(),result.data(),n);return result;
}
string bytes(const W &s){
 int n=WideCharToMultiByte(CP_UTF8,0,s.data(),s.size(),nullptr,0,nullptr,nullptr);
 string result(n,0);if(n)WideCharToMultiByte(CP_UTF8,0,s.data(),s.size(),result.data(),n,nullptr,nullptr);return result;
}
W text(HWND control){W s(GetWindowTextLengthW(control)+1,0);int n=GetWindowTextW(control,s.data(),s.size());s.resize(n);return s;}
#include "workbench.inc"
void output(W msg){panel=true;SetWindowTextW(logbox,msg.c_str());layout();}
bool confirm(){return !modified||text(edit)==savedText||MessageBoxW(win,L"Discard unsaved edits?",L"VAY Studio",MB_YESNO|MB_ICONWARNING)==IDYES;}
bool readFile(W path,string &s){
 FILE *f=_wfopen(path.c_str(),L"rb");if(!f)return false;
 fseek(f,0,SEEK_END);long length=ftell(f);rewind(f);
 if(length<0||length>4000000){fclose(f);return false;}
 s.resize(length);bool ok=fread(s.data(),1,s.size(),f)==s.size()&&!ferror(f);fclose(f);return ok;
}
void openFile(W path){
 if(busy){output(L"Wait for the current task to finish.");return;}
 if(!confirm()){SendMessageW(files,LB_SELECTSTRING,-1,(LPARAM)leaf(file).c_str());return;}
 string s;if(!readFile(path,s)||s.find('\0')!=string::npos){output(L"Open a UTF-8 text file under 4 MB. Binary editing is disabled.");return;}
 auto content=utf(s);if(content.empty()&&!s.empty()){output(L"Invalid UTF-8");return;}
 if(!content.empty()&&content[0]==0xfeff)content.erase(0,1);
 stopLive();colored.clear();file=path;root=parent(file);original=utf(s);loading=true;
 SetWindowTextW(edit,content.c_str());savedText=text(edit);
 SendMessageW(edit,EM_EMPTYUNDOBUFFER,0,0);loading=false;modified=false;
 SetWindowTextW(win,(leaf(file)+L" — VAY Studio Native").c_str());
 SendMessageW(files,LB_RESETCONTENT,0,0);
 WIN32_FIND_DATAW item;HANDLE h=FindFirstFileW((root+L"*").c_str(),&item);
 if(h!=INVALID_HANDLE_VALUE){
  do{
   if(item.dwFileAttributes&FILE_ATTRIBUTE_DIRECTORY)continue;
   W name=item.cFileName;auto i=name.find_last_of(L'.');if(i==W::npos)continue;
   W ext=name.substr(i);if(W(L"|.vay|.html|.htm|.css|.mjs|.js|.vayc|.vays|.vaya|.vaylib|.vayjslib|").find(L"|"+ext+L"|")!=W::npos)
    SendMessageW(files,LB_ADDSTRING,0,(LPARAM)item.cFileName);
  }while(FindNextFileW(h,&item));FindClose(h);
 }
 SendMessageW(files,LB_SELECTSTRING,-1,(LPARAM)leaf(file).c_str());SetFocus(edit);highlight();layout();
 if(preview&&chatOpen)SetTimer(win,5,220,nullptr);
}
bool save(){
 if(file.empty())return false;
 string disk;if(!readFile(file,disk)||utf(disk)!=original){output(L"File changed on disk. Reopen it before saving.");return false;}
 if(!modified)return true;
 W next=text(edit);
 if(original.find(L"\r\n")==W::npos)next.erase(remove(next.begin(),next.end(),L'\r'),next.end());
 if(bytes(next).size()>3999997){output(L"Save exceeds 4 MB.");return false;}if(original.size()&&original[0]==0xfeff)next=L"\ufeff"+next;
 string data=bytes(next);
 W tmp=file+L".vay-saving";
 HANDLE f=CreateFileW(tmp.c_str(),GENERIC_WRITE,0,nullptr,CREATE_NEW,FILE_ATTRIBUTE_NORMAL,nullptr);
 if(f==INVALID_HANDLE_VALUE){output(L"Cannot create save file.");return false;}
 DWORD n=0;bool ok=WriteFile(f,data.data(),data.size(),&n,nullptr)&&n==data.size()&&FlushFileBuffers(f);CloseHandle(f);
 if(!ok||!ReplaceFileW(file.c_str(),tmp.c_str(),nullptr,0,nullptr,nullptr)){DeleteFileW(tmp.c_str());output(L"Save failed. Original retained.");return false;}
 original=next;savedText=text(edit);modified=false;InvalidateRect(win,nullptr,FALSE);return true;
}
W liveVersion;
W previewVersion(){
 W version=file;
 auto stamp=[&](const W &p){
  WIN32_FILE_ATTRIBUTE_DATA a={};
  if(!GetFileAttributesExW(p.c_str(),GetFileExInfoStandard,&a))return false;
  version+=L"|"+to_wstring(a.ftLastWriteTime.dwHighDateTime)+L":"+to_wstring(a.ftLastWriteTime.dwLowDateTime)+L":"+to_wstring(a.nFileSizeLow);
  return true;
 };
 if(!stamp(file)||!stamp(dir+L"vay.exe"))return L"";
 if(original.find(L"Atlas")!=W::npos){
  size_t from=original.find(L"Atlas{\"");
  if(from==W::npos)return L"";
  size_t end=original.find(L'"',from+7);
  if(end==W::npos||!stamp(root+original.substr(from+7,end-from-7)))return L"";
 }
 return version;
}
struct Task{int action;W command,dest,cwd,input,reply,question,version;DWORD code=1;ULONGLONG started=GetTickCount64();};
DWORD WINAPI worker(void *ptr){
 Task *t=(Task*)ptr;SECURITY_ATTRIBUTES sa={sizeof(sa),nullptr,TRUE};
 HANDLE reader,writer,stdinR,stdinW;
 if(!CreatePipe(&reader,&writer,&sa,0)||!CreatePipe(&stdinR,&stdinW,&sa,65536)){PostMessageW(win,WM_APP,0,(LPARAM)t);return 0;}
 SetHandleInformation(reader,HANDLE_FLAG_INHERIT,0);SetHandleInformation(stdinW,HANDLE_FLAG_INHERIT,0);
 STARTUPINFOW si={sizeof(si)};si.dwFlags=STARTF_USESTDHANDLES;si.hStdOutput=si.hStdError=writer;si.hStdInput=stdinR;
 PROCESS_INFORMATION pi={};bool ok=CreateProcessW(nullptr,t->command.data(),nullptr,nullptr,TRUE,CREATE_NO_WINDOW,nullptr,t->cwd.c_str(),&si,&pi);
 CloseHandle(writer);CloseHandle(stdinR);
 if(ok){
  string input=bytes(t->input);DWORD n;if(input.size())WriteFile(stdinW,input.data(),input.size(),&n,nullptr);CloseHandle(stdinW);
  char buf[4096];string out;
  while(ReadFile(reader,buf,sizeof(buf),&n,nullptr)&&n)if(out.size()<262144)out.append(buf,n);
  WaitForSingleObject(pi.hProcess,INFINITE);GetExitCodeProcess(pi.hProcess,&t->code);
  CloseHandle(pi.hThread);CloseHandle(pi.hProcess);t->reply=utf(out);
 }else{CloseHandle(stdinW);t->reply=L"Native tool unavailable.";}
 CloseHandle(reader);PostMessageW(win,WM_APP,0,(LPARAM)t);return 0;
}
W quote(W s){return L"\""+s+L"\"";}
struct NativeTarget { const wchar_t *label,*target,*ext; };
static const NativeTarget nativeTargets[]={
 {L"Windows x64 · Form",L"windows-x64",L".exe"},
 {L"Linux x64 · GTK form",L"linux-gtk-x64",L".elf"},
 {L"Linux x64 · Reduction",L"linux-x64",L".elf"},
 {L"Linux ARM64 · File reduction",L"linux-arm64",L".elf"},
 {L"Linux x86 · File reduction",L"linux-x86",L".elf"},
 {L"Android · JNI source only",L"android-jni-source",L".c"},
 {L"Android ARM64 · ABI probe only",L"android-arm64-abi-probe",L".so"}
};
constexpr int firstNative=7500,lastNative=firstNative+sizeof(nativeTargets)/sizeof(*nativeTargets);
void start(int action){
 if(busy){output(L"A command is already running.");return;}
 Task t={action,L"",L"",dir};
 if(action==DATA){
  wchar_t selected[4096]={};OPENFILENAMEW of={sizeof(of)};of.hwndOwner=win;of.lpstrFile=selected;of.nMaxFile=4096;of.lpstrFilter=L"VAY DB partition\0v1-*.sqlite\0";of.Flags=OFN_FILEMUSTEXIST|OFN_NOCHANGEDIR;
  if(!GetOpenFileNameW(&of))return;
  W part=leaf(selected);long long index=0;int used=0;
  if(swscanf(part.c_str(),L"v1-%lld.sqlite%n",&index,&used)!=1||used!=(int)part.size()||index<0||index>9223372036854){output(L"Invalid partition filename");return;}
  t.command=quote(dir+L"vay-db.exe")+L" check "+quote(parent(selected)+L".")+L" "+to_wstring(index*1000000);
 }else if(action==SEND){
  W prompt=text(ask);if(prompt.empty())return;
  if(MessageBoxW(win,L"Send this message and up to 3,000 characters of this conversation to Claude Code? No editor files are attached.",L"Claude Code",MB_YESNO)!=IDYES)return;
  wchar_t home[2048]={};GetEnvironmentVariableW(L"USERPROFILE",home,2048);
  t.command=quote(W(home)+L"\\.local\\bin\\claude.exe")+L" -p --tools \"\" --no-session-persistence --disable-slash-commands --strict-mcp-config --mcp-config \"{\\\"mcpServers\\\":{}}\"";
  t.question=prompt;t.input=L"VAY native UI uses @A. Cn{} Canvas{width,height} then Rect{x,y,w,h,r,\"#rrggbb\"}, Label{x,y,w,h,size,600,\"#ffffff\",\"Text\"}, Tap{x,y,w,h,\"key\",0}, When{\"key\",1} End{}. For a one-line dashboard use @A. Kit{5861,\"Title\"} (0..7679). Keep responses concise.\n"+conversation.substr(conversation.size()>3000?conversation.size()-3000:0)+L"\nUser: "+prompt;
  if(bytes(t.input).size()>32000){output(L"Please shorten the message.");return;}
  SetWindowTextW(ask,L"");SetWindowTextW(chat,(conversation+L"You\r\n"+prompt+L"\r\n\r\nWorking…").c_str());
 }else{
  if(file.size()<4||file.substr(file.size()-4)!=L".vay"){output(L"Select a .vay source. Web files are text only.");return;}
  if(!save())return;
  if(action==PREVIEW){
   t.version=previewVersion();
   if(live&&IsWindow(live)&&liveProcess&&WaitForSingleObject(liveProcess,0)==WAIT_TIMEOUT&&!t.version.empty()&&t.version==liveVersion){
    layout();output(L"Preview is current. Reused running window.");return;
   }
  }
  if(action>=firstNative&&action<lastNative){
   const auto& spec=nativeTargets[action-firstNative];
   W compiler=dir+L"vay-experimental.exe";
   if(GetFileAttributesW(compiler.c_str())==INVALID_FILE_ATTRIBUTES){output(L"Missing experimental compiler. Stable Build is unchanged.");return;}
   W dest=dir+L"Builds";CreateDirectoryW(dest.c_str(),nullptr);
   t.dest=dest+L"\\"+leaf(file)+L"-"+spec.target+L"-"+to_wstring(GetTickCount64())+spec.ext;
   t.command=quote(compiler)+L" build-native "+quote(file)+L" "+quote(t.dest)+L" "+spec.target;
  }else if(action==CHECK)t.command=quote(dir+L"vay.exe")+L" check "+quote(file);
  else{
   W dest=dir+L"Builds";CreateDirectoryW(dest.c_str(),nullptr);
   t.dest=dest+L"\\"+leaf(file)+L"-"+to_wstring(GetTickCount64())+L".exe";
   t.command=quote(dir+L"vay.exe")+L" build "+quote(file)+L" "+quote(t.dest);
  }
 }
 busy=true;output(L"Working…");auto job=new Task(t);HANDLE thread=CreateThread(nullptr,0,worker,job,0,nullptr);
 if(thread)CloseHandle(thread);else{busy=false;delete job;output(L"Cannot start worker.");}
}
#include "panels.inc"
void command(int id){
 if(id==BUILD&&GetKeyState(VK_SHIFT)<0){
  HMENU menu=CreatePopupMenu();
  AppendMenuW(menu,MF_STRING,BUILD,L"Stable build");
  AppendMenuW(menu,MF_SEPARATOR,0,nullptr);
  AppendMenuW(menu,MF_DISABLED,0,L"Experimental native builds");
  for(int i=firstNative;i<lastNative;i++)AppendMenuW(menu,MF_STRING,i,nativeTargets[i-firstNative].label);
  POINT pt;GetCursorPos(&pt);
  id=TrackPopupMenu(menu,TPM_RETURNCMD|TPM_NONOTIFY,pt.x,pt.y,0,win,nullptr);
  DestroyMenu(menu);if(!id)return;
 }
 if(id>=firstNative&&id<lastNative){start(id);return;}
 if(id==203||id==DATA){showTool(id==DATA?DATA:OPEN);return;}
 if(id==202){
  if(busy||!confirm())return;
  wchar_t selected[4096]=L"Untitled.vay";OPENFILENAMEW of={sizeof(of)};
  of.hwndOwner=win;of.lpstrFile=selected;of.nMaxFile=4096;of.lpstrInitialDir=root.c_str();of.lpstrDefExt=L"vay";
  of.lpstrFilter=L"VAY source\\0*.vay\\0All files\\0*.*\\0";of.Flags=OFN_NOCHANGEDIR|OFN_PATHMUSTEXIST;
  if(GetSaveFileNameW(&of)){
   HANDLE f=CreateFileW(selected,GENERIC_WRITE,0,nullptr,CREATE_NEW,FILE_ATTRIBUTE_NORMAL,nullptr);
   if(f==INVALID_HANDLE_VALUE){output(L"Choose a new file name.");return;}
   CloseHandle(f);modified=false;openFile(selected);
  }
  return;
 }
 if(id==OPEN){
  wchar_t selected[4096]={};OPENFILENAMEW of={sizeof(of)};of.hwndOwner=win;of.lpstrFile=selected;of.nMaxFile=4096;
  of.lpstrFilter=L"Source files\0*.vay;*.js;*.html;*.css;*.vayc;*.vays;*.vaya;*.vaylib;*.vayjslib\0All files\0*.*\0";
  of.Flags=OFN_FILEMUSTEXIST|OFN_NOCHANGEDIR;if(GetOpenFileNameW(&of))openFile(selected);return;
 }
 if(id==SAVE){if(save()){output(L"Saved  "+file);if(chatOpen&&preview)SetTimer(win,5,300,nullptr);}return;}
 if(id==CHAT||id==CLOSECHAT){if(preview)stopLive();chatOpen=id==CHAT&&(!chatOpen||preview);preview=false;layout();if(chatOpen)SetFocus(ask);return;}
 if(id==PREVIEW){
  if(busy)return;
  W source=text(edit);
  if(source.find(L"Kit{")==W::npos&&source.find(L"Cn{")==W::npos&&source.find(L"Th{")==W::npos){output(L"Use Run for this program. Preview supports native scenes.");return;}
  preview=chatOpen=true;layout();start(PREVIEW);return;
 }
 if(id==DOCK){left=!left;layout();return;}
 if(id==OUTPUT){panel=!panel;layout();return;}
 if(id>=CHECK&&id<=SEND)start(id);
}
bool testing=false;
#include "paint.inc"
LRESULT CALLBACK proc(HWND h,UINT m,WPARAM a,LPARAM b){
 switch(m){
 case WM_APP+15:if(live){
  if(fullscreen)trueFullscreen();else{trueFullscreen();expanded=true;layout();}
 }return 0;
 case WM_DROPFILES:{
  HDROP drop=(HDROP)a;wchar_t path[4096];
  if(DragQueryFileW(drop,0,path,4096)){
   const WCHAR* ext=wcsrchr(path,L'.');
   if(ext&&(!_wcsicmp(ext,L".mp3")||!_wcsicmp(ext,L".wav")))output(L"Drop audio directly on the music preview or choose Open music.");
   else openFile(path);
  }DragFinish(drop);return 0;}
 case WM_GETMINMAXINFO:((MINMAXINFO*)b)->ptMinTrackSize={800,460};return 0;
 case WM_SIZE:if(edit&&buttons[11]&&!IsIconic(h))layout();return 0;
 case WM_APP+31:displayQuery((Query*)b);return 0;
 case WM_RBUTTONUP:
  if(GET_Y_LPARAM(b)<78){changeLayout(LAYOUT_MENU);return 0;}
  return DefWindowProcW(h,m,a,b);
 case WM_COMMAND:
  if(!b&&LOWORD(a)>=LAYOUT_SAVE&&LOWORD(a)<=LAYOUT_MENU){changeLayout(LOWORD(a));return 0;}
  if(!b&&LOWORD(a)>=firstNative&&LOWORD(a)<lastNative){command(LOWORD(a));return 0;}
  if((HWND)b==queryBox&&HIWORD(a)==EN_CHANGE){queryLater();return 0;}
  if((HWND)b==connectBtn&&HIWORD(a)==BN_CLICKED){if(toolMode==DATA)pickDatabase();else chooseScope();return 0;}
  if((HWND)b==tablesBox&&HIWORD(a)==CBN_SELCHANGE&&latest&&!changing){
   int i=SendMessageW(tablesBox,CB_GETCURSEL,0,0);
   if(i>=0&&i<(int)latest->tables.size()){tableName=latest->tables[i];queryLater();}return 0;
  }
  if((HWND)b==matchesBox&&(HIWORD(a)==LBN_DBLCLK||(toolMode==DATA&&HIWORD(a)==LBN_SELCHANGE))){activateResult();return 0;}
  if((HWND)b==nextPage||(HWND)b==backPage){pageNo=max(0,pageNo+((HWND)b==nextPage?1:-1));queryLater(false);return 0;}
  if((HWND)b==edit&&HIWORD(a)==EN_VSCROLL){cursorDamage();return 0;}
  if((HWND)b==edit&&HIWORD(a)==EN_CHANGE&&!loading){modified=true;if(autoSave)SetTimer(h,68,1100,nullptr);SetTimer(h,3,80,nullptr);damage(ex,39,er-ex,40);}
  else if((HWND)b==files&&HIWORD(a)==LBN_SELCHANGE){
   int i=SendMessageW(files,LB_GETCURSEL,0,0);wchar_t name[MAX_PATH]={};
   if(i>=0){SendMessageW(files,LB_GETTEXT,i,(LPARAM)name);openFile(root+name);}
  }else if(LOWORD(a)==PREVIEW||(LOWORD(a)>=OPEN&&LOWORD(a)<=OUTPUT))command(LOWORD(a));
  return 0;
 case WM_APP:{
  Task t=*(Task*)b;lastDuration=GetTickCount64()-t.started;lastFailed=t.code!=0;delete (Task*)b;busy=false;
  output((t.code?L"Failed\r\n":L"Completed\r\n")+t.reply+L"\r\n"+t.dest);
  if(t.action==SEND){
   conversation+=L"You\r\n"+t.question+L"\r\n\r\n"+(t.code?L"Error":L"Claude")+L"\r\n"+t.reply+L"\r\n\r\n";
   if(conversation.size()>28000)conversation.erase(0,conversation.size()-28000);
   SetWindowTextW(chat,conversation.c_str());SendMessageW(chat,WM_VSCROLL,SB_BOTTOM,0);
   if(t.code&&text(ask).empty())SetWindowTextW(ask,t.question.c_str());
  }
  if(!t.code&&t.action==PREVIEW){
   if(preview&&chatOpen){liveVersion=t.version;embed(t.dest);output(L"›  Preview    "+leaf(file)+L"\r\n   "+t.reply);}
   else DeleteFileW(t.dest.c_str());
  }
  if(!t.code&&t.action==RUN)ShellExecuteW(h,L"open",t.dest.c_str(),nullptr,root.c_str(),SW_SHOW);
  if(!t.code&&t.action==DEBUG){
   auto job=new Task{0,quote(t.dest)+L" --smoke",t.dest,dir};busy=true;
   HANDLE thread=CreateThread(nullptr,0,worker,job,0,nullptr);
   if(thread){CloseHandle(thread);return 0;}delete job;busy=false;t.code=1;
  }
  if(testing)PostQuitMessage(t.code||t.action!=0||t.reply.empty()?2:0);
  return 0;}
 case WM_TIMER:
  if(a==68){if(!autoSave||!modified){KillTimer(h,68);return 0;}if(busy)return 0;KillTimer(h,68);if(save()&&preview&&chatOpen)SetTimer(h,5,200,nullptr);return 0;}
  if(a==33){runQuery();return 0;}
  if(a==7){resizeNow();return 0;}
  if(a==4){
   if(++retries>120){stopLive();output(L"Preview unavailable.");return 0;}
   HWND child=nullptr;
   while((child=FindWindowExW(h,child,L"VayGraphics",nullptr))){
    DWORD pid;GetWindowThreadProcessId(child,&pid);
    if(pid==livePid){live=child;KillTimer(h,4);layout();break;}
   }
  }else if(a==3){KillTimer(h,3);highlight();}
  else if(a==5){KillTimer(h,5);if(preview&&chatOpen&&!busy&&!modified)command(PREVIEW);}
  return 0;
 case WM_NOTIFY:{
  NMHDR* hdr=(NMHDR*)b;
  if(hdr->hwndFrom==edit&&hdr->code==EN_SELCHANGE&&!loading)cursorDamage();
  return 0;}
 case WM_LBUTTONDOWN:{
  int x=GET_X_LPARAM(b),y=GET_Y_LPARAM(b);
  if(expanded){if(fullscreen)trueFullscreen();expanded=false;layout();return 0;}
  if(chatOpen&&abs(x-edge)<5){drag=true;SetCapture(h);return 0;}
  if(panel&&abs(y-(outputTop?editorY-10:bottom))<5&&x>=ex&&x<er){bottomDrag=true;SetCapture(h);return 0;}
  if(sidebar>48&&abs(x-explorerEdge)<5){sideDrag=true;SetCapture(h);return 0;}
  int slot=railSlot(x,y);
  if(slot>=0){beginPanel(slot,x,y,railOrder[slot]);return 0;}
  if(x>=ex&&x<er&&y>=40&&y<77){beginPanel(9,x,y);return 0;}
  if(panel&&x>=ex&&x<=er-75&&y>=bottom&&y<bottom+32){beginPanel(8,x,y);return 0;}
  if(sidebar>48&&x>=explorerX+48&&x<explorerX+sidebar){
   if(toolMode){if(y<75)beginPanel(6,x,y);}else if(y<75&&x>explorerX+sidebar-44)command(202);else if(y<102)beginPanel(6,x,y);
   else if(y>=fileEnd+47){
    int index=(y-fileEnd-47)/28;
    if(index<(int)outline.size()){
     int p=SendMessageW(edit,EM_LINEINDEX,outline[index].second,0);
     SendMessageW(edit,EM_SETSEL,p,p);SendMessageW(edit,EM_SCROLLCARET,0,0);SetFocus(edit);
    }
   }
  }else if(chatOpen&&x>=cx&&x<cx+dockWidth-10&&y<109){
   if(preview&&live&&y>=77&&x>=cx+dockWidth-54){expanded=true;layout();return 0;}
   if(y<77)beginPanel(7,x,y,x>cx+96?(preview?CHAT:-1):PREVIEW);else if(preview)command(PREVIEW);
  }else if(panel&&x>er-75&&x<er&&y>=bottom&&y<bottom+32){
   if(x>er-40)command(OUTPUT);else SetWindowTextW(logbox,L"");
  }
  return 0;}
 case WM_MOUSEMOVE:{
  int x=GET_X_LPARAM(b),y=GET_Y_LPARAM(b);
  if(dragItem>=0){
   hoverX=x;hoverY=y;
   if(abs(x-downX)+abs(y-downY)>6)pointerMoved=true;
   if(pointerMoved){SetCursor(LoadCursor(nullptr,IDC_SIZEALL));InvalidateRect(h,nullptr,FALSE);}
   return 0;
  }
  if(drag||sideDrag||bottomDrag){
   resizeX=x;resizeY=y;
   if(!resizing){resizing=true;SetTimer(h,7,16,nullptr);}
  }
  if((chatOpen&&abs(x-edge)<5)||(sidebar>48&&abs(x-explorerEdge)<5))SetCursor(LoadCursor(nullptr,IDC_SIZEWE));
  else if(panel&&abs(y-(outputTop?editorY-10:bottom))<5)SetCursor(LoadCursor(nullptr,IDC_SIZENS));
  return 0;}
 case WM_CAPTURECHANGED:drag=sideDrag=bottomDrag=pointerMoved=resizing=false;KillTimer(h,7);dragItem=-1;return 0;
 case WM_LBUTTONUP:
  if(dragItem>=0)dockEnd(GET_X_LPARAM(b),GET_Y_LPARAM(b));
  else if(drag||sideDrag||bottomDrag){if(resizing)resizeNow();ReleaseCapture();}return 0;
 case WM_CTLCOLORSTATIC:case WM_CTLCOLOREDIT:case WM_CTLCOLORLISTBOX:{
  bool field=(HWND)b==ask;
  SetTextColor((HDC)a,ink);SetBkColor((HDC)a,field?sheet:(HWND)b==files?canvas:RGB(28,29,31));
  return (LRESULT)(field?blue:(HWND)b==files?dark:base);}
 case WM_MEASUREITEM:((MEASUREITEMSTRUCT*)b)->itemHeight=a==303?43:30;return TRUE;
 case WM_DRAWITEM:item((DRAWITEMSTRUCT*)b);return TRUE;
 case WM_PAINT:{
  PAINTSTRUCT ps;HDC dc=BeginPaint(h,&ps);
  frame(dc);dockHint(dc);EndPaint(h,&ps);return 0;}
 case WM_CLOSE:if(confirm()){if(!testing){prefs(true);savePlacement();}stopLive();DestroyWindow(h);}return 0;
 case WM_DESTROY:stopLive();PostQuitMessage(0);return 0;
 }
 return DefWindowProcW(h,m,a,b);
}
int WINAPI wWinMain(HINSTANCE instance,HINSTANCE,PWSTR,int show){
 OleInitialize(nullptr);SetProcessDPIAware();
 if(!LoadLibraryExW(L"Msftedit.dll",nullptr,LOAD_LIBRARY_SEARCH_SYSTEM32))return 1;
 wchar_t path[4096];GetModuleFileNameW(nullptr,path,4096);dir=parent(path);
 HRSRC face=FindResourceW(instance,MAKEINTRESOURCE(2),RT_RCDATA);
 DWORD count=0;
 HANDLE icons=face?AddFontMemResourceEx(LockResource(LoadResource(instance,face)),SizeofResource(instance,face),nullptr,&count):nullptr;
 if(!icons||!count)return 6;
 auto font=[](int size,int weight,const wchar_t* family){return CreateFontW(-size,0,0,0,weight,0,0,0,DEFAULT_CHARSET,0,0,CLEARTYPE_QUALITY,0,family);};
 tiny=font(12,600,L"Segoe UI");icon=font(16,400,L"codicon");rail=font(22,400,L"codicon");codeSmall=font(14,400,L"Consolas");normal=font(14,400,L"Segoe UI");bold=font(14,600,L"Segoe UI");mono=font(16,400,L"Consolas");
 dark=CreateSolidBrush(canvas);base=CreateSolidBrush(RGB(28,29,31));blue=CreateSolidBrush(sheet);
 WNDCLASSW wc={};wc.hInstance=instance;wc.lpszClassName=L"VayNative";wc.lpfnWndProc=proc;wc.hCursor=LoadCursor(nullptr,IDC_ARROW);wc.hIcon=LoadIcon(instance,MAKEINTRESOURCE(1));
 RegisterClassW(&wc);
 win=CreateWindowW(wc.lpszClassName,L"VAY Studio",WS_OVERLAPPEDWINDOW|WS_CLIPCHILDREN,CW_USEDEFAULT,CW_USEDEFAULT,min(1390,GetSystemMetrics(SM_CXSCREEN)-36),min(900,GetSystemMetrics(SM_CYSCREEN)-76),nullptr,nullptr,instance,nullptr);
 DragAcceptFiles(win,TRUE);BOOL theme=TRUE;DwmSetWindowAttribute(win,20,&theme,sizeof(theme));DwmSetWindowAttribute(win,35,&canvas,sizeof(canvas));
 auto control=[&](const wchar_t* name,DWORD style,int id=0){
 HWND c=CreateWindowW(name,L"",WS_CHILD|WS_VISIBLE|style,0,0,0,0,win,(HMENU)(INT_PTR)id,instance,nullptr);
 if(!c)ExitProcess(3);SendMessageW(c,WM_SETFONT,(WPARAM)normal,0);return c;};
 queryBox=control(L"EDIT",ES_AUTOHSCROLL|WS_BORDER,301);SendMessageW(queryBox,EM_SETLIMITTEXT,256,0);
 infoBox=control(L"STATIC",SS_LEFTNOWORDWRAP,302);
 matchesBox=control(L"LISTBOX",LBS_NOTIFY|WS_VSCROLL|LBS_HASSTRINGS|LBS_OWNERDRAWFIXED|LBS_NOINTEGRALHEIGHT,303);SendMessageW(matchesBox,LB_SETHORIZONTALEXTENT,1024,0);
 tablesBox=control(L"COMBOBOX",CBS_DROPDOWNLIST|WS_VSCROLL,304);
 connectBtn=control(L"BUTTON",BS_OWNERDRAW,305);SetWindowTextW(connectBtn,L"Open database…");
 backPage=control(L"BUTTON",BS_OWNERDRAW,306);SetWindowTextW(backPage,L"Previous");
 nextPage=control(L"BUTTON",BS_OWNERDRAW,307);SetWindowTextW(nextPage,L"Next");
 for(HWND c:{matchesBox,queryBox,tablesBox,connectBtn,backPage,nextPage})SetWindowTheme(c,L"DarkMode_Explorer",nullptr);
 files=control(L"LISTBOX",LBS_NOTIFY|LBS_NOINTEGRALHEIGHT|LBS_OWNERDRAWFIXED|LBS_HASSTRINGS|WS_VSCROLL);
 logbox=control(L"EDIT",ES_MULTILINE|ES_READONLY|WS_VSCROLL);
 chat=control(L"EDIT",ES_MULTILINE|ES_READONLY|WS_VSCROLL);
 ask=control(L"EDIT",ES_MULTILINE|ES_AUTOVSCROLL);SendMessageW(ask,EM_SETLIMITTEXT,8000,0);
 edit=control(L"RICHEDIT50W",ES_MULTILINE|ES_AUTOHSCROLL|WS_VSCROLL|WS_HSCROLL);
 for(HWND c:{edit,files,logbox,chat,ask})SetWindowTheme(c,L"DarkMode_Explorer",nullptr);
 SendMessageW(logbox,WM_SETFONT,(WPARAM)codeSmall,0);
 SetWindowTextW(chat,L"Ask Claude Code\r\n\r\nCtrl+Enter    Send with confirmation\r\nCtrl+Shift+K    Clear conversation\r\n\r\nOnly your message and recent chat context are shared. Files stay local.");
 previousEdit=(WNDPROC)SetWindowLongPtrW(edit,GWLP_WNDPROC,(LONG_PTR)editorProc);
 SendMessageW(edit,EM_EXLIMITTEXT,0,4000000);
 SendMessageW(edit,EM_SETBKGNDCOLOR,0,sheet);SendMessageW(edit,WM_SETFONT,(WPARAM)mono,0);
 CHARFORMAT2W fmt={};fmt.cbSize=sizeof(fmt);fmt.dwMask=CFM_COLOR;fmt.crTextColor=RGB(226,232,242);
 SendMessageW(edit,EM_SETCHARFORMAT,SCF_DEFAULT,(LPARAM)&fmt);SendMessageW(edit,EM_SETEVENTMASK,0,ENM_CHANGE|ENM_SELCHANGE|ENM_SCROLL);
 for(int i=0;i<12;++i){buttons[i]=control(L"BUTTON",BS_OWNERDRAW,OPEN+i);SetWindowTextW(buttons[i],labels[i]);}
 int argc;auto args=CommandLineToArgvW(GetCommandLineW(),&argc);testing=argc>1&&W(args[1])==L"--selftest";
 W initial=dir+L"Examples\\solstice.vay";
 bool database=argc==3&&W(args[1])==L"--database";if(database)dbFile=args[2];
 bool showcase=argc==2&&W(args[1])==L"--showcase";
 if(showcase)initial=dir+L"Examples\\music.vay";
 if(argc>1&&!testing&&!showcase&&!database&&GetFullPathNameW(args[1],4096,path,nullptr))initial=path;

 LocalFree(args);output(L"Ready   /   Ctrl+F10 Layouts   /   F5 Run   ·   F7 Preview   ·   Ctrl+Space Snippets   ·   Ctrl+Shift+U Studio Tools   /   Ctrl+Shift+P Pixel Copy");openFile(initial);
 if(testing){if(text(edit).empty())return 4;command(CHAT);command(DOCK);command(CLOSECHAT);command(DEBUG);if(!busy)return 5;}
 else {prefs(false);layout();showWorkspace(show);if(database){showTool(DATA);SetWindowTextW(connectBtn,leaf(dbFile).c_str());}if(argc==1||showcase){preview=chatOpen=true;layout();SetTimer(win,5,200,nullptr);}}
 MSG msg;
 while(GetMessageW(&msg,nullptr,0,0)>0){
 if(msg.message==WM_KEYDOWN){
 if(msg.hwnd==edit&&msg.wParam==VK_SPACE&&GetKeyState(VK_CONTROL)<0){completeVay(edit,true);continue;}
 if(GetKeyState(VK_CONTROL)<0&&GetKeyState(VK_SHIFT)<0&&msg.wParam=='U'){
 W params=L"\""+dir+L"ultimate.py\"";
 if((INT_PTR)ShellExecuteW(win,L"open",L"pythonw.exe",params.c_str(),dir.c_str(),SW_SHOW)<=32)
 MessageBoxW(win,L"Install Python with Tk and Pillow to use Studio Tools.",L"Studio Tools",MB_ICONERROR);
 continue;}
 if(GetKeyState(VK_CONTROL)<0&&GetKeyState(VK_SHIFT)<0&&msg.wParam=='P'){pixelCopy();continue;}
 if(GetKeyState(VK_CONTROL)<0&&GetKeyState(VK_SHIFT)<0&&msg.wParam=='K'){conversation.clear();SetWindowTextW(chat,L"");continue;}
 if(msg.hwnd==ask&&msg.wParam==VK_RETURN&&GetKeyState(VK_CONTROL)<0){command(SEND);continue;}
 if(msg.wParam=='F'&&GetKeyState(VK_CONTROL)<0){
   showTool(OPEN);currentOnly=GetKeyState(VK_SHIFT)>=0;
   SetWindowTextW(connectBtn,currentOnly?L"Current file  /  Choose folder":L"Workspace  /  Choose folder");
   queryLater();continue;
 }
 if(msg.wParam==VK_RETURN&&msg.hwnd==queryBox){
  if(latest&&latest->generation==generation&&!latest->list.empty()){SendMessageW(matchesBox,LB_SETCURSEL,0,0);activateResult();}else runQuery();continue;
 }
 if(msg.wParam==VK_RETURN&&msg.hwnd==matchesBox){activateResult();continue;}
 if(msg.wParam==VK_ESCAPE&&toolMode&&!expanded&&!fullscreen){toolMode=0;layout();SetFocus(edit);continue;}
 if(msg.wParam==VK_F11||(fullscreen&&msg.wParam==VK_ESCAPE)){trueFullscreen();continue;}
 if(msg.wParam==VK_F10&&GetKeyState(VK_CONTROL)<0){changeLayout(LAYOUT_MENU);continue;}
 if(msg.wParam=='0'&&GetKeyState(VK_CONTROL)<0&&GetKeyState(VK_SHIFT)<0){changeLayout(LAYOUT_RESET);continue;}
 if(expanded&&msg.wParam==VK_ESCAPE){expanded=false;layout();continue;}
 int k=msg.wParam,id=k==VK_F5?RUN:k==VK_F6?DEBUG:k==VK_F7?PREVIEW:0;
 if(GetKeyState(VK_CONTROL)<0)id=k=='B'?BUILD:k=='N'?202:k=='S'?SAVE:k=='O'?OPEN:k=='J'?OUTPUT:k=='L'?CHAT:id;
 if(id){command(id);continue;}}
 TranslateMessage(&msg);DispatchMessageW(&msg);}
 RemoveFontMemResourceEx(icons);OleUninitialize();return msg.wParam;
}



