import axios, { AxiosError, type AxiosRequestConfig } from 'axios'
import type { ApiEnvelope } from '../types'

const TOKEN_KEY = 'tc_token'

export const api = axios.create({
  baseURL: '/api',
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export async function request<T>(
  method: AxiosRequestConfig['method'],
  path: string,
  data?: unknown,
  params?: Record<string, string | number | boolean | undefined>,
): Promise<T> {
  const response = await api.request<ApiEnvelope<T>>({
    method,
    url: path,
    data,
    params,
  })
  if (!response.data?.success) {
    throw new Error(response.data?.message ?? 'Request failed')
  }
  return response.data.data
}

export const apiClient = {
  get: <T>(path: string, params?: Record<string, string | number | boolean | undefined>) =>
    request<T>('GET', path, undefined, params),
  post: <T>(path: string, data?: unknown) => request<T>('POST', path, data ?? {}),
  put: <T>(path: string, data?: unknown) => request<T>('PUT', path, data ?? {}),
  delete: <T>(path: string) => request<T>('DELETE', path),
}

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const err = error as AxiosError<{ message?: string; errors?: Record<string, string> }>
    return err.response?.data?.message ?? err.message ?? 'Unable to reach the server'
  }
  return error instanceof Error ? error.message : 'Unexpected error'
}
