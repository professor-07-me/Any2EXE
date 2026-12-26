declare module 'decode-ico' { export default function decodeIco(input: Buffer): { width: number; height: number; type: 'bmp' | 'png'; data: Uint8Array }[]; }
