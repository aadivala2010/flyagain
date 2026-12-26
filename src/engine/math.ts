export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Linear 0..1 ramp between a and b. */
export const lin = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
/** Smooth 0..1 ramp between a and b, with zero speed at both ends. */
export const ramp = (a: number, b: number, x: number) => {
  const t = lin(a, b, x);
  return t * t * (3 - 2 * t);
};
/** Softer ramp: zero speed and zero acceleration at both ends. */
export const ease = (a: number, b: number, x: number) => {
  const t = lin(a, b, x);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** Rises over [a,b], falls over [c,d]. */
export const pulse = (a: number, b: number, c: number, d: number, x: number) =>
  ramp(a, b, x) * (1 - ramp(c, d, x));
/** Deterministic pseudo-random number, so every scrub looks identical. */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
