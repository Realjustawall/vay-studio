import React, {useEffect, useId, useMemo, useRef, useState} from 'react';
import {chartData, chartScale, nearestPoint, seriesNames} from './chart-data.mjs';

const h = React.createElement;
const number = new Intl.NumberFormat(undefined, {maximumSignificantDigits: 7});
const scientific = new Intl.NumberFormat(undefined, {notation: 'scientific', maximumSignificantDigits: 5});
const show = value => value === null ? '—' :
  (Math.abs(value) >= 1e7 || (value !== 0 && Math.abs(value) < .001) ? scientific : number).format(value);

function useWidth() {
  const box = useRef(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  return [box, width];
}

export function ChartView({title, path, entry, xName, series, mode}) {
  const names = useMemo(() => seriesNames(series), [series]);
  const points = useMemo(() => chartData(
    new TextDecoder().decode(Uint8Array.from(atob(entry.source.split(',')[1]), char => char.charCodeAt(0))),
    path.split('.').at(-1).toLowerCase(), xName, names, mode), [entry, path, xName, names, mode]);
  const [box, width] = useWidth();
  const [selected, setSelected] = useState(null);
  const [limit, setLimit] = useState(null);
  const [hidden, setHidden] = useState([]);
  const id = useId();
  const visible = names.map((name, index) => !hidden.includes(index) ? index : -1).filter(index => index !== -1);
  const window = limit ? points.slice(-limit) : points;
  const sample = window[selected ?? window.length - 1];
  const values = window.flatMap(point => visible.map(index => point.ys[index]).filter(value => value !== null));
  if (!values.length) values.push(0);
  const small = width < 440;
  const height = small ? 238 : 280;
  const top = 14;
  const bottom = height - 33;
  const [first, last] = [window[0].x, window.at(-1).x];
  const x = chartScale(first, last, small ? 3 : 6);
  const y = chartScale(Math.min(...values), Math.max(...values), 4, {zero:mode === 'bar', outward:true});
  const left = Math.max(small ? 37 : 47, Math.max(...y.ticks.map(value => show(value).length), 0) * 7 + 11);
  const right = Math.max(left + 8, width - 10);
  if (mode === 'bar' && first !== last) {
    const pad = (last - first) / Math.max(12, window.length * 2);
    x.min -= pad;
    x.max += pad;
  }
  const toX = value => left + (value - x.min) / (x.max - x.min) * (right - left);
  const toY = value => bottom - (value - y.min) / (y.max - y.min) * (bottom - top);
  const minBarSpacing = mode === 'bar' && window.length > 1 ?
    Math.min(...window.slice(1).map((point,index) => toX(point.x) - toX(window[index].x))) : right - left;
  const charWidth = Math.min(42, minBarSpacing * .72, (right - left) / window.length * .72) / visible.length;
  const baseline = toY(0);

  function pick(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const relative = event.clientX - rect.left;
    if (relative < left || relative > right) { setSelected(null); return; }
    setSelected(nearestPoint(window, x.min + (relative - left) / (right - left) * (x.max - x.min)));
  }

  function step(event) {
    const position = selected ?? window.length - 1;
    const offsets = {ArrowLeft: position - 1, ArrowRight: position + 1, Home: 0, End: window.length - 1};
    if (!Object.hasOwn(offsets,event.key)) return;
    event.preventDefault();
    setSelected(Math.max(0, Math.min(window.length - 1, offsets[event.key])));
  }

  function mark(seriesIndex) {
    const style = {color: 'var(--x-chart-' + seriesIndex + ')'};
    const barOffset = (visible.indexOf(seriesIndex) - visible.length / 2) * charWidth;
    let broken = true;
    const line = [];
    const marks = window.flatMap(({x,ys}, index) => {
      const value = ys[seriesIndex];
      if (value === null) { broken = true; return []; }
      const px = toX(x), py = toY(value);
      if (mode === 'line') {
        line.push((broken ? 'M' : 'L') + px.toFixed(2) + ' ' + py.toFixed(2));
        broken = false;
      }
      if (mode === 'bar') return [h('rect',{key:index,x:px + barOffset,y:Math.min(baseline,py),
        width:charWidth,height:Math.abs(baseline - py),fill:'currentColor',rx:1})];
      const isolated = (window[index - 1]?.ys[seriesIndex] ?? null) === null &&
        (window[index + 1]?.ys[seriesIndex] ?? null) === null;
      return mode === 'scatter' || selected === index || isolated ?
        [h('circle',{key:index,cx:px,cy:py,r:selected === index ? 4 : 2.4,fill:'currentColor'})] : [];
    });
    return h('g',{key:seriesIndex,style}, mode === 'line' &&
      h('path',{d:line.join(''),stroke:'currentColor',fill:'none',strokeWidth:seriesIndex === 0 ? 2 : 1.65,
        strokeDasharray:['', '6 4', '2 3', '9 3 2 3', '1 5', '12 5'][seriesIndex]}), marks);
  }

  return h('section',{className:'xny-chart','aria-labelledby':id},
    h('header',{className:'xny-chart-head'},h('div',null,
      h('h2',{id},title),h('p',null,xName + ' · ' + window.length + ' observations')),
      points.length > 12 && h('div',{className:'xny-chart-range','aria-label':'Chart range'},[
        ['All',null],['Last 12',12]
      ].map(([label,count]) => h('button',{key:label,type:'button','aria-pressed':limit === count,
        onClick:() => { setSelected(null); setLimit(count); }},label)))),
    h('div',{className:'xny-chart-legend','aria-label':'Chart series'},
      names.map((name, index) => h('button',{type:'button',key:name,'aria-pressed':visible.includes(index),
        disabled:visible.length === 1 && visible[0] === index,
        onClick:() => setHidden(hidden.includes(index) ? hidden.filter(item => item !== index) : [...hidden,index])},
      h('i',{'aria-hidden':true,style:{background:'var(--x-chart-' + index + ')'}}),name))),
    h('div',{ref:box,className:'xny-chart-canvas'},
      h('svg',{viewBox:'0 0 ' + width + ' ' + height,role:'img',tabIndex:0,
        'aria-label':title + ' interactive ' + mode + ' chart. Use the arrow keys to inspect observations.',
        onPointerMove:pick,onPointerLeave:() => setSelected(null),onKeyDown:step},
      h('defs',null,h('clipPath',{id:id+'-plot'},h('rect',{x:left - 1,y:top - 4,width:right-left+2,height:bottom-top+8}))),
      y.ticks.map(value => h('g',{key:value},h('line',{x1:left,x2:right,y1:toY(value),y2:toY(value),className:'xny-chart-grid'}),
        h('text',{x:left-9,y:toY(value)+4,textAnchor:'end'},show(value)))),
      x.ticks.map(value => {
        const px = toX(value);
        return h('text',{key:value,x:px,y:bottom+21,
          textAnchor:px < 43 ? 'start' : px > width - 43 ? 'end' : 'middle'},show(value));
      }),
      h('g',{clipPath:'url(#' + id + '-plot)'},
        selected !== null && h('line',{x1:toX(sample.x),x2:toX(sample.x),y1:top,y2:bottom,className:'xny-chart-guide'}),
        visible.map(mark)))),
    h('output',{className:'xny-chart-reading',role:'status'},
      h('strong',null,xName + ' ' + show(sample.x)),
      visible.map(index => h('span',{key:index},names[index] + ' ' + show(sample.ys[index])))));
}
