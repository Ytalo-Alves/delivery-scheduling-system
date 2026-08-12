/// <reference types="vite/client" />

interface Window {
  deliveryDesktop?: {
    platform: string;
    apiUrl: string;
    openOperationTvWindow?: () => Promise<void>;
    closeOperationTvWindow?: () => Promise<void>;
  };
}
