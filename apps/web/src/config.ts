// Extend Window interface to include our runtime config
declare global {
  interface Window {
    __ENV__?: {
      VITE_API_BASE_URL?: string;
      VITE_FRONTEND_BASE_URL?: string;
      VITE_IS_PRODUCTION?: string;
    };
  }
}

const getBaseUrl = () => {
  // First try runtime config (injected by Docker/K8s)
  const runtimeApiUrl = window.__ENV__?.VITE_API_BASE_URL;
  if (runtimeApiUrl) {
    return runtimeApiUrl;
  }
  
  // Then try build-time config (for local development)
  const buildApiUrl = import.meta.env.VITE_API_BASE_URL;
  if (buildApiUrl) {
    return buildApiUrl;
  }
  
  // Fallback to current host
  const protocol = window.location.protocol;
  const hostname = window.location.hostname;
  const port = window.location.port;
  
  if (port) {
    return `${protocol}//${hostname}:${port}`;
  }
  
  return `${protocol}//${hostname}`;
};

export const API_BASE_URL = getBaseUrl();
export const IS_PRODUCTION = window.__ENV__?.VITE_IS_PRODUCTION === 'true' || import.meta.env.VITE_IS_PRODUCTION === 'true';
