import {virtualLimit,virtualWindow} from './virtual-window.mjs';

let identity=0;
function validateCount(value) {
  if (!Number.isInteger(value) || value<0 || value>virtualLimit) {
    throw new RangeError('A virtual collection supports up to '+virtualLimit+' items.');
  }
  return value;
}

export function mountVirtual(viewport,{
  count, render, rowHeight=44, minColumnWidth=0, overscan=3, onActivate
}={}) {
  let total=validateCount(count);
  if (!(viewport instanceof HTMLElement) || typeof render!=='function' ||
      !Number.isInteger(rowHeight) || rowHeight<24 || rowHeight>240 ||
      !Number.isInteger(minColumnWidth) || (minColumnWidth!==0 && (minColumnWidth<96 || minColumnWidth>1600)) ||
      !Number.isInteger(overscan) || overscan<0 || overscan>24 ||
      (onActivate!==undefined && typeof onActivate!=='function')) throw new TypeError('Invalid virtual collection options.');
  const document=viewport.ownerDocument;
  const prefix='xny-virtual-'+ ++identity +'-';
  const existing=[...viewport.childNodes];
  const attributes=['role','tabindex','aria-activedescendant'].map(name=>[name,viewport.getAttribute(name)]);
  const stage=document.createElement('div');
  stage.style.cssText='position:relative;inline-size:100%;';
  stage.setAttribute('role','presentation');
  const controller=new AbortController();
  const {signal}=controller;
  const nodes=new Map();
  let active=total ? 0 : -1;
  let frame=0;
  let columns=1;
  let previousColumns=0;
  let disposed=false;

  viewport.replaceChildren(stage);
  viewport.setAttribute('role',onActivate ? 'listbox' : 'list');
  if (onActivate) viewport.tabIndex=0;

  function updateSelection() {
    if (!onActivate) return;
    if (nodes.has(active)) viewport.setAttribute('aria-activedescendant',prefix+active);
    else viewport.removeAttribute('aria-activedescendant');
    for (const [index,node] of nodes) node.setAttribute('aria-selected',String(index===active));
  }

  function paint() {
    frame=0;
    if (disposed) return;
    columns=minColumnWidth ? Math.max(1,Math.floor(viewport.clientWidth/minColumnWidth)) : 1;
    const window=virtualWindow({count:total,rowHeight,columns,top:viewport.scrollTop,
      height:viewport.clientHeight,overscan});
    stage.style.blockSize=window.height+'px';
    for (const [index,node] of nodes) {
      if (index<window.start || index>=window.end) { node.remove(); nodes.delete(index); }
    }
    const rebuild=previousColumns!==columns;
    let cursor=stage.firstElementChild;
    for (let index=window.start;index<window.end;index++) {
      let node=nodes.get(index);
      const created=!node;
      if (created) {
        node=document.createElement('div');
        node.id=prefix+index;
        node.dataset.xtyVirtualIndex=String(index);
        node.setAttribute('role',onActivate ? 'option' : 'listitem');
        const content=render(index);
        if (typeof content==='string') node.textContent=content;
        else if (content instanceof Node) node.append(content);
        else throw new TypeError('Virtual items must return text or a DOM node.');
        node.style.cssText='position:absolute;overflow:hidden;box-sizing:border-box;top:0;';
        node.style.blockSize=rowHeight+'px';
        nodes.set(index,node);
      }
      if (created || rebuild) {
        node.style.inlineSize=(100/columns)+'%';
        node.style.insetInlineStart=((index%columns)*100/columns)+'%';
        node.style.transform='translateY('+Math.floor(index/columns)*rowHeight+'px)';
      }
      node.setAttribute('aria-posinset',String(index+1));
      node.setAttribute('aria-setsize',String(total));
      if (node!==cursor) stage.insertBefore(node,cursor);
      cursor=node.nextElementSibling;
    }
    previousColumns=columns;
    updateSelection();
    viewport.dataset.xtyVirtualStart=String(window.start);
    viewport.dataset.xtyVirtualEnd=String(window.end);
    if (viewport.closest('#root')?.xnyDiagnostics) viewport.dispatchEvent(new CustomEvent('xty:virtual',{
      bubbles:true,detail:{start:window.start,end:window.end,count:total}
    }));
  }

  function schedule() {
    if (!frame && !disposed) frame=requestAnimationFrame(paint);
  }

  function scrollTo(index) {
    if (!Number.isInteger(index) || index<0 || index>=total || disposed) return false;
    columns=minColumnWidth ? Math.max(1, Math.floor(viewport.clientWidth/minColumnWidth)) : 1;
    const top=Math.floor(index/columns)*rowHeight;
    if (top<viewport.scrollTop) viewport.scrollTop=top;
    else if (top+rowHeight>viewport.scrollTop+viewport.clientHeight) viewport.scrollTop=top+rowHeight-viewport.clientHeight;
    schedule();
    return true;
  }

  function select(index, reveal=true) {
    if (!onActivate || index<0 || index>=total) return;
    active=index;
    if (reveal) scrollTo(index);
    updateSelection();
  }

  if (onActivate) {
    viewport.addEventListener('keydown',event=>{
      if (event.target!==viewport || !total || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key==='Enter' || event.key===' ') {
        event.preventDefault();
        if (active>=0) onActivate(active);
        return;
      }
      const horizontal=getComputedStyle(viewport).direction==='rtl' ? -1 : 1;
      const page=Math.max(1,Math.floor(viewport.clientHeight/rowHeight))*columns;
      const offsets={ArrowDown:columns,ArrowUp:-columns,ArrowRight:horizontal,
        ArrowLeft:-horizontal,PageDown:page,PageUp:-page};
      let target;
      if (Object.hasOwn(offsets,event.key)) target=active+offsets[event.key];
      else if (event.key==='Home') target=0;
      else if (event.key==='End') target=total-1;
      else return;
      event.preventDefault();
      select(Math.max(0,Math.min(total-1,target)));
    },{signal});
    stage.addEventListener('click',event=>{
      if (event.target.closest('button,a,input,select,textarea')) return;
      const row=event.target.closest('[data-xty-virtual-index]');
      if (!row || row.parentElement!==stage) return;
      const index=Number(row.dataset.xtyVirtualIndex);
      viewport.focus({preventScroll:true});
      select(index,false);
      onActivate(index);
    },{signal});
  }
  viewport.addEventListener('scroll',schedule,{passive:true,signal});
  const observer=new ResizeObserver(schedule);
  observer.observe(viewport);
  paint();

  return {
    scrollTo,
    setCount(value) {
      if (disposed) return;
      total=validateCount(value);
      if (total) active=Math.max(0,Math.min(active,total-1));
      else active=-1;
      const max=Math.max(0,Math.ceil(total/columns)*rowHeight-viewport.clientHeight);
      stage.style.blockSize=Math.ceil(total/columns)*rowHeight+'px';
      if (viewport.scrollTop>max) viewport.scrollTop=max;
      schedule();
    },
    invalidate() {
      if (disposed) return;
      nodes.clear();
      stage.replaceChildren();
      schedule();
    },
    dispose() {
      if (disposed) return;
      disposed=true;
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      viewport.replaceChildren(...existing);
      for (const [name,value] of attributes) {
        if (value===null) viewport.removeAttribute(name);
        else viewport.setAttribute(name,value);
      }
      delete viewport.dataset.xtyVirtualStart;
      delete viewport.dataset.xtyVirtualEnd;
    }
  };
}
