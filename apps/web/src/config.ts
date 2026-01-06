const getBaseUrl = () => {
  const configApiUrl = import.meta.env.VITE_API_BASE_URL;
  if (configApiUrl) {
    const url = new URL(configApiUrl);
    return `${url.protocol}//${url.hostname}`;
  }
  return `${window.location.protocol}//${window.location.hostname}`;
};

export const API_BASE_URL = getBaseUrl();
