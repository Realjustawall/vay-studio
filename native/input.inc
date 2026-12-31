 case WM_TIMER:
  if(a==68){if(!autoSave||!modified){KillTimer(h,68);return 0;}if(busy)return 0;KillTimer(h,68);if(save()&&preview&&chatOpen)SetTimer(h,5,200,nullptr);return 0;}
  if(a==4){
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
  if(hdr->hwndFrom==edit&&hdr->code==EN_SELCHANGE&&!loading)InvalidateRect(h,nullptr,FALSE);
  return 0;}
 case WM_LBUTTONDOWN:{
  int x=GET_X_LPARAM(b),y=GET_Y_LPARAM(b);
  if(chatOpen&&abs(x-edge)<5){drag=true;SetCapture(h);return 0;}
  if(panel&&abs(y-bottom)<5&&x>=ex&&x<er){bottomDrag=true;SetCapture(h);return 0;}
  if(sidebar>45&&abs(x-sidebar)<5){sideDrag=true;SetCapture(h);return 0;}
  if(x<44){
   if(y<81){explorer=!explorer;layout();}
   else if(y<123)command(OPEN);
   else if(y<165)command(DEBUG);
   else if(y>=207&&y<240)command(PREVIEW);
  }else if(x<sidebar){
   if(y<102)command(OPEN);
   else if(y>=fileEnd+47){
    int index=(y-fileEnd-47)/28;
    if(index<(int)outline.size()){
     int p=SendMessageW(edit,EM_LINEINDEX,outline[index].second,0);
     SendMessageW(edit,EM_SETSEL,p,p);SendMessageW(edit,EM_SCROLLCARET,0,0);SetFocus(edit);
    }
   }
  }else if(chatOpen&&x>=cx&&x<cx+(preview?previewWidth:width)-10&&y<109){
   if(y<77&&x>cx+96)command(CHAT);else if(preview||y<77)command(PREVIEW);
  }else if(panel&&x>er-75&&x<er&&y>=bottom&&y<bottom+32){
   if(x>er-40)command(OUTPUT);else SetWindowTextW(logbox,L"");
  }
  return 0;}
 case WM_MOUSEMOVE:{
  int x=GET_X_LPARAM(b),y=GET_Y_LPARAM(b);
  if(drag){(preview?previewWidth:width)+=(x-edge)*(left?1:-1);layout();}
  if(sideDrag){sideWidth=clamp(x,178,320);layout();}
  if(bottomDrag){outputHeight=clamp(H-24-y,95,max(95,H-255));layout();}
  if((chatOpen&&abs(x-edge)<5)||(sidebar>45&&abs(x-sidebar)<5))SetCursor(LoadCursor(nullptr,IDC_SIZEWE));
  else if(panel&&abs(y-bottom)<5)SetCursor(LoadCursor(nullptr,IDC_SIZENS));
  return 0;}
 case WM_CAPTURECHANGED:drag=sideDrag=bottomDrag=false;return 0;
 case WM_LBUTTONUP:if(drag||sideDrag||bottomDrag)ReleaseCapture();return 0;
 case WM_CTLCOLORSTATIC:case WM_CTLCOLOREDIT:case WM_CTLCOLORLISTBOX:{
  bool field=(HWND)b==ask;
  SetTextColor((HDC)a,ink);SetBkColor((HDC)a,field?sheet:(HWND)b==files?canvas:RGB(28,29,31));
  return (LRESULT)(field?blue:(HWND)b==files?dark:base);}
 case WM_MEASUREITEM:((MEASUREITEMSTRUCT*)b)->itemHeight=30;return TRUE;
 case WM_DRAWITEM:item((DRAWITEMSTRUCT*)b);return TRUE;
 case WM_PAINT:{
  PAINTSTRUCT ps;HDC target=BeginPaint(h,&ps);HDC buffer=CreateCompatibleDC(target);
  HBITMAP bmp=CreateCompatibleBitmap(target,Wd,H);HGDIOBJ old=SelectObject(buffer,bmp);
  frame(buffer);BitBlt(target,0,0,Wd,H,buffer,0,0,SRCCOPY);SelectObject(buffer,old);
  DeleteObject(bmp);DeleteDC(buffer);EndPaint(h,&ps);return 0;}


