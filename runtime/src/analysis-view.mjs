import React, {useId,useMemo,useRef,useState} from 'react';
import {column,fileFormat,numberColumn,numeric,readTable,replaceCell} from './table.mjs';
import {describe,regression} from './statistics.mjs';
import {downloadTable,downloadText,readFileTable} from './project-files.mjs';

const h = React.createElement;
const pageSize = 8;
const number = new Intl.NumberFormat('en',{maximumFractionDigits:2});
const shown = value => value == null ? '—' : number.format(value);
const action = (label, callback, options) => h('button',{type:'button',onClick:callback,...options},label);

function loadSample(entry,path) {
  if (!entry?.source || !path) return {table:null,error:''};
  try {
    const bytes = Uint8Array.from(atob(entry.source.split(',')[1]),char=>char.charCodeAt(0));
    const text = new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    return {table:readTable(text,fileFormat(path)),error:''};
  } catch (error) { return {table:null,error:error.message}; }
}

function bounds(values) {
  let min = Infinity,max = -Infinity;
  for (const value of values) {
    min = Math.min(min,value);
    max = Math.max(max,value);
  }
  if (min === max) { const extra=Math.max(1,Math.abs(min)*.05); min-=extra; max+=extra; }
  return [min,max];
}

function Chart({points,x,y,fit}) {
  const clip = useId();
  if (points.length < 2) return h('div',{className:'xny-analysis-empty'},'Choose columns with at least two numeric pairs.');
  const [minX,maxX] = bounds(points.map(point=>point[0]));
  const [minY,maxY] = bounds(points.map(point=>point[1]));
  const scaleX = v => 58 + 666*(v-minX)/(maxX-minX);
  const scaleY = v => 224 - 198*(v-minY)/(maxY-minY);
  const step = Math.max(1,Math.ceil(points.length/320));
  const sample = points.filter((_,index)=>index%step===0 || index===points.length-1);
  const ticks = Array.from({length:5},(_,i)=>i/4);
  return h('svg',{className:'xny-analysis-chart',viewBox:'0 0 744 262',role:'img','aria-label':y+' by '+x},
    h('title',null,y+' by '+x),
    h('defs',null,h('clipPath',{id:clip},h('rect',{x:58,y:26,width:666,height:198}))),
    ...ticks.map(t=>{
      const position = 224-t*198;
      return h('g',{key:'y'+t},h('line',{x1:58,x2:724,y1:position,y2:position}),
        h('text',{x:47,y:position+4,textAnchor:'end'},shown(minY+(maxY-minY)*t)));
    }),
    ...ticks.map(t=>{
      const position = 58+t*666;
      return h('g',{key:'x'+t},h('line',{x1:position,x2:position,y1:26,y2:224}),
        h('text',{x:position,y:247,textAnchor:'middle'},shown(minX+(maxX-minX)*t)));
    }),
    fit && h('path',{className:'xny-fit',clipPath:'url(#'+clip+')',
      d:'M58 '+scaleY(fit.intercept+fit.slope*minX)+'L724 '+scaleY(fit.intercept+fit.slope*maxX)}),
    ...sample.map(([a,b],index)=>h('circle',{key:index,cx:scaleX(a),cy:scaleY(b),r:sample.length>150?2:3.4})));
}

export function AnalysisView({title,path,entry}) {
  const [initial] = useState(()=>loadSample(entry,path));
  const [table,setTable] = useState(initial.table);
  const [source,setSource] = useState(initial.table ? path.split('/').at(-1) : '');
  const [error,setError] = useState(initial.error);
  const [busy,setBusy] = useState(false);
  const [xLabel,setX] = useState('');
  const [yLabel,setY] = useState('');
  const [page,setPage] = useState(0);
  const [edit,setEdit] = useState(null);
  const [prior,setPrior] = useState(null);
  const [status,setStatus] = useState('');
  const file = useRef(null);
  const generation = useRef(0);

  const fields = useMemo(()=>table ? table.labels.filter((_,index)=>table.rows.some(row=>numeric(row[index])!==null)) : [],[table]);
  const x = fields.includes(xLabel) ? xLabel : fields[0];
  const y = fields.includes(yLabel) ? yLabel : fields[1] ?? fields[0];
  const analysis = useMemo(()=>{
    if (!table || !x || !y) return null;
    const a=numberColumn(table,x), b=numberColumn(table,y);
    const points=a.flatMap((value,index)=>value!==null && b[index]!==null && Math.abs(value)<=1e100 && Math.abs(b[index])<=1e100 ?
      [[value,b[index]]] : []);
    return {points,stats:describe(b),fit:regression(a,b)};
  },[table,x,y]);

  async function importFile(event) {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    const current = ++generation.current;
    setBusy(true);
    setError('');
    try {
      const loaded = await readFileTable(selected);
      if (current !== generation.current) return;
      setTable(loaded); setSource(selected.name); setX(''); setY('');
      setPage(0); setEdit(null); setPrior(null); setStatus('Table loaded.');
    } catch (failure) {
      if (current === generation.current) setError(failure.message);
    } finally { if (current === generation.current) setBusy(false); }
  }
  function save() {
    try {
      const previous = table.rows[edit.row][column(table,edit.label)];
      const value = typeof previous === 'number' && numeric(edit.value)!==null ? numeric(edit.value) : edit.value;
      const updated = replaceCell(table,edit.row,edit.label,value);
      setPrior(table); setTable(updated); setEdit(null); setError(''); setStatus('Cell updated.');
    } catch (failure) { setError(failure.message); }
  }
  function exportFile(kind) {
    try {
      if (kind === 'csv') downloadTable('spectra-table.csv',table);
      else {
        const payload = {source,rows:table.rows.length,x,y,summary:analysis?.stats ?? null,fit:analysis?.fit ?? null};
        downloadText('spectra-report.json',JSON.stringify(payload,null,2)+'\n','application/json');
      }
      setError(''); setStatus('Export prepared.');
    } catch (failure) { setError(failure.message); }
  }
  const stat = analysis?.stats;
  const fit = analysis?.fit;
  const options = fields.map(label=>h('option',{key:label,value:label},label));
  const selector = (name,value,callback)=>h('label',{className:'xny-axis-picker'},h('span',null,name),
    h('select',{value,onChange:event=>callback(event.target.value)},options));
  const pageCount = Math.max(1,Math.ceil((table?.rows.length ?? 0)/pageSize));
  const currentPage = Math.min(page,pageCount-1);
  const visible = table?.rows.slice(currentPage*pageSize,(currentPage+1)*pageSize) ?? [];

  return h('section',{className:'xny-analysis'},
    h('header',{className:'xny-analysis-header'},
      h('div',{className:'xny-analysis-brand'},h('span',{className:'xny-analysis-mark','aria-hidden':true}),h('strong',null,title)),
      h('div',{className:'xny-analysis-actions'},
        h('input',{type:'file',ref:file,hidden:true,'aria-label':'Choose data file',
          accept:'.csv,.tsv,.json,text/csv,text/tab-separated-values,application/json',onChange:importFile}),
        table && action('Report JSON',()=>exportFile('report')),
        action(busy?'Reading…':'Open table',()=>file.current.click(),{className:'xny-analysis-primary',disabled:busy}))),
    h('div',{className:'xny-analysis-main'},
      h('div',{className:'xny-analysis-intro'},
        h('div',null,h('p',{className:'xny-analysis-kicker'},'ANALYSIS WORKSPACE'),
          h('h1',null,'Explore measurements'),
          h('p',{className:'xny-analysis-source'},source || 'Open a CSV, TSV or JSON table.')),
        analysis && h('div',{className:'xny-analysis-selectors'},selector('X column',x,setX),selector('Y column',y,setY))),
      error && h('p',{role:'alert',className:'xny-analysis-notice'},error),
      h('span',{role:'status',className:'xny-analysis-status'},status),
      h('div',{className:'xny-analysis-metrics'},
        ...[['Rows',table?.rows.length],['Mean',stat?.mean],['P95',stat?.p95],['Fit R²',fit?.rSquared]].map(([label,value])=>
          h('div',{key:label,className:'xny-analysis-metric'},h('span',null,label),h('strong',null,shown(value))))),
      h('div',{className:'xny-analysis-dashboard'},
        h('section',{className:'xny-analysis-panel'},
          h('div',{className:'xny-analysis-panel-head'},h('h2',null,'Relationship'),analysis && h('small',null,shown(analysis.points.length)+' pairs')),
          analysis ? h(Chart,{points:analysis.points,x,y,fit}) :
            h('div',{className:'xny-analysis-empty'},'Choose a table with numeric columns.')),
        h('aside',{className:'xny-analysis-panel xny-analysis-summary'},
          h('h2',null,'Distribution'),
          h('div',{className:'xny-analysis-series'},h('span',null,y ?? 'No series'),h('small',null,'Y COLUMN')),
          h('dl',null,...[['Minimum',stat?.min],['Median',stat?.median],['Maximum',stat?.max],
            ['Std deviation',stat?.sd],['Fit slope',fit?.slope],['Missing',stat?.missing]].map(([label,value])=>
            h('div',{key:label},h('dt',null,label),h('dd',null,shown(value))))))),
      table && h('section',{className:'xny-analysis-panel xny-analysis-data'},
        h('div',{className:'xny-analysis-panel-head'},h('div',null,h('h2',null,'Data table'),h('small',null,'Select a cell to edit it.')),
          h('div',{className:'xny-analysis-actions'},prior && action('Undo edit',()=>{
            setTable(prior);setPrior(null);setEdit(null);setStatus('Edit undone.');
          }),action('Export CSV',()=>exportFile('csv')))),
        edit && h('form',{className:'xny-analysis-edit',onSubmit:event=>{event.preventDefault();save();}},
          h('label',null,edit.label+' · row '+(edit.row+1),h('input',{autoFocus:true,value:edit.value,
            onChange:event=>setEdit({...edit,value:event.target.value})})),
          h('button',{type:'submit'},'Save cell'),action('Cancel',()=>setEdit(null))),
        h('div',{className:'xny-analysis-overflow'},
          h('table',null,
            h('thead',null,h('tr',null,h('th',{scope:'col'},'#'),...table.labels.map(label=>h('th',{key:label,scope:'col'},label)))),
            h('tbody',null,...visible.map((row,index)=>{
              const absolute=currentPage*pageSize+index;
              return h('tr',{key:absolute},h('th',{scope:'row'},absolute+1),...row.map((value,col)=>
                h('td',{key:col},action(String(value ?? ''),()=>setEdit({row:absolute,label:table.labels[col],value:String(value??'')}),
                  {'aria-label':'Edit '+table.labels[col]+' row '+(absolute+1)}))));
            })))),
        h('footer',{className:'xny-analysis-pagination'},
          h('span',null,'Page '+(currentPage+1)+' of '+pageCount),
          action('Previous',()=>setPage(currentPage-1),{disabled:currentPage===0}),
          action('Next',()=>setPage(currentPage+1),{disabled:currentPage+1>=pageCount})))));
}
