// Colour filters for colour vision deficiencies, as the operating systems offer them:
// a correction ("daltonisation"), not a simulation. Colours a person with the deficiency
// cannot tell apart are shifted into channels they can see.
//
// Both steps are linear, so each filter is a single 3x3 matrix in linear RGB, applied by
// an SVG <feColorMatrix> over the whole page:
//   simulated = S * c                     (Machado, Oliveira, Fernandes 2009, severity 1)
//   corrected = c + E * (c - simulated)   (Fidaner et al.: shift the lost information)
//   => M = I + E * (I - S)
// Every row of S sums to 1, so greys stay grey.

export type Matrix3 = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
];

export type Deficiency = "protanopia" | "deuteranopia" | "tritanopia";

/** How each deficiency sees linear RGB (Machado et al. 2009, severity 1.0). */
export const SIMULATION: Record<Deficiency, Matrix3> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

/**
 * Where the lost difference goes. Red-green: the red error into green and blue, which
 * both remain visible. Blue-yellow: the blue error into red and green.
 */
export const SHIFT: Record<Deficiency, Matrix3> = {
  protanopia: [
    [0, 0, 0],
    [0.7, 1, 0],
    [0.7, 0, 1],
  ],
  deuteranopia: [
    [0, 0, 0],
    [0.7, 1, 0],
    [0.7, 0, 1],
  ],
  tritanopia: [
    [1, 0, 0.7],
    [0, 1, 0.7],
    [0, 0, 0],
  ],
};

function multiply(a: Matrix3, b: Matrix3): number[][] {
  return a.map((row) =>
    [0, 1, 2].map((j) => row.reduce((sum, v, k) => sum + v * b[k]![j]!, 0)),
  );
}

/** M = I + E * (I - S). */
export function correctionMatrix(deficiency: Deficiency): Matrix3 {
  const s = SIMULATION[deficiency];
  const lost = s.map((row, i) =>
    row.map((v, j) => (i === j ? 1 : 0) - v),
  ) as unknown as Matrix3;
  const shifted = multiply(SHIFT[deficiency], lost);
  return shifted.map((row, i) =>
    row.map((v, j) => (i === j ? 1 : 0) + v),
  ) as unknown as Matrix3;
}

/** The `values` of an <feColorMatrix type="matrix">: 4x5, alpha untouched. */
export function feColorMatrixValues(m: Matrix3): string {
  const n = (v: number) => String(Math.round(v * 1e5) / 1e5);
  return [
    ...m.map((row) => [...row.map(n), "0", "0"].join(" ")),
    "0 0 0 1 0",
  ].join("  ");
}
