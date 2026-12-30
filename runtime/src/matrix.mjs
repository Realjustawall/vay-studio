export const maxMatrixSize = 1024;
export const maxMatrixBytes = 16 * 1024 * 1024;

export function matrixSize(size) {
  return Number.isInteger(size) && size >= 1 && size <= maxMatrixSize;
}

export function readMatrix(source) {
  const rows = source.trim().split(/\r?\n/);
  const size = rows.length;
  if (!matrixSize(size)) throw new Error('Matrix must have 1–1024 rows.');
  const values = new Float32Array(size * size);
  const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  for (const [row, line] of rows.entries()) {
    const cells = line.split(',');
    if (cells.length !== size) throw new Error('Matrix CSV must be square and have no header.');
    for (const [column, cell] of cells.entries()) {
      const field = cell.trim();
      const value = Number(field);
      if (!numeric.test(field) || !Number.isFinite(value) || Math.abs(value) > 1e6) {
        throw new Error('Matrix cells must be finite numbers from −1000000 to 1000000.');
      }
      values[row * size + column] = value;
    }
  }
  return {size, values};
}

export function sampleMatrices(size) {
  if (!matrixSize(size)) throw new Error('Invalid matrix dimension.');
  const left = new Float32Array(size * size);
  const right = new Float32Array(size * size);
  for (let i = 0; i < left.length; i++) {
    left[i] = (i * 13 + Math.floor(i / size) * 3) % 17 - 8;
    right[i] = (i * 7 + Math.floor(i / size) * 5 + 2) % 19 - 9;
  }
  return {size, left, right};
}

// Self-contained so the bundled runtime can install it as an offline worker.
export function multiplyCpu(left, right, size) {
  const transposed = new Float32Array(right.length);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      transposed[column * size + row] = right[row * size + column];
    }
  }
  const output = new Float32Array(left.length);
  for (let row = 0; row < size; row++) {
    const a = row * size;
    for (let column = 0; column < size; column++) {
      const b = column * size;
      let total = 0;
      for (let k = 0; k < size; k++) total += left[a + k] * transposed[b + k];
      output[a + column] = total;
    }
  }
  return output;
}
