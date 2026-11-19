// Nutrition drives development; elapsed time alone never grows an organ.
const smooth = (n, start, end) => {
  const t = Math.max(0, Math.min(1, (n - start) / (end - start)));
  return t * t * (3 - 2 * t);
};
export function juvenileDevelopment(nutrition) {
  const n = Number.isFinite(nutrition) ? Math.max(0, nutrition) : 0;
  const body = smooth(n, 0, 36);
  return {
    head: smooth(n, 3, 10),
    tail: smooth(n, 10, 18),
    fin: smooth(n, 18, 36),
    y: (0.285 - 0.035 * body) / 0.25,
    z: (0.285 + 0.095 * body) / 0.38,
  };
}
