#include <atomic>
#include <memory>
extern "C" {
 int sqlite3_open_v2(const char*,void**,int,const char*);
 int sqlite3_close(void*);
 int sqlite3_prepare_v2(void*,const char*,int,void**,const char**);
 int sqlite3_step(void*);
 int sqlite3_bind_text(void*,int,const char*,int,void*);
 int sqlite3_column_count(void*);
 const char* sqlite3_column_name(void*,int);
 const unsigned char* sqlite3_column_text(void*,int);
 int sqlite3_column_type(void*,int);
 int sqlite3_finalize(void*);
 int sqlite3_limit(void*,int,int);
 void sqlite3_progress_handler(void*,int,int(*)(void*),void*);
}
struct Match{W label,path,body;int row=0,column=0,length=0;};
struct Query{
 int generation,mode,page;
 W needle,base,active,buffer,db,table,status;
 vector<W> tables;
 vector<Match> list;
 bool more=false;
 ULONGLONG until=0;
};
static atomic<int> generation;
static unique_ptr<Query> latest;
static W dbFile,workspace,tableName;
static int pageNo;
static bool changing,currentOnly;
static W cleanLine(W s){for(auto& c:s)if(c=='\n'||c=='\r'||c=='\t')c=L' ';return s;}
static void searchText(Query& q,const W& path,const W& data){
 size_t at=0;int row=0;
 while(at<data.size()&&q.list.size()<400){
  size_t end=data.find(L'\n',at);if(end==W::npos)end=data.size();
  size_t col=at;
  while(col<end&&q.list.size()<400){
   int k=FindStringOrdinal(FIND_FROMSTART,data.data()+col,int(end-col),q.needle.c_str(),-1,TRUE);
   if(k<0)break;
   col+=k;
   W excerpt=cleanLine(data.substr(col>at+12?col-12:at,min(size_t(75),end-(col>at+12?col-12:at))));
   q.list.push_back({leaf(path)+L":"+to_wstring(row+1)+L"  "+excerpt,path,L"",row,int(col-at),int(q.needle.size())});
   col+=q.needle.size();
  }
  at=end+1;row++;
 }
}
static void workspaceQuery(Query& q){
 if(q.needle.empty()){q.status=L"Search text or file names";return;}
 if(q.base.empty()){searchText(q,q.active,q.buffer);q.status=to_wstring(q.list.size())+L" matches in current file";return;}
 vector<W> todo{q.base};int inspected=0;
 while(!todo.empty()&&q.list.size()<400&&generation==q.generation){
  W folder=todo.back();todo.pop_back();WIN32_FIND_DATAW fd;
  HANDLE find=FindFirstFileW((folder+L"*").c_str(),&fd);
  if(find==INVALID_HANDLE_VALUE)continue;
  do{
   if(q.list.size()>=400||generation!=q.generation)break;
   W name=fd.cFileName,path=folder+name;
   if(fd.dwFileAttributes&(FILE_ATTRIBUTE_REPARSE_POINT|FILE_ATTRIBUTE_OFFLINE))continue;
   if(fd.dwFileAttributes&FILE_ATTRIBUTE_DIRECTORY){
    if(name[0]!=L'.'&&name!=L"node_modules"&&name!=L"Builds")todo.push_back(path+L"\\");
    continue;
   }
   auto pos=name.find_last_of(L'.');if(pos==W::npos)continue;
   W ext=name.substr(pos);CharLowerBuffW(ext.data(),ext.size());
   if(W(L"|.vay|.vayc|.vays|.vaya|.vaylib|.vayjslib|.htm|.html|.css|.js|.mjs|.cjs|.json|.md|.txt|").find(L"|"+ext+L"|")==W::npos)continue;
   if(FindStringOrdinal(FIND_FROMSTART,name.c_str(),-1,q.needle.c_str(),-1,TRUE)>=0)q.list.push_back({name,path,L""});
   if(fd.nFileSizeHigh||fd.nFileSizeLow>4000000)continue;
   inspected++;
   if(path==q.active)searchText(q,path,q.buffer);
   else{string s;if(readFile(path,s))searchText(q,path,utf(s));}
  }while(FindNextFileW(find,&fd));
  FindClose(find);
 }
 q.status=to_wstring(q.list.size())+(q.list.size()>=400?L"+ results":L" results")+L"  /  "+to_wstring(inspected)+L" files";
}
static int stopQuery(void* p){
 Query* q=(Query*)p;return q->generation!=generation||GetTickCount64()>q->until;
}
static void databaseQuery(Query& q){
 q.status=L"Open SQLite or VAY-DB";
 if(q.db.empty())return;
 void *db=nullptr,*stmt=nullptr;
 struct Session{void*& db;void*& stmt;~Session(){if(stmt)sqlite3_finalize(stmt);if(db)sqlite3_close(db);}} session{db,stmt};
 auto sql=[&](const string& s){
  if(stmt)sqlite3_finalize(stmt);stmt=nullptr;
  return sqlite3_prepare_v2(db,s.c_str(),-1,&stmt,nullptr)==0;
 };
 if(sqlite3_open_v2(bytes(q.db).c_str(),&db,1,nullptr)){q.status=L"Read-only open failed";return;}
 sqlite3_limit(db,0,4194304);q.until=GetTickCount64()+2500;
 sqlite3_progress_handler(db,1000,stopQuery,&q);
 if(sql("PRAGMA trusted_schema=OFF"))sqlite3_step(stmt);
 if(!sql("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND sql NOT LIKE 'CREATE VIRTUAL%' ORDER BY name LIMIT 500")){q.status=L"Unsupported database";return;}
 auto val=[&](int i){auto v=sqlite3_column_text(stmt,i);return v?utf((const char*)v):W(L"NULL");};
 while(sqlite3_step(stmt)==100)q.tables.push_back(val(0));
 if(q.tables.empty()){q.status=L"No readable tables";return;}
 if(find(q.tables.begin(),q.tables.end(),q.table)==q.tables.end())q.table=q.tables.front();
 auto quoteName=[](string s){string out="\"";for(char c:s){if(c=='"')out+='"';out+=c;}return out+"\"";};
 string name=quoteName(bytes(q.table));
 if(!sql("SELECT * FROM "+name+" LIMIT 0")){q.status=L"Table unavailable";return;}
 int count=min(64,sqlite3_column_count(stmt));string filter,fields;
 vector<W> cols;
 for(int j=0;j<count;j++){
  string column=sqlite3_column_name(stmt,j);cols.push_back(utf(column));
  string key=quoteName(column);
  fields+=(j?",":"")+string("CASE WHEN typeof(")+key+")='blob' THEN '[BLOB]' ELSE substr(CAST("+key+" AS TEXT),1,4096) END";
  if(!q.needle.empty())filter+=(j?" OR ":" WHERE ")+string("instr(lower(CAST(")+key+" AS TEXT)),lower(?1))>0";
 }
 if(!sql("SELECT "+fields+" FROM "+name+filter+" LIMIT 51 OFFSET "+to_string(q.page*50))){q.status=L"Cannot read rows";return;}
 string term=bytes(q.needle);if(!term.empty())sqlite3_bind_text(stmt,1,term.c_str(),-1,(void*)-1);
 int rc;
 while((rc=sqlite3_step(stmt))==100){
  if(q.list.size()==50){q.more=true;break;}
  W line,body;
  for(int j=0;j<count;j++){
   W s=val(j);if(j<3)line+=(j?L"  ·  ":L"")+cleanLine(s.substr(0,72));
   if(body.size()<32000)body+=cols[j]+L"\r\n"+s+(s.size()==4096?L" …":L"")+L"\r\n\r\n";
  }
  q.list.push_back({line,L"",body});
 }
 q.status=rc!=101&&!q.more?L"Stopped or timed out":L"Read only  /  Page "+to_wstring(q.page+1)+L"  /  "+to_wstring(q.list.size())+L" rows";
}
static DWORD WINAPI lookupThread(void* p){
 Query* q=(Query*)p;
 if(q->mode==DATA)databaseQuery(*q);else workspaceQuery(*q);
 if(!PostMessageW(win,WM_APP+31,0,(LPARAM)q))delete q;
 return 0;
}
static void queryLater(bool reset=true){
 if(changing||!toolMode)return;
 ++generation;if(reset)pageNo=0;
 SetTimer(win,33,180,nullptr);
}
static void runQuery(){
 KillTimer(win,33);if(!toolMode)return;
 auto q=new Query{generation.load(),toolMode,pageNo,text(queryBox),currentOnly?W():workspace,file,toolMode==DATA?L"":text(edit),dbFile,tableName};
 SetWindowTextW(infoBox,L"Searching…");
 HANDLE thread=CreateThread(NULL,0,lookupThread,q,0,NULL);
 if(thread)CloseHandle(thread);else delete q;
}
static void displayQuery(Query* ptr){
 unique_ptr<Query> q(ptr);if(q->generation!=generation||q->mode!=toolMode)return;
 changing=true;latest=move(q);
 SetWindowTextW(infoBox,latest->status.c_str());
 SendMessageW(matchesBox,WM_SETREDRAW,FALSE,0);SendMessageW(matchesBox,LB_RESETCONTENT,0,0);
 for(auto& row:latest->list)SendMessageW(matchesBox,LB_ADDSTRING,0,(LPARAM)row.label.c_str());
 SendMessageW(matchesBox,WM_SETREDRAW,TRUE,0);InvalidateRect(matchesBox,nullptr,TRUE);
 if(toolMode==DATA){
  SendMessageW(tablesBox,CB_RESETCONTENT,0,0);tableName=latest->table;
  for(auto& s:latest->tables)SendMessageW(tablesBox,CB_ADDSTRING,0,(LPARAM)s.c_str());
  SendMessageW(tablesBox,CB_SELECTSTRING,-1,(LPARAM)tableName.c_str());
  EnableWindow(backPage,pageNo>0);EnableWindow(nextPage,latest->more);
 }
 changing=false;
}
static void showTool(int mode){
 explorer=true;toolMode=mode;pageNo=0;workspace=root;currentOnly=false;
 SetWindowTextW(connectBtn,mode==DATA?(dbFile.empty()?L"Open database…":leaf(dbFile).c_str()):L"Workspace  /  Choose folder");
 SetWindowTextW(infoBox,mode==DATA?L"Filter rows":L"Search files and code");
 changing=true;SetWindowTextW(queryBox,L"");changing=false;
 layout();SetFocus(queryBox);queryLater();
}
static void chooseScope(){
 IFileOpenDialog* dlg=nullptr;
 if(FAILED(CoCreateInstance(CLSID_FileOpenDialog,nullptr,CLSCTX_INPROC_SERVER,IID_PPV_ARGS(&dlg))))return;
 DWORD flags;dlg->GetOptions(&flags);dlg->SetOptions(flags|FOS_PICKFOLDERS|FOS_FORCEFILESYSTEM);
 if(SUCCEEDED(dlg->Show(win))){
  IShellItem* item=nullptr;if(SUCCEEDED(dlg->GetResult(&item))){
   PWSTR path=nullptr;if(SUCCEEDED(item->GetDisplayName(SIGDN_FILESYSPATH,&path))){
    workspace=path;CoTaskMemFree(path);
    SetWindowTextW(connectBtn,leaf(workspace).c_str());if(workspace.back()!=L'\\')workspace+=L'\\';
    currentOnly=false;queryLater();SetFocus(queryBox);
   }item->Release();
  }
 }
 dlg->Release();
}
static void pickDatabase(){
 wchar_t selected[4096]={};OPENFILENAMEW of={sizeof(of)};of.hwndOwner=win;of.lpstrFile=selected;of.nMaxFile=4096;
 of.lpstrFilter=L"VAY-DB and SQLite\0*.sqlite;*.sqlite3;*.db;*.vaydb\0All files\0*.*\0";
 of.Flags=OFN_FILEMUSTEXIST|OFN_NOCHANGEDIR;
 if(GetOpenFileNameW(&of)){dbFile=selected;tableName.clear();SetWindowTextW(connectBtn,leaf(dbFile).c_str());queryLater();}
}
static void activateResult(){
 int i=SendMessageW(matchesBox,LB_GETCURSEL,0,0);
 if(!latest||latest->generation!=generation||i<0||i>=(int)latest->list.size())return;
 Match m=latest->list[i];
 if(toolMode==DATA){output(m.body);return;}
 if(file!=m.path)openFile(m.path);if(file!=m.path)return;
 int offset=SendMessageW(edit,EM_LINEINDEX,m.row,0);if(offset<0)return;
 SendMessageW(edit,EM_SETSEL,offset+m.column,offset+m.column+m.length);SendMessageW(edit,EM_SCROLLCARET,0,0);SetFocus(edit);
}
