
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://192.168.1.73:8000',
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
});

export async function ensureCsrfCookie() {
  await api.get('/sanctum/csrf-cookie');
}

// Attach User token only when no explicit Authorization header exists.
api.interceptors.request.use((config) => {
  const hasAuthorization =
    config.headers?.Authorization ||
    config.headers?.authorization;

  if (!hasAuthorization) {
    const token = localStorage.getItem('jodo_auth_token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const requestUrl = error.config?.url || '';
      const isAdminRequest = requestUrl.includes('/api/admin/');

      if (isAdminRequest) {
        localStorage.removeItem('jodo_admin_token');
      } else {
        localStorage.removeItem('jodo_auth_token');
        window.dispatchEvent(new CustomEvent('jodo:unauthorized'));
      }
    }

    return Promise.reject(error);
  }
);

export default api;
