import axios from 'axios';

const desktopApiUrl = typeof window !== 'undefined' ? window.deliveryDesktop?.apiUrl : undefined;
const apiBaseUrl = import.meta.env.VITE_API_URL || desktopApiUrl || (import.meta.env.DEV ? 'http://127.0.0.1:3333' : undefined);

export const api = axios.create({
  baseURL: apiBaseUrl
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('delivery_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message ?? 'Falha de comunicacao com a API';
  }
  return 'Erro inesperado';
}
