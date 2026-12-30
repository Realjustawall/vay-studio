const namePattern = /^[a-z][a-z0-9-]{0,31}$/;
const easings = {linear:'linear',in:'ease-in',out:'ease-out',inout:'ease-in-out',ease:'ease',
  spring:'linear(0,.27,.68,.94,1.08,1.11,1.07,1.025,.99,.986,1)'};
const repeats = {once:'1 normal',loop:'infinite normal',alternate:'infinite alternate'};
const decimal = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;
const vector = (values,count,limit) => values.length===count &&
  values.every(value=>decimal.test(value) && Math.abs(Number(value))<=limit);

function frame(source, fail) {
  const values = new Map();
  for (const pair of source.split(';').map(part=>part.trim()).filter(Boolean)) {
    const [key,...args] = pair.split(/\s+/);
    let property = key;
    let value;
    if (key === 'opacity' && vector(args,1,1) && Number(args[0])>=0) value = args[0];
    if (key === 'move' && vector(args,3,2000)) { property='translate'; value=args.map(arg=>arg+'px').join(' '); }
    if (['rx','ry','rz'].includes(key) && vector(args,1,3600)) {
      property='rotate'; value=key[1]+' '+args[0]+'deg';
    }
    if (key === 'scale' && vector(args,1,10) && Number(args[0])>=0) value=args[0];
    if (key === 'blur' && vector(args,1,40) && Number(args[0])>=0) { property='filter'; value='blur('+args[0]+'px)'; }
    if (value === undefined || values.has(property)) fail('Invalid or duplicate animation property: ' + key);
    values.set(property,value);
  }
  if (!values.size) fail('Animation needs at least one typed property.');
  return values;
}

export function compileAnimation(source, prefix) {
  const motions=new Map();
  const targets=new Set();
  const output=[];
  const lines=source.split(/\r?\n/);
  let current;
  const fail=(message,line)=> {const error=new Error(message); error.line=line; throw error;};
  if (!['!vaya','!veya','!xnya'].includes(lines[0].trim())) fail('Expected !vaya on the first line.',1);
  for (let index=1;index<lines.length;index++) {
    const line=lines[index].trim();
    if (!line || line.startsWith('//')) continue;
    const bad=message=>fail(message,index+1);
    if (current) {
      if (line === 'end') {
        if (current.frames[0]?.[0]!==0 || current.frames.at(-1)?.[0]!==100) bad('A motion must start at 0 and end at 100.');
        current=null;
        continue;
      }
      const at=/^at\s+(\d{1,3})\s*\|\s*(.+)$/.exec(line);
      const time=Number(at?.[1]);
      if (!at || time>100 || time<=(current.frames.at(-1)?.[0]??-1) || current.frames.length>=32) {
        bad('Expected an increasing keyframe percentage, with at most 32 keyframes.');
      }
      const props=frame(at[2],bad);
      if (!current.props) current.props=[...props.keys()];
      if (props.size!==current.props.length || !current.props.every(property=>props.has(property))) {
        bad('All frames of a motion must set the same properties.');
      }
      current.frames.push([time,props]);
      continue;
    }
    const motion=/^motion\s+(\S+)\s+(\d{1,5})\s+(\S+)\s+(\S+)$/.exec(line);
    if (motion) {
      const [,name,ms,easing,repeat]=motion;
      if (!namePattern.test(name)||motions.has(name)||motions.size>=24||Number(ms)<1||Number(ms)>60000||
          !Object.hasOwn(easings,easing)||!Object.hasOwn(repeats,repeat)) bad('Invalid motion name, duration, easing or repetition.');
      current={name:prefix+'-'+name,settings:ms+'ms '+easings[easing]+' '+repeats[repeat]+' both',frames:[]};
      motions.set(name,current);
      continue;
    }
    const apply=/^apply\s+(\S+)\s+(.+)$/.exec(line);
    if (!apply || !namePattern.test(apply[1]) || targets.has(apply[1]) || targets.size>=32) bad('Expected a unique apply target or a motion.');
    const picked=apply[2].split(',').map(name=>motions.get(name.trim()));
    if (picked.length>6 || picked.some(item=>!item)) bad('Apply can reference up to six earlier motions.');
    const props=picked.flatMap(item=>item.props);
    if (new Set(props).size!==props.length) bad('Composed motions cannot animate the same property.');
    targets.add(apply[1]);
    const selector='[data-xny-el~="'+apply[1]+'"]';
    output.push(selector+'{animation:'+picked.map(item=>item.name+' '+item.settings).join(',')+'}');
    output.push('@media(prefers-reduced-motion:reduce){'+selector+'{animation:none}}');
  }
  if (current) fail('Unclosed animation motion.',lines.length);
  if (!targets.size) fail('At least one apply instruction is required.',lines.length);
  const frames=[...motions.values()].map(item=>'@keyframes '+item.name+'{'+item.frames.map(([time,props])=>
    time+'%{'+[...props].map(([key,value])=>key+':'+value).join(';')+'}').join('')+'}');
  return [...frames,...output].join('\n');
}
