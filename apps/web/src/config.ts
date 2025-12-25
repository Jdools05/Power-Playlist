const getBaseUrl = () => {
  const configApiUrl = import.meta.env.VITE_API_BASE_URL;
  if (configApiUrl) {
    return configApiUrl;
  }
  return `${window.location.protocol}//${window.location.hostname}:3000`;
};

export const API_BASE_URL = getBaseUrl();
