// Real sizes, and how to say them in words. No graphics in here, so it can be tested on its own.
export const BOHR = 5.29177e-11; // metres, the usual distance of the electron in hydrogen
export const PROTON = 8.4075e-16; // radius in metres (CODATA 2022)
export const QUARK_LIMIT = 4.3e-19; // a quark's radius is smaller than this (ZEUS at HERA, 2016, 95% confidence)

const UNITS = [[1e-9, 'nanometre'], [1e-12, 'picometre'], [1e-15, 'femtometre'], [1e-18, 'attometre']];
const plain = (v) => (v >= 1 ? Math.round(v).toLocaleString('en-US') : String(+v.toPrecision(1)));

// 1, 2 or 5 times a power of ten, not longer than the given length.
export function niceLength(metres) {
  const power = 10 ** Math.floor(Math.log10(metres) + 1e-9);
  return +(power * ([5, 2, 1].find((k) => k * power <= metres * (1 + 1e-9)) ?? 1)).toPrecision(1);
}
export function widthText(metres) {
  const [size, name] = UNITS.find(([s]) => metres >= s * 0.999) ?? UNITS.at(-1);
  const n = +(metres / size).toPrecision(2);
  return `${plain(n)} ${name}${n === 1 ? '' : 's'}`;
}
// All the zeros, in groups of three, to show how small it is.
export function metresText(metres) {
  const places = Math.max(0, -Math.floor(Math.log10(metres) + 1e-9));
  const [whole, digits = ''] = metres.toFixed(Math.min(30, places)).split('.');
  return `= ${whole}.${digits.replace(/(\d{3})(?=\d)/g, '$1 ')} metres`;
}
export function timesText(times) {
  if (times < 1.5) return 'Start';
  if (times < 10) return `${times.toFixed(1)} times closer`;
  const power = 10 ** (Math.floor(Math.log10(times)) - 1), n = Math.round(times / power) * power;
  if (n < 1e6) return `${n.toLocaleString('en-US')} times closer`;
  const [size, name] = n >= 1e9 ? [1e9, 'billion'] : [1e6, 'million'];
  return `${+(n / size).toPrecision(2)} ${name} times closer`;
}
