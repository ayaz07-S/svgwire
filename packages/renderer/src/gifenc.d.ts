declare module 'gifenc/dist/gifenc.esm.js' {
  export function GIFEncoder(): {
    writeFrame: (
      indices: Uint8Array,
      width: number,
      height: number,
      options: Record<string, unknown>,
    ) => void;
    finish: () => void;
    bytes: () => Uint8Array;
  };
  export function quantize(data: Uint8ClampedArray, n: number): number[][];
  export function applyPalette(data: Uint8ClampedArray, palette: number[][]): Uint8Array;
}
