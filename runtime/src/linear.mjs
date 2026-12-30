// Q/R least squares using Householder reflections, without forming normal equations.
const coefficient = value => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 1e100;

export function leastSquares(matrix, values) {
  const rows = matrix.length, cols = matrix[0]?.length ?? 0;
  if (!cols || cols > 256 || rows > 4096 || rows < cols || values.length !== rows ||
      !matrix.every(row => row.length === cols && Array.from(row).every(coefficient)) ||
      !Array.from(values).every(coefficient)) throw new Error('Expected finite, rectangular linear-system data within limits.');
  const a = matrix.map(row => Float64Array.from(row));
  const b = Float64Array.from(values);
  const scales = new Float64Array(cols);
  for (let c=0;c<cols;c++) {
    for (let r=0;r<rows;r++) scales[c] = Math.max(scales[c],Math.abs(a[r][c]));
    if (!scales[c]) throw new Error('Matrix is rank deficient.');
    for (let r=0;r<rows;r++) a[r][c] /= scales[c];
  }
  const tolerance = Number.EPSILON*Math.max(rows,cols)*8;
  const vector = new Float64Array(rows);
  for (let c=0;c<cols;c++) {
    let length = 0;
    for (let r=c;r<rows;r++) length = Math.hypot(length,a[r][c]);
    if (length <= tolerance) throw new Error('Matrix is rank deficient.');
    for (let r=c;r<rows;r++) vector[r] = a[r][c];
    vector[c] += Math.sign(vector[c] || 1)*length;
    let norm = 0;
    for (let r=c;r<rows;r++) norm = Math.hypot(norm,vector[r]);
    for (let r=c;r<rows;r++) vector[r] /= norm;
    for (let j=c;j<cols;j++) {
      let dot = 0;
      for (let r=c;r<rows;r++) dot += vector[r]*a[r][j];
      for (let r=c;r<rows;r++) a[r][j] -= 2*dot*vector[r];
    }
    let dot = 0;
    for (let r=c;r<rows;r++) dot += vector[r]*b[r];
    for (let r=c;r<rows;r++) b[r] -= 2*dot*vector[r];
  }
  const result = Array(cols).fill(0);
  for (let c=cols-1;c>=0;c--) {
    let value = b[c];
    for (let j=c+1;j<cols;j++) value -= a[c][j]*result[j];
    result[c] = value/a[c][c];
  }
  const solution = result.map((value,index) => value/scales[index]);
  if (!solution.every(Number.isFinite)) throw new Error('Linear result exceeds floating-point range.');
  return solution;
}

export function solveLinear(matrix, values) {
  if (matrix.length !== matrix[0]?.length) throw new Error('The system matrix must be square.');
  return leastSquares(matrix,values);
}
