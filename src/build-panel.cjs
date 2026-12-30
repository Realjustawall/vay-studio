'use strict';
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const targets=[['web','Web','HTML','◎'],['windows','Windows','EXE','⊞'],['linux','Linux','ELF','⌘'],['android','Android','APK','▯']];
function openBuild(vscode,context,source,execute){
  const media=vscode.Uri.joinPath(context.extensionUri,'media');
  const panel=vscode.window.createWebviewPanel('vayStudio.buildPanel','Build Studio',vscode.ViewColumn.Active,
    {enableScripts:true,retainContextWhenHidden:true,localResourceRoots:[media]});
  const view=panel.webview;
  const nonce=randomUUID();
  const uri=file=>view.asWebviewUri(vscode.Uri.joinPath(media,file));
  const options=source.kind==='web'?targets.slice(0,1):targets;
  const entry=path.basename(source.entry).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  view.html=`<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${view.cspSource}; script-src 'nonce-${nonce}'">
  <link rel="stylesheet" href="${uri('build.css')}"></head><body><main>
  <header><span class="logo">Y</span> VAY STUDIO <span id="status">Ready</span></header>
  <h1>Build your app</h1><p class="file">${entry}</p>
  <section><h2>Destination</h2><div class="grid">${options.map(([id,label,format,icon],i)=>`<button data-id="${id}" aria-pressed="${!i}"><b aria-hidden="true">${icon}</b>${label}<small>${format}</small></button>`).join('')}</div>
  <footer><button data-action="preview">Preview</button><button data-action="build">Build Web →</button></footer></section>
  <nav>${source.kind==='web'?'':'<button data-action="debug">Build with debug info</button><button data-action="check">Check source</button><button data-action="diagnose">Debug web build</button>'}<button data-action="database">Inspect VAY DB</button></nav>
  <section><h2>Activity</h2><pre aria-live="polite">Choose a destination to begin.</pre></section>
  </main><script nonce="${nonce}" src="${uri('build.js')}"></script></body></html>`;
  let busy=false;
  const subscription=view.onDidReceiveMessage(async message=>{
    const {action,target}=message??{};
    if(busy || !options.some(([id])=>id===target) || !['preview','check','build','debug','diagnose','database'].includes(action))return;
    if(source.kind==='web' && ['check','debug','diagnose'].includes(action))return;
    busy=true;
    const start=Date.now();
    try {
      const result=await execute(action,target);
      await view.postMessage({status:'Done',text:String(result??'Finished'),ms:Date.now()-start});
    } catch(error) {
      await view.postMessage({status:'Failed',text:error.message,ms:Date.now()-start});
    } finally {busy=false;}
  });
  panel.onDidDispose(()=>subscription.dispose());
}
module.exports={openBuild};
