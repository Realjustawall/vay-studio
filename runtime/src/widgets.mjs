export const widgets = {
  hero: ['Start a new chapter','An independent design journal.'],
  metric: ['Monthly visits','24,861'],
  progress: ['Storage','68'],
  badge: ['Available','Online'],
  quote: ['Design for the everyday.','Studio notes'],
  profile: ['Mira Chen','Product designer'],
  price: ['Studio plan','$24 / month'],
  event: ['Team critique','Thursday · 14:30'],
  notice: ['Changes saved','All files are up to date.'],
  checklist: ['Review the prototype','Check mobile layouts'],
  switch: ['Notifications','Enable updates'],
  search: ['Search projects',''],
  email: ['Email address',''],
  date: ['Start date',''],
  slider: ['Intensity','65'],
  swatch: ['Accent color','#9778ff'],
  notes: ['Project name','Untitled'],
  counter: ['Quantity','1'],
  stats: ['Revenue','+24%'],
  timeline: ['First release','Today · 10:30'],
  link: ['Open documentation','https://example.com'],
  code: ['Command','node cli.mjs doctor'],
  banner: ['New collection','Spring edition'],
  bars: ['Weekly activity','28,45,38,72,54,93,76'],
  steps: ['Deployment','Build|Test|Publish'],
  receipt: ['Order summary','Subtotal $48|Delivery $6|Total $54'],
  initials: ['Contributors','Sam|Alex|Robin'],
  tile: ['Workspace','Design systems']
};

export function widgetNodes(kind, name, label, value) {
  if (!Object.hasOwn(widgets,kind) || !/^[a-z][a-z0-9-]{0,20}$/.test(name) ||
      ![name,label,value].every(v => typeof v === 'string') || !label.trim()) return null;
  const nodes = [['Bx','section',name + ' ui-box ui-' + kind]];
  const field = {switch:'checkbox',search:'search',email:'email',date:'date',slider:'range',swatch:'color',notes:'text'}[kind];
  if (kind === 'bars') {
    const values = value.split(',');
    if (values.length > 12 || !values.every(v=>/^(100|[1-9]?[0-9])$/.test(v))) return null;
    nodes.push(['El','strong','ui-label',label],['Bx','div','ui-bars']);
    values.forEach((v,i)=>nodes.push(['El','span','ui-bar '+name+'-b'+i,v]));
    nodes.push(['Ge']);
  } else if (['steps','receipt','initials'].includes(kind)) {
    const parts = value.split('|').map(v=>v.trim());
    if (parts.length > 8 || parts.some(v=>!v)) return null;
    nodes.push(['El','strong','ui-label',label],['Bx','div','ui-group']);
    parts.forEach((v,i)=>nodes.push(['El','span','ui-item',kind==='steps' ? (i+1)+'. '+v : v]));
    nodes.push(['Ge']);
  } else if (field) {
    nodes.push(['El','strong','ui-label',label],['Fd',field,name + '-input',label,kind === 'switch' ? 'false' : value]);
    if (kind === 'switch') nodes.push(['El','small','ui-muted',value]);
  } else if (kind === 'counter') {
    if (!/^-?\d{1,5}$/.test(value)) return null;
    nodes.push(['El','strong','ui-label',label],['Nm',Number(value),1,1,0]);
  } else if (kind === 'link') {
    nodes.push(['Li',label,value]);
  } else if (kind === 'checklist') {
    for (const item of [label,value]) nodes.push(['Bx','div','ui-line'],['Fd','checkbox','ui-check',item,'false'],['El','span','ui-label',item],['Ge']);
  } else if (kind === 'progress') {
    if (!/^(100|[1-9]?\d)$/.test(value)) return null;
    nodes.push(['El','strong','ui-label',label],['El','span','ui-muted',value+'%'],
      ['Bx','div','ui-track'],['El','span',name+'-fill',''],['Ge']);
  } else {
    if (kind === 'profile') nodes.push(['El','span','ui-avatar',Array.from(label)[0]]);
    const large = ['hero','banner','quote','tile'].includes(kind);
    const metric = ['metric','price','stats'].includes(kind);
    nodes.push(['El',large ? 'h2' : 'strong',large ? 'ui-heading' : 'ui-label',label],
      ['El',kind === 'code' ? 'code' : 'span',metric ? 'ui-number' : 'ui-muted',value]);
  }
  nodes.push(['Ge']);
  return nodes;
}

export function widgetStyles(kinds, fills) {
  const rules = [
    ['ui-box','display:grid;align-content:center;gap:12px;min-width:0;padding:24px;border-radius:20px;background:var(--x-card,#22242b);color:var(--x-ink,#fafafa);border:1px solid var(--x-edge,#383941);overflow-wrap:anywhere'],
    ['ui-muted','opacity:.78;font-size:.92rem'],
    ['ui-label','font-weight:600;letter-spacing:-.02em'],
    ['ui-box/input','width:100%;min-width:0;accent-color:var(--x-accent,#b7aaff)'],
    ['ui-box','focus-within','outline:2px solid var(--x-accent,#b7aaff)']
  ];
  const add = (group,...rule) => { if (group.some(k => kinds.has(k))) rules.push(rule); };
  add(['hero','banner','quote','tile'],'ui-heading','font-size:clamp(28px,4vw,60px);font-weight:600;line-height:1.04;letter-spacing:-.055em');
  add(['metric','price','stats'],'ui-number','font-size:clamp(26px,3vw,48px);font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.05em;color:var(--x-accent,#b7aaff)');
  add(['hero','banner'],'ui-hero,ui-banner','grid-column:1 / -1;background:linear-gradient(115deg,var(--x-card,#22242b) 35%,var(--x-edge,#473d70));padding:clamp(24px,5vw,68px)');
  add(['quote'],'ui-quote','font-family:Georgia,serif;font-style:italic');
  add(['tile'],'ui-tile','aspect-ratio:1;background:radial-gradient(circle at 90% 0%,var(--x-edge,#473d70),var(--x-card,#22242b) 70%)');
  add(['profile'],'ui-avatar','display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:var(--x-accent,#b7aaff);color:var(--x-bg,#14151a);font-weight:700');
  add(['badge','notice','timeline','event'],'ui-badge,ui-notice,ui-timeline,ui-event','border-inline-start:4px solid var(--x-accent,#b7aaff)');
  add(['checklist'],'ui-line','display:flex;align-items:center;gap:12px');
  add(['checklist'],'ui-line','has-checked','opacity:.65;text-decoration:line-through');
  add(['switch','checklist'],'ui-switch/input,ui-line/input','width:22px;height:22px;cursor:pointer');
  add(['progress'],'ui-track','background:var(--x-edge,#383941);border-radius:8px;overflow:hidden');
  add(['bars'],'ui-bars','display:flex;align-items:end;gap:4px;height:128px;overflow:auto');
  add(['bars'],'ui-bar','flex:1;min-width:24px;text-align:center;border-radius:6px;color:var(--x-bg,#14151a);background:var(--x-accent,#b7aaff);font-size:12px');
  add(['steps','receipt','initials'],'ui-group','display:flex;flex-wrap:wrap;gap:8px');
  add(['steps','receipt','initials'],'ui-item','padding:8px;border-radius:12px;border:1px solid var(--x-edge,#383941)');
  add(['receipt'],'ui-receipt','gap:20px');
  add(['initials'],'ui-initials','border-inline-start:4px solid var(--x-accent,#b7aaff)');
  for (const [name,value] of fills) if (typeof value === 'number')
    rules.push([name,'height:calc(20px + '+value+'px)']);
  else rules.push([name+'-fill','display:block;height:8px;background:var(--x-accent,#b7aaff);width:'+value+'%']);
  add(['link'],'ui-link/link','color:var(--x-accent,#b7aaff)');
  return rules.map(rule => ['Cs',rule[0],rule.length === 3 ? rule[1] : '',rule.at(-1)]);
}
