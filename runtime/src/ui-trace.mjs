const capacity=128;
const namePattern=/^[a-z][a-z0-9-]{0,31}$/;
const safeInt=value=>Number.isSafeInteger(value)&&value>=0&&value<=100000;

export function mountUITrace(root) {
  const events=[];
  let sequence=0;
  let active=true;
  const controller=new AbortController();
  const {signal}=controller;
  const remember=(type,detail)=>{
    if (!active) return;
    if (events.length===capacity) events.shift();
    events.push({sequence:++sequence,time:Math.round(performance.now()),type,...detail});
  };
  root.addEventListener('click', event=>{
    const names=event.target.closest?.('button[data-xny-el]')?.dataset.xnyEl;
    if (names) remember('button',{names:names.split(/\s+/).filter(name=>namePattern.test(name)).slice(0,8)});
  },{signal,capture:true});
  root.addEventListener('xty:state',event=>{
    const {name,value}=event.detail ?? {};
    if (typeof name==='string' && typeof value==='string' && namePattern.test(name) && namePattern.test(value)) {
      remember('state',{name,value});
    }
  },{signal});
  root.addEventListener('xty:virtual',event=>{
    const {start,end,count}=event.detail ?? {};
    if ([start,end,count].every(safeInt) && start<=end && end<=count) remember('window',{start,end,count});
  },{signal});
  const changes=new MutationObserver(records=>{
    for (const {target} of records) {
      if (target.localName==='dialog' && target.dataset.xtyDialog) {
        remember('dialog',{id:target.dataset.xtyDialog,open:target.open});
      }
    }
  });
  changes.observe(root,{subtree:true,attributes:true,attributeFilter:['open']});
  Object.defineProperty(root,'xnyDiagnostics',{
    configurable:true,
    value:Object.freeze({
      snapshot:()=>structuredClone(events),
      clear:()=>{events.length=0;},
      capacity
    })
  });
  remember('ready',{});
  return ()=>{
    active=false;
    controller.abort();
    changes.disconnect();
    delete root.xnyDiagnostics;
  };
}
