import {matrixSize, multiplyCpu} from './matrix.mjs';

const tile = 16;
const kernel = `
struct Parameters { size: u32 }
@group(0) @binding(0) var<storage, read> left: array<f32>;
@group(0) @binding(1) var<storage, read> right: array<f32>;
@group(0) @binding(2) var<storage, read_write> product: array<f32>;
@group(0) @binding(3) var<uniform> parameters: Parameters;
var<workgroup> a: array<array<f32, ${tile}>, ${tile}>;
var<workgroup> b: array<array<f32, ${tile}>, ${tile}>;

@compute @workgroup_size(${tile}, ${tile})
fn multiply(@builtin(global_invocation_id) id: vec3<u32>,
            @builtin(local_invocation_id) local: vec3<u32>) {
  let n = parameters.size;
  var sum = 0.0;
  for (var start = 0u; start < n; start += ${tile}u) {
    var av = 0.0;
    var bv = 0.0;
    if (id.y < n && start + local.x < n) {
      av = left[id.y * n + start + local.x];
    }
    if (id.x < n && start + local.y < n) {
      bv = right[(start + local.y) * n + id.x];
    }
    a[local.y][local.x] = av;
    b[local.y][local.x] = bv;
    workgroupBarrier();
    for (var k = 0u; k < ${tile}u; k++) {
      sum += a[local.y][k] * b[k][local.x];
    }
    workgroupBarrier();
  }
  if (id.x < n && id.y < n) {
    product[id.y * n + id.x] = sum;
  }
}
`;

async function gpuProduct({left, right, size}, signal) {
  const adapter = await globalThis.navigator?.gpu?.requestAdapter();
  signal?.throwIfAborted();
  if (!adapter) throw new Error('WebGPU adapter unavailable.');
  const device = await adapter.requestDevice();
  const destroy = () => device.destroy();
  signal?.addEventListener('abort', destroy, {once: true});
  try {
    signal?.throwIfAborted();
    const pipeline = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: {module: device.createShaderModule({code: kernel}), entryPoint: 'multiply'}
    });
    const usage = globalThis.GPUBufferUsage;
    const storage = byteLength => device.createBuffer({size: byteLength, usage: usage.STORAGE | usage.COPY_DST});
    const leftBuffer = storage(left.byteLength);
    const rightBuffer = storage(right.byteLength);
    const product = device.createBuffer({size: left.byteLength, usage: usage.STORAGE | usage.COPY_SRC});
    const parameters = device.createBuffer({size: 16, usage: usage.UNIFORM | usage.COPY_DST});
    const readback = device.createBuffer({size: left.byteLength, usage: usage.MAP_READ | usage.COPY_DST});
    device.queue.writeBuffer(leftBuffer, 0, left);
    device.queue.writeBuffer(rightBuffer, 0, right);
    device.queue.writeBuffer(parameters, 0, new Uint32Array([size, 0, 0, 0]));
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [leftBuffer, rightBuffer, product, parameters].map((buffer, binding) => ({binding, resource: {buffer}}))
    });
    const commands = device.createCommandEncoder();
    const pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(Math.ceil(size / tile), Math.ceil(size / tile));
    pass.end();
    commands.copyBufferToBuffer(product, 0, readback, 0, left.byteLength);
    device.queue.submit([commands.finish()]);
    await readback.mapAsync(globalThis.GPUMapMode.READ);
    signal?.throwIfAborted();
    const result = new Float32Array(readback.getMappedRange().slice(0));
    readback.unmap();
    return {result, engine: 'WebGPU', fallback: adapter.info?.isFallbackAdapter ?? null};
  } finally {
    signal?.removeEventListener('abort', destroy);
    destroy();
  }
}

function cpuProduct(inputs, signal) {
  signal?.throwIfAborted();
  const source = 'const multiply = (' + multiplyCpu.toString() + ');' +
    'self.onmessage = ({data}) => {const result = multiply(data.left, data.right, data.size);' +
    'self.postMessage(result, [result.buffer]);};';
  const address = URL.createObjectURL(new Blob([source], {type: 'text/javascript'}));
  let worker;
  try {
    worker = new Worker(address, {name: 'xny-matrix-cpu'});
  } finally {
    URL.revokeObjectURL(address);
  }
  return new Promise((resolve, reject) => {
    const abort = () => finish(() => reject(signal.reason));
    function finish(callback) {
      worker.terminate();
      signal?.removeEventListener('abort', abort);
      callback();
    }
    signal?.addEventListener('abort', abort, {once: true});
    worker.onmessage = ({data}) => finish(() => resolve({result: data, engine: 'CPU', fallback: null}));
    worker.onerror = event => finish(() => reject(new Error(event.message || 'CPU worker failed.')));
    try {
      worker.postMessage(inputs);
    } catch (error) {
      finish(() => reject(error));
    }
  });
}

export async function matrixProduct(inputs, engine, {signal} = {}) {
  const {size, left, right} = inputs;
  if (!matrixSize(size) || !['auto', 'cpu', 'gpu'].includes(engine) ||
      ![left, right].every(matrix => matrix instanceof Float32Array && matrix.length === size * size &&
        matrix.every(cell => Number.isFinite(cell) && Math.abs(cell) <= 1e6))) {
    throw new Error('Invalid square matrices or compute engine.');
  }
  signal?.throwIfAborted();
  if (engine === 'gpu') return gpuProduct(inputs, signal);
  if (engine === 'auto' && size >= 128 && globalThis.navigator?.gpu) {
    try {
      return await gpuProduct(inputs, signal);
    } catch {
      signal?.throwIfAborted();
      return {...await cpuProduct(inputs, signal), reason: 'webgpu-unavailable'};
    }
  }
  const result = await cpuProduct(inputs, signal);
  return engine === 'auto' && size >= 128 ? {...result, reason: 'webgpu-unavailable'} : result;
}
