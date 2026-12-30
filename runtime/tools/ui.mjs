import {recipes,recipeState} from '../src/ui-recipes.mjs';
import {widgets} from '../src/widgets.mjs';
import {palettes} from '../src/themes.mjs';
import {parse} from '../src/language.mjs';
import {authoredCss} from '../src/authored-css.mjs';
import {compose, colors, instance, themed} from '../src/ui-source.mjs';

const $ = id => document.getElementById(id);
const {library,icons,script,css} = JSON.parse($('data').textContent);
const frame = document.querySelector('iframe');
const settings = ['hue','tone','width','gap','radius','palette'];
const initial = () => ({items:[],selected:-1,hue:155,tone:2,width:235,gap:16,radius:20,palette:25,template:null,manual:null});
let state = initial();
state.items = ['hero','metric','progress','counter','profile','switch'].map(instance);
let mode = 'components';
let editing = false;
let timer;
const past = [], future = [];
const colorID = () => state.tone*360 + state.hue;
const selectedTemplate = () => library.find(item=>item.id===state.template);
function source() {
  if (state.manual !== null) return state.manual;
  if (state.template) return themed(selectedTemplate(),state.palette);
  return compose(state.items,colorID(),state.width,state.gap,state.radius);
}
function checkpoint() {
  past.push(structuredClone(state));
  if (past.length>50) past.shift();
  future.length=0;
}
function restore(from,to) {
  if (!from.length) return;
  to.push(state);
  state=from.pop();
  refresh();
}
function button(label,click) {
  const b=document.createElement('button');
  b.textContent=label;
  b.onclick=click;
  return b;
}
function libraryList() {
  const query=$('search').value.toLowerCase().trim();
  const templates=mode==='templates';
  $('catalog').hidden=!templates;
  $('items').className=mode;
  $('items').replaceChildren();
  $('templates').setAttribute('aria-pressed',templates);
  $('components').setAttribute('aria-pressed',!templates);
  if (templates) {
    const matches=recipes.filter(item=>item.id.includes(query.replaceAll(' ','-')) || item.title.toLowerCase().includes(query));
    $('recipe').replaceChildren(new Option('Choose layout ('+matches.length+')',''));
    for (const item of matches) $('recipe').add(new Option(item.title,item.id));
    for (const item of library) {
      if (!(item.title+' '+item.category+' '+item.id).toLowerCase().includes(query)) continue;
      const b=button(item.title,()=>{
        checkpoint();
        state.template=item.id;
        state.manual=null;
        refresh();
      });
      const category=document.createElement('small');
      category.textContent=item.category;
      b.append(category);
      b.setAttribute('aria-pressed',state.template===item.id);
      $('items').append(b);
    }
  } else {
    for (const kind of Object.keys(widgets)) {
      if (!kind.includes(query)) continue;
      $('items').append(button('+ '+kind,()=>{
        checkpoint();
        if (state.template || state.manual!==null) state=initial();
        const item=instance(kind,state.items.length);
        state.items.push(item);
        state.selected=state.items.length-1;
        refresh();
      }));
    }
  }
  if (!templates && !$('items').childElementCount) $('items').textContent='No matches';
}
function layers() {
  $('layers').replaceChildren();
  state.items.forEach((item,i)=>{
    const row=document.createElement('div');
    row.className='line';
    const name=button(item[0],()=>{state.selected=i;layers();});
    name.className='grow';
    name.setAttribute('aria-pressed',state.selected===i);
    row.append(name);
    for(const [delta,label,title] of [[-1,'↑','Move up'],[1,'↓','Move down'],[0,'×','Remove']]){
      const b=button(label,()=>{
        checkpoint();
        state.items.splice(i,1);
        if(delta) state.items.splice(i+delta,0,item);
        state.selected=Math.min(i+delta,state.items.length-1);
        refresh();
      });
      b.disabled=i+delta<0 || i+delta>=state.items.length;
      b.setAttribute('aria-label',title+' '+item[0]);
      row.append(b);
    }
    $('layers').append(row);
  });
  const selected=state.items[state.selected];
  $('edit').hidden=!selected;
  if(selected) [$('label').value,$('value').value]=selected.slice(2);
}
function render() {
  clearTimeout(timer);
  $('undo').disabled=!past.length;
  $('redo').disabled=!future.length;
  $('preview').setAttribute('aria-pressed',!editing);
  $('source').setAttribute('aria-pressed',editing);
  frame.style.position=editing?'absolute':'';
  frame.style.visibility=editing?'hidden':'';
  $('code').hidden=!editing;
  $('size').textContent='';
  $('save').disabled=true;
  $('swatches').replaceChildren(...Object.values(colors(colorID())).map(color=>{
    const chip=document.createElement('i');
    chip.style.background=color;
    chip.title=color;
    return chip;
  }));
  try {
    const text=source();
    if ($('code').value!==text) $('code').value=text;
    const ir=parse(text);
    $('save').disabled=false;
    $('size').textContent=ir.instructions.length+' instructions · '+new TextEncoder().encode(text).length+' bytes';
    $('notice').textContent='';
    if(editing)return;
    const styles=authoredCss(ir.instructions,{});
    const bytes=new TextEncoder().encode(JSON.stringify([ir,'canvas','gallery','',icons,'']));
    let data='';
    for(let i=0;i<bytes.length;i+=8192)data+=String.fromCharCode(...bytes.subarray(i,i+8192));
    frame.srcdoc='<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';script-src \'unsafe-inline\';style-src \'unsafe-inline\';img-src data:;base-uri \'none\';form-action \'none\'"><style>'+
      (styles?'@layer xny-base{'+css+'}'+styles:css)+'</style><div id="root" data-xny="'+btoa(data)+'"></div><script>'+script+'</script>';
  } catch(error) {
    $('notice').textContent=(error.line?'Line '+error.line+' · ':'')+error.message;
  }
}
function refresh() {
  const manual=state.manual!==null;
  $('manual').hidden=!manual;
  $('theme').hidden=manual || !state.template;
  $('design').hidden=manual || !!state.template;
  $('summary').textContent=selectedTemplate()?.summary??'';
  state.items.forEach((item,index)=>item[1]='block'+index);
  for(const key of settings) $(key).value=state[key];
  layers();
  libraryList();
  render();
}
$('recipe').onchange=()=>{
  const recipe=recipes.find(row=>row.id===$('recipe').value);
  if (!recipe) return;
  checkpoint();
  state={...initial(),...recipeState(recipe)};
  mode='components';
  $('search').value='';
  refresh();
};
for(let i=0;i<10;i++) $('tone').add(new Option((i<5?'Dark':'Light')+' · '+(i%5+1),i));
palettes.forEach((p,i)=>$('palette').add(new Option(p.name,i)));
for(const key of settings) {
  $(key).oninput=()=>{checkpoint();state[key]=Number($(key).value);render();};
}
for(const [id,index] of [['label',2],['value',3]]) {
  $(id).oninput=()=>{checkpoint();state.items[state.selected][index]=$(id).value;clearTimeout(timer);timer=setTimeout(render,160);};
}
$('code').oninput=()=>{
  checkpoint();
  state.manual=$('code').value;
  $('manual').hidden=false;
  $('design').hidden=$('theme').hidden=true;
  render();
};
$('device').onchange=()=>frame.style.width=$('device').value;
$('undo').onclick=()=>restore(past,future);
$('redo').onclick=()=>restore(future,past);
$('source').onclick=()=>{editing=true;render();};
$('preview').onclick=()=>{editing=false;render();};
$('blank').onclick=()=>{checkpoint();state=initial();mode='components';$('search').value='';refresh();};
$('save').onclick=()=>{
  const text=source();
  parse(text);
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  a.download=(state.template || 'canvas')+'.vay';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
for(const id of ['templates','components']) $(id).onclick=()=>{mode=id;$('search').value='';libraryList();};
$('search').oninput=libraryList;
refresh();
