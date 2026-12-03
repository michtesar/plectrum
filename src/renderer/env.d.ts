/// <reference types="vite/client" />
import type { PlectrumBridgeApi } from '../preload/index';

declare global {
  interface Window {
    plectrum: PlectrumBridgeApi;
  }
}

export {};
