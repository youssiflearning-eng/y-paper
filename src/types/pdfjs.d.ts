declare module "pdfjs-dist/build/pdf.mjs" {
  export const GlobalWorkerOptions: { workerSrc: string; workerPort?: Worker | null };
  export function getDocument(params: {
    data?: Uint8Array;
    url?: string;
    isEvalSupported?: boolean;
    cMapUrl?: string;
    cMapPacked?: boolean;
    standardFontDataUrl?: string;
    wasmUrl?: string;
    iccUrl?: string;
  }): { promise: Promise<unknown> };
  export const version: string;
}
