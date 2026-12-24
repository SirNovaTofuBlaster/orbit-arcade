// Math.hypot is careful and slow. This is called thousands of times a frame.
export const hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);
