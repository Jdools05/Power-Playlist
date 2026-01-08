const getBaseUrl = () => {
  const configApiUrl = import.meta.env.VITE_API_BASE_URL;
  if (configApiUrl) {
    return configApiUrl;
  }
  
  const protocol = window.location.protocol;
  const hostname = window.location.hostname;
  const port = window.location.port;
  
  if (port) {
    return `${protocol}//${hostname}:${port}`;
  }
  
  return `${protocol}//${hostname}`;
};

export const API_BASE_URL = getBaseUrl();
