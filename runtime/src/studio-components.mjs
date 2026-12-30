import React, {useId, useRef, useState} from 'react';

const h = React.createElement;

export function StudioPanel({icon, tone, title, description, children}) {
  const titleId = useId();
  return h('section', {className: 'xny-panel', 'data-tone': tone, 'aria-labelledby': titleId},
    h('header', {className: 'xny-panel-head'}, icon && h('span', {className: 'xny-panel-icon'}, icon),
      h('div', null, h('h2', {id: titleId}, title), description && h('p', null, description))),
    children && h('div', {className: 'xny-panel-content'}, children));
}

export function StudioTabs({label, panels, rtl = false}) {
  const baseId = useId();
  const [active, setActive] = useState(0);
  const links = useRef([]);
  function keys(event, index) {
    const {key} = event;
    const steps = {'ArrowRight': rtl ? -1 : 1, 'ArrowLeft': rtl ? 1 : -1};
    const target = key === 'Home' ? 0 : key === 'End' ? panels.length - 1 :
      (index + (steps[key] ?? 0) + panels.length) % panels.length;
    if (key !== 'Home' && key !== 'End' && !Object.hasOwn(steps, key)) return;
    event.preventDefault();
    setActive(target);
    links.current[target]?.focus();
  }
  const id = (index, type) => baseId + '-' + index + '-' + type;
  return h('div', {className: 'xny-tabs'},
    h('div', {className: 'xny-tab-list', role: 'tablist', 'aria-label': label},
      panels.map((panel, index) => h('button', {key: index, type: 'button', role: 'tab',
        ref: element => { links.current[index] = element; }, tabIndex: active === index ? 0 : -1,
        id: id(index, 'tab'), 'aria-controls': id(index, 'panel'), 'aria-selected': active === index,
        onClick: () => setActive(index), onKeyDown: event => keys(event, index)}, panel.label))),
    panels.map((panel, index) => h('section', {key: index, className: 'xny-tab-panel', role: 'tabpanel',
      id: id(index, 'panel'), 'aria-labelledby': id(index, 'tab'), tabIndex: active === index ? 0 : -1,
      hidden: active !== index}, panel.children)));
}
