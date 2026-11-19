// Stable identity, independent of position, pool assignment and array ordering.
function unit(id, salt) {
  let n = (id ^ salt) >>> 0;
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function individualMotion(id) {
  return { phase: unit(id, 0x51f2a9) * Math.PI * 2, rate: 0.78 + unit(id, 0x9e3779b9) * 0.44 };
}
