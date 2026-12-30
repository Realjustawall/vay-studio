import React, {useEffect, useRef, useState} from 'react';
import {matrixProduct} from './matrix-compute.mjs';
import {matrixSize, maxMatrixBytes, maxMatrixSize, readMatrix, sampleMatrices} from './matrix.mjs';

const h = React.createElement;
const engines = ['auto', 'cpu', 'gpu'];

export default function MatrixView({dimension, preferredEngine, title, persian}) {
  const local = (fa, en) => persian ? fa : en;
  const [dimensionText, setDimension] = useState(String(dimension));
  const [engine, setEngine] = useState(engines[preferredEngine]);
  const [leftFile, setLeft] = useState(null);
  const [rightFile, setRight] = useState(null);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState(null);
  const [fault, setFault] = useState('');
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function run(event) {
    event.preventDefault();
    if (pending.current) return;
    const controller = new AbortController();
    const {signal} = controller;
    pending.current = controller;
    setRunning(true);
    setReport(null);
    setFault('');
    try {
      let inputs;
      const start = performance.now();
      if (leftFile || rightFile) {
        if (!leftFile || !rightFile || leftFile.size > maxMatrixBytes || rightFile.size > maxMatrixBytes) {
          throw new Error(local('دو فایل CSV تا ۱۶ مگابایت انتخاب کنید.', 'Choose two CSV files up to 16 MiB each.'));
        }
        const [left, right] = (await Promise.all([leftFile.text(), rightFile.text()])).map(readMatrix);
        if (left.size !== right.size) {
          throw new Error(local('ابعاد دو ماتریس باید یکسان باشند.', 'Both matrices must have the same dimension.'));
        }
        inputs = {size: left.size, left: left.values, right: right.values};
      } else {
        const size = Number(dimensionText);
        if (!matrixSize(size)) throw new Error(local('بُعد باید بین ۱ و ۱۰۲۴ باشد.', 'Choose a dimension from 1 to 1024.'));
        inputs = sampleMatrices(size);
      }
      signal.throwIfAborted();
      const output = await matrixProduct(inputs, engine, {signal});
      signal.throwIfAborted();
      setReport({...output, size: inputs.size, ms: performance.now() - start});
    } catch (error) {
      if (!signal.aborted) setFault(error.message);
    } finally {
      if (!signal.aborted) setRunning(false);
      if (pending.current === controller) pending.current = null;
    }
  }

  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setRunning(false);
  }

  function download() {
    const {result, size} = report;
    const rows = Array.from({length: size}, (_, row) => result.subarray(row * size, (row + 1) * size).join(','));
    const address = URL.createObjectURL(new Blob([rows.join('\n') + '\n'], {type: 'text/csv'}));
    const link = document.createElement('a');
    link.href = address;
    link.download = 'xny-matrix.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 1000);
  }

  const previewSize = Math.min(report?.size ?? 0, 4);
  return h('section', {className: 'xny-matrix', 'aria-label': title},
    h('h2', null, title),
    h('p', null, local('دو CSV مربعی بدون سرستون انتخاب کنید، یا با ماتریس نمونه شروع کنید.',
      'Choose two square CSV files without headers, or run the sample matrices.')),
    h('form', {onSubmit: run},
      h('label', null, local('بُعد نمونه', 'Sample dimension'), h('input', {
        type: 'number', min: 1, max: maxMatrixSize, step: 1, disabled: running || Boolean(leftFile || rightFile),
        value: dimensionText, onChange: event => setDimension(event.target.value)
      })),
      h('label', null, local('موتور محاسبه', 'Compute engine'), h('select', {
        'aria-label': local('موتور محاسبه', 'Compute engine'),
        value: engine, disabled: running, onChange: event => setEngine(event.target.value)
      }, h('option', {value: 'auto'}, local('خودکار', 'Auto')), h('option', {value: 'cpu'}, 'CPU'),
      h('option', {value: 'gpu'}, 'GPU · WebGPU'))),
      h('label', null, local('ماتریس اول', 'Left matrix'), h('input', {
        type: 'file', accept: '.csv,text/csv', disabled: running, onChange: event => setLeft(event.target.files[0] ?? null)
      })),
      h('label', null, local('ماتریس دوم', 'Right matrix'), h('input', {
        type: 'file', accept: '.csv,text/csv', disabled: running, onChange: event => setRight(event.target.files[0] ?? null)
      })),
      h('div', {className: 'xny-matrix-actions'}, h('button', {type: 'submit', disabled: running}, local('ضرب ماتریس‌ها', 'Multiply matrices')),
        running ? h('button', {type: 'button', onClick: cancel}, local('لغو', 'Cancel')) : null)),
    running ? h('p', {role: 'status'}, local('در حال محاسبه…', 'Computing…')) : null,
    fault ? h('p', {role: 'alert'}, fault) : null,
    report ? h(React.Fragment, null,
      h('p', {role: 'status'},
        h('bdi', null, report.engine + (report.fallback ? ' · software adapter' : '')),
        ' · ', h('bdi', null, report.size + ' × ' + report.size), ' · ',
        h('bdi', null, report.ms.toFixed(1)), ' ', local('میلی‌ثانیه', 'ms')),
      report.reason ? h('p', null, local('WebGPU در دسترس نبود. محاسبه با CPU انجام شد.',
        'WebGPU was unavailable. The calculation ran on CPU.')) : null,
      h('div', {className: 'xny-matrix-preview'},
        h('table', {dir: 'ltr'}, h('caption', null, local('نمونهٔ نتیجه', 'Result preview')),
          h('tbody', null, Array.from({length: previewSize}, (_, row) => h('tr', {key: row},
            Array.from({length: previewSize}, (_, column) => h('td', {key: column},
              Number(report.result[row * report.size + column].toPrecision(6))))))))),
      h('button', {type: 'button', onClick: download}, local('دریافت نتیجهٔ کامل CSV', 'Download full CSV result'))) : null);
}
