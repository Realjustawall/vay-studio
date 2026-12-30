'use strict';
const api=acquireVsCodeApi();
const buttons=document.querySelectorAll('button');
const statusLabel=document.querySelector('#status');
const output=document.querySelector('pre');
let target='web';
for(const button of buttons)button.onclick=()=>{
  if(button.dataset.id){
    target=button.dataset.id;
    for(const choice of document.querySelectorAll('[data-id]')) choice.setAttribute('aria-pressed',String(choice===button));
    document.querySelector('[data-action=build]').textContent='Build '+button.childNodes[1].textContent+' →';
    return;
  }
  for(const item of buttons)item.disabled=true;
  statusLabel.textContent='Working';
  output.textContent=button.textContent+' …';
  api.postMessage({action:button.dataset.action,target});
};
window.addEventListener('message',({data})=>{
  for(const item of buttons)item.disabled=false;
  statusLabel.textContent=data.status;
  output.textContent=data.ms+' ms\n'+data.text;
});
