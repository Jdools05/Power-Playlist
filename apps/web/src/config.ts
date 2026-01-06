const getBaseUrl = () => {
  const configApiUrl = import.meta.env.VITE_API_BASE_URL;
  console.log('config.ts: VITE_API_BASE_URL from import.meta.env:', configApiUrl);
  console.log('config.ts: window.location.protocol:', window.location.protocol);
  console.log('config.ts: window.location.hostname:', window.location.hostname);

  if (configApiUrl) {
    const url = new URL(configApiUrl);
    const finalUrl = `${url.protocol}//${url.hostname}`;
    console.log('config.ts: Using VITE_API_BASE_URL, stripped to:', finalUrl);
    return finalUrl;
  }
  const finalUrl = `${window.location.protocol}//${window.location.hostname}`;
  console.log('config.ts: Using window.location, final URL:', finalUrl);
  return finalUrl;
};

export const API_BASE_URL = getBaseUrl();
