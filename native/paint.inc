void rect(HDC dc,int x,int y,int w,int h,COLORREF c,int radius=0){
 HGDIOBJ pen=SelectObject(dc,GetStockObject(NULL_PEN)),old=SelectObject(dc,GetStockObject(DC_BRUSH));
 SetDCBrushColor(dc,c);RoundRect(dc,x,y,x+w+1,y+h+1,radius*2,radius*2);
 SelectObject(dc,pen);SelectObject(dc,old);
}
void txt(HDC dc,int x,int y,int w,int h,W t,HFONT f,COLORREF c,bool center=false){
 RECT r={x,y,x+w,y+h};SelectObject(dc,f);SetBkMode(dc,TRANSPARENT);SetTextColor(dc,c);
 DrawTextW(dc,t.c_str(),-1,&r,DT_SINGLELINE|DT_VCENTER|DT_END_ELLIPSIS|DT_NOPREFIX|(center?DT_CENTER:0));
}
void logo(HDC d,int x,int y,int k){
 HGDIOBJ p=SelectObject(d,GetStockObject(NULL_PEN)),b=SelectObject(d,GetStockObject(DC_BRUSH));
 POINT v[]={{0,1},{15,1},{32,32},{49,1},{64,1},{38,52},{26,52},{22,1},{42,1},{32,20}};
 for(auto &a:v){a.x=x+a.x*k/64;a.y=y+a.y*k/64;}
 SetDCBrushColor(d,RGB(87,159,255));Polygon(d,v,7);SetDCBrushColor(d,RGB(205,228,255));Polygon(d,v+7,3);
 SelectObject(d,b);SelectObject(d,p);
}
void item(DRAWITEMSTRUCT *d){
 HDC dc=d->hDC;int id=d->CtlID,w=d->rcItem.right,h=d->rcItem.bottom;bool down=d->itemState&ODS_SELECTED;
 if(d->hwndItem==connectBtn||d->hwndItem==backPage||d->hwndItem==nextPage){
  rect(dc,0,0,w,h,canvas);
  rect(dc,0,0,w-1,h-1,down?RGB(39,71,101):line,5);
  bool connect=d->hwndItem==connectBtn;
  txt(dc,6,0,23,h,connect?(toolMode==DATA?L"\ueace":L"\ueaf7"):d->hwndItem==backPage?L"\ueab5":L"\ueab6",icon,connect?accent:dim,true);
  txt(dc,32,0,w-35,h,text(d->hwndItem),normal,(d->itemState&ODS_DISABLED)?dim:ink);return;
 }
 if(d->hwndItem==matchesBox){
  if(d->itemID==(UINT)-1)return;
  int y=d->rcItem.top,len=SendMessageW(matchesBox,LB_GETTEXTLEN,d->itemID,0);if(len<0)return;
  W value(len+1,0);SendMessageW(matchesBox,LB_GETTEXT,d->itemID,(LPARAM)value.data());value.resize(len);
  size_t split=value.find(toolMode==DATA?L"  ·  ":L"  ");
  if(toolMode==DATA&&split!=W::npos){size_t second=value.find(L"  ·  ",split+5);if(second!=W::npos)split=second;}
  rect(dc,0,y,w,43,down?RGB(37,55,79):canvas);
  txt(dc,5,y,20,41,toolMode==DATA?L"\ueace":L"\ueae9",icon,accent,true);
  txt(dc,32,y+1,w-36,21,value.substr(0,split),bold,ink);
  if(split!=W::npos)txt(dc,32,y+22,w-36,18,value.substr(split+(toolMode==DATA?5:2)),tiny,dim);
  rect(dc,30,y+42,w-30,1,line);return;
 }
 if(d->hwndItem==files){
  if(d->itemID==(UINT)-1)return;
  wchar_t name[MAX_PATH]={};SendMessageW(files,LB_GETTEXT,d->itemID,(LPARAM)name);
  int y=d->rcItem.top;
  rect(dc,0,y,w,30,canvas);
  if(d->itemState&ODS_SELECTED)rect(dc,1,y,w-2,29,RGB(36,53,73),6);
  logo(dc,22,y+10,13);txt(dc,44,y,w-49,30,name,normal,ink);return;
 }
 auto bg=id==SAVE||id==CHECK||id==DEBUG||id==DOCK||id==CLOSECHAT?RGB(28,29,31):canvas;
 rect(dc,0,0,w,h,bg);
 if(id==OPEN){
  rect(dc,0,0,w,h,line,6);rect(dc,1,1,w-2,h-2,RGB(35,36,39),5);
  txt(dc,8,0,21,h,L"\uea6d",icon,dim,true);
  W folder=root.size()?leaf(root.substr(0,root.size()-1)):L"Open file";
  txt(dc,35,0,w-86,h,folder,normal,ink);txt(dc,w-49,0,45,h,L"Ctrl O",tiny,dim);return;
 }
 static const wchar_t* icons[]={L"",L"\ueb4b",L"\ueab2",L"\uebd2",L"\ueb2c",L"",L"\ueace",L"\uea6b",L"\uebcb",L"\uea76",L"\uec0f",L"\uebf2"};
 if(id==RUN||id==BUILD||id==SEND){
  rect(dc,0,0,w,h,down?line:id==BUILD?RGB(43,45,48):RGB(32,106,187),6);
  if(id!=SEND){txt(dc,8,0,21,h,icons[id-OPEN],icon,ink,true);txt(dc,31,0,w-31,h,id==RUN?L"Run":L"Build",normal,ink);return;}
 }
 if(id==DEBUG){txt(dc,0,0,w,h,L"DEBUG",tiny,dim,true);return;}
 if(down)rect(dc,0,0,w,h,line,5);
 txt(dc,0,0,w,h,icons[id-OPEN],id==CHAT||id==DATA||id==OUTPUT?rail:icon,id==SEND?ink:dim,true);
}
ULONGLONG lastDuration;bool lastFailed;
void frame(HDC dc){
 int w=Wd,h=H,x=ex,e=er,s=sidebar;
 COLORREF tab=RGB(28,29,31);
 rect(dc,0,0,w,h,canvas);
 logo(dc,13,12,18);txt(dc,39,0,154,38,L"VAY Studio",bold,ink);
 if(expanded){
  txt(dc,165,0,w-330,39,leaf(file)+L"    /    Preview",normal,dim,true);
  txt(dc,w-128,0,90,39,L"Restore",normal,ink,true);txt(dc,w-42,0,32,39,L"\ueb4d",icon,ink,true);return;
 }
 rect(dc,47,40,1,h-68,line);
 for(int i=0;i<6;i++){
  int action=railOrder[i],y=42+railStep*i;
  auto glyph=action==0?L"\ueaf0":action==OPEN?L"\uea6d":action==DEBUG?L"\uead8":action==CHAT?L"\uea6b":action==PREVIEW?L"\ueb2f":L"\ueace";
  bool active=action==(toolMode?toolMode:preview?PREVIEW:chatOpen?CHAT:0);
  if(active){rect(dc,0,y+4,2,38,accent);rect(dc,5,y+4,37,38,RGB(38,42,48),7);}
  txt(dc,0,y,47,railStep,glyph,rail,active?ink:dim,true);
 }
 if(s>48){
  int saved=SaveDC(dc);SetViewportOrgEx(dc,explorerX,0,nullptr);
  if(toolMode)txt(dc,60,39,s-72,37,toolMode==DATA?L"DATABASE   /   READ ONLY":L"SEARCH   /   FILES AND CODE",tiny,ink);
  else{
  txt(dc,63,39,s-98,37,L"EXPLORER",tiny,ink);
  txt(dc,s-38,40,32,36,L"\uea7f",icon,dim,true);
  txt(dc,66,75,20,25,L"\ueab4",icon,dim);
  txt(dc,85,75,22,25,L"\ueaf7",icon,dim);
  txt(dc,110,75,s-121,25,root.size()?leaf(root.substr(0,root.size()-1)):L"",bold,ink);
  rect(dc,56,fileEnd+10,s-68,1,line);txt(dc,65,fileEnd+14,s-76,30,L"▾  OUTLINE",tiny,ink);
  for(int i=0;i<(int)outline.size()&&fileEnd+74+i*28<h-24;i++){
   txt(dc,76,fileEnd+47+i*28,18,28,L"\ueb5f",icon,accent);
   txt(dc,98,fileEnd+47+i*28,s-105,28,outline[i].first,normal,ink);
  }
  }
  RestoreDC(dc,saved);
 }
 auto card=[&](int a,int b){
  rect(dc,a,39,b-a,h-63,line,10);rect(dc,a+1,40,b-a-2,h-65,tab,9);
  rect(dc,a+1,77,b-a-2,1,line);
 };
 card(x,e);
 rect(dc,x+1,editorY-10,e-x-2,editorEnd-editorY+10,sheet);
 rect(dc,x+8,44,153,29,line,6);logo(dc,x+17,53,14);
 txt(dc,x+39,44,118,29,leaf(file)+(modified?L"  •":L""),bold,ink);
 CHARRANGE sel={};SendMessageW(edit,EM_EXGETSEL,0,(LPARAM)&sel);
 int active=SendMessageW(edit,EM_EXLINEFROMCHAR,0,sel.cpMin),first=SendMessageW(edit,EM_GETFIRSTVISIBLELINE,0,0);
 int lines=SendMessageW(edit,EM_GETLINECOUNT,0,0);
 for(int i=first;i<min(lines,first+90);i++){
  POINTL pos={};SendMessageW(edit,EM_POSFROMCHAR,(WPARAM)&pos,SendMessageW(edit,EM_LINEINDEX,i,0));
  if(editorY+pos.y>=editorEnd-14)break;
  if(i==active)rect(dc,x+2,editorY+pos.y,42,19,line);
  txt(dc,x+7,editorY+pos.y,35,19,to_wstring(i+1),codeSmall,i==active?ink:dim,true);
 }
 if(panel){
  rect(dc,x,bottom,e-x,1,line);rect(dc,x,bottom+31,e-x,1,line);
  txt(dc,x+17,bottom,e-x-42,30,L"OUTPUT",tiny,ink);
  rect(dc,x+9,bottom+29,65,2,accent);
  txt(dc,e-72,bottom,32,31,L"\uea81",icon,dim,true);txt(dc,e-40,bottom,32,31,L"\uea76",icon,dim,true);
 }
 if(chatOpen){
  int b=cx+(preview?previewWidth:width)-10;
  card(cx,b);
  rect(dc,cx+(preview?8:101),44,86,29,line,6);
  txt(dc,cx+14,44,20,29,L"\ueb2f",icon,ink,true);txt(dc,cx+37,44,60,29,L"Preview",normal,preview?ink:dim);
  txt(dc,cx+108,44,20,29,L"\uec10",icon,dim,true);txt(dc,cx+135,44,48,29,L"Chat",normal,preview?dim:ink);
  txt(dc,cx+16,78,26,30,preview?L"\ueb37":L"\uea6b",icon,dim);
  txt(dc,cx+43,78,b-cx-88,30,preview?L"Native   /   "+leaf(file):L"Claude Code   /   Local CLI",normal,dim);
  if(preview)txt(dc,b-40,78,32,30,L"\ueb4c",icon,dim,true);
  rect(dc,cx+1,108,b-cx-2,1,line);
  if(preview&&!live)txt(dc,cx+12,h/2,b-cx-24,40,busy?L"Building preview…":L"Click Preview to build",normal,dim,true);
  if(!preview){rect(dc,cx+10,h-98,b-cx-20,66,line,10);rect(dc,cx+11,h-97,b-cx-22,64,sheet,9);}
 }
 txt(dc,17,h-24,100,24,busy?L"●   Working":L"●   Ready",tiny,accent);
 if(lastDuration&&!busy)txt(dc,123,h-24,360,24,(lastFailed?W(L"Failed   "):W(L"Completed   "))+to_wstring(lastDuration)+L" ms",tiny,lastFailed?RGB(253,138,140):dim);
 txt(dc,w-245,h-24,240,24,L"Ln "+to_wstring(active+1)+L", Col "+to_wstring(sel.cpMin-SendMessageW(edit,EM_LINEINDEX,active,0)+1)+L"      UTF-8      VAY",tiny,dim,true);
}

