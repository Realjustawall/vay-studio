const {test}=require('node:test');
const assert=require('node:assert/strict');
const {openBuild}=require('../src/build-panel.cjs');
test('Build Studio validates targets and returns results',async()=>{
  let send;
  const replies=[];
  const view={asWebviewUri:x=>x,onDidReceiveMessage:fn=>{send=fn;},postMessage:r=>replies.push(r)};
  const api={Uri:{joinPath:(a,b)=>a+'/'+b},ViewColumn:{},window:{createWebviewPanel:()=>({webview:view,onDidDispose(){}})}};
  openBuild(api,{extensionUri:'.'},{kind:'vay',entry:'<sample>.vay'},async(a,b)=>a+' '+b);
  assert.match(view.html,/&lt;sample&gt;/);
  for(const target of ['web','android','windows','linux'])await send({action:'debug',target});
  await send({action:'build',target:'invalid'});
  await send({action:'unknown',target:'web'});
  assert.equal(replies.length,4);
  assert.equal(replies[2].text,'debug windows');
});
