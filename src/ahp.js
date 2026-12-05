const RANDOM_INDEX = Object.freeze({ 1: 0, 2: 0, 3: 0.58, 4: 0.90, 5: 1.12, 6: 1.24, 7: 1.32, 8: 1.41 });
const SAATY_VALUES = Object.freeze([1 / 9, 1 / 8, 1 / 7, 1 / 6, 1 / 5, 1 / 4, 1 / 3, 1 / 2, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function validateMatrix(matrix) {
  if (!Array.isArray(matrix) || matrix.length < 1) throw new TypeError('Macierz musi być niepustą tablicą.');
  const n = matrix.length;
  if (matrix.some((row) => !Array.isArray(row) || row.length !== n)) throw new TypeError('Macierz porównań musi być kwadratowa.');
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const value = Number(matrix[i][j]);
      if (!Number.isFinite(value) || value <= 0) throw new TypeError('Wartości macierzy muszą być dodatnimi liczbami.');
      if (i === j && Math.abs(value - 1) > 1e-9) throw new TypeError('Elementy na przekątnej macierzy muszą wynosić 1.');
      if (Math.abs(value * Number(matrix[j][i]) - 1) > 1e-7) throw new TypeError('Macierz musi być odwrotnie symetryczna.');
    }
  }
  return n;
}

function eigenWeights(matrix) {
  const n = validateMatrix(matrix);
  let vector = Array(n).fill(1 / n);
  for (let iteration = 0; iteration < 1000; iteration += 1) {
    const product = matrix.map((row) => row.reduce((sum, value, j) => sum + value * vector[j], 0));
    const total = product.reduce((sum, value) => sum + value, 0);
    const next = product.map((value) => value / total);
    const delta = Math.max(...next.map((value, i) => Math.abs(value - vector[i])));
    vector = next;
    if (delta < 1e-12) break;
  }

  const product = matrix.map((row) => row.reduce((sum, value, j) => sum + value * vector[j], 0));
  const lambdaMax = mean(product.map((value, i) => value / vector[i]));
  const ci = n < 3 ? 0 : (lambdaMax - n) / (n - 1);
  const ri = RANDOM_INDEX[n] ?? null;
  const cr = ri === null || ri === 0 ? 0 : ci / ri;
  return { weights: vector, lambdaMax, ci, ri, cr };
}

function matrixFromUpper(size, comparisons) {
  if (!Number.isInteger(size) || size < 1) throw new TypeError('Rozmiar macierzy musi być dodatnią liczbą całkowitą.');
  const required = size * (size - 1) / 2;
  if (!Array.isArray(comparisons) || comparisons.length !== required) {
    throw new TypeError(`Macierz ${size}×${size} wymaga ${required} porównań parami.`);
  }
  const matrix = Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => (i === j ? 1 : 0)));
  const seen = new Set();
  for (const comparison of comparisons) {
    const i = Number(comparison.i);
    const j = Number(comparison.j);
    const value = Number(comparison.value);
    if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j >= size || i >= j) {
      throw new TypeError('Każde porównanie musi wskazywać unikalną parę i < j.');
    }
    if (!SAATY_VALUES.includes(value)) throw new TypeError('Porównania muszą używać skali Saaty’ego i jej odwrotności.');
    const pair = `${i}:${j}`;
    if (seen.has(pair)) throw new TypeError('Macierz zawiera powtórzone porównanie.');
    seen.add(pair);
    matrix[i][j] = value;
    matrix[j][i] = 1 / value;
  }
  return matrix;
}

function makePairwise(scores) {
  if (!Array.isArray(scores) || scores.length < 2 || scores.some((score) => !Number.isFinite(score) || score <= 0)) {
    throw new TypeError('Do utworzenia macierzy potrzebne są co najmniej dwa dodatnie wyniki.');
  }
  return scores.map((left) => scores.map((right) => {
    if (left === right) return 1;
    const strength = Math.min(9, 1 + Math.round(4 * Math.abs(left - right)));
    return left > right ? strength : 1 / strength;
  }));
}

function aggregate(criteriaWeights, localWeights) {
  if (criteriaWeights.length !== localWeights.length) throw new TypeError('Liczba kryteriów i rankingów lokalnych musi być taka sama.');
  const variantCount = localWeights[0]?.length || 0;
  if (localWeights.some((weights) => weights.length !== variantCount)) throw new TypeError('Każde kryterium musi oceniać tę samą liczbę wariantów.');
  return Array.from({ length: variantCount }, (_, variantIndex) => localWeights.reduce(
    (sum, weights, criterionIndex) => sum + weights[variantIndex] * criteriaWeights[criterionIndex], 0
  ));
}

module.exports = { RANDOM_INDEX, SAATY_VALUES, aggregate, eigenWeights, makePairwise, matrixFromUpper, validateMatrix };
