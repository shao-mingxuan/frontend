import axios from 'axios';
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { message } from 'antd';
import { APP_CONFIG } from '@/config';
import type { ApiResponse } from '@/types';

/**
 * 创建 Axios 实例
 */
const service: AxiosInstance = axios.create({
  baseURL: APP_CONFIG.API_BASE_URL,
  timeout: APP_CONFIG.API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

/** 所有过期请求共享一次刷新，成功和失败都会结算所有等待者。 */
let refreshPromise: Promise<string> | null = null;
let refreshingSession: AuthSession | null = null;

type AuthSession = { token: string | null; refreshToken: string | null; identity: string | null };
type AuthRequestConfig = InternalAxiosRequestConfig & { _authRetry?: boolean; _authSession?: AuthSession };

/** 仅用于阻止客户端跨身份重放，不验证 JWT 签名，不替代服务端认证。 */
function tokenIdentity(token: string | null): string | null {
  try {
    const parts = token?.split('.');
    if (parts?.length !== 3 || !parts[1]) return null;
    const encoded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')),
      (character) => character.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    const validId = typeof payload.userId === 'string' && payload.userId.length > 0
      || typeof payload.userId === 'number' && Number.isFinite(payload.userId);
    const validVersion = typeof payload.sessionVersion === 'number'
      && Number.isSafeInteger(payload.sessionVersion) && payload.sessionVersion >= 0;
    return validId && validVersion ? JSON.stringify([payload.userId, payload.sessionVersion]) : null;
  } catch {
    return null;
  }
}

function authSession(): AuthSession {
  const token = localStorage.getItem(APP_CONFIG.TOKEN_KEY);
  return { token, refreshToken: localStorage.getItem(APP_CONFIG.REFRESH_TOKEN_KEY), identity: tokenIdentity(token) };
}

function sameIdentity(left: AuthSession, right: AuthSession) {
  return left.identity !== null && left.identity === right.identity;
}

function sameSession(left: AuthSession, right: AuthSession) {
  return left.token === right.token && left.refreshToken === right.refreshToken || sameIdentity(left, right);
}

function unchangedSession(left: AuthSession, right: AuthSession) {
  return left.token === right.token && left.refreshToken === right.refreshToken;
}

function clearAuthAndRedirect() {
  localStorage.removeItem(APP_CONFIG.TOKEN_KEY);
  localStorage.removeItem(APP_CONFIG.REFRESH_TOKEN_KEY);
  localStorage.removeItem(APP_CONFIG.USER_INFO_KEY);
  localStorage.removeItem(APP_CONFIG.PERMISSION_KEY);
  window.location.href = APP_CONFIG.LOGIN_PATH;
}

function isSuccessful(body: { success?: unknown; code?: unknown }) {
  const validCode = body.code === 200 || body.code === 0;
  return (body.success === undefined || typeof body.success === 'boolean')
    && body.success !== false && (body.success === true || validCode)
    && (body.code === undefined || validCode);
}

async function refreshSession(started: AuthSession, exclusive: boolean): Promise<string> {
  try {
    // 必须持锁后重读：等待期间其他标签页可能已经轮换或切换登录身份。
    const before = authSession();
    if (!unchangedSession(started, before)) {
      if (sameIdentity(started, before) && before.token && before.token !== started.token) return before.token;
      throw new Error('登录会话已变化，请重新操作');
    }
    if (!started.refreshToken) throw new Error('登录已失效');
    // 使用独立 Axios 请求，避免刷新接口本身再次触发刷新拦截器。
    const response = await axios.post(`${APP_CONFIG.API_BASE_URL}/auth/refresh`,
      { refreshToken: started.refreshToken }, { timeout: APP_CONFIG.API_TIMEOUT });
    const body = response.data;
    const tokens = body?.data;
    if (!body || !isSuccessful(body)
      || typeof tokens?.token !== 'string' || !tokens.token.trim()
      || typeof tokens?.refreshToken !== 'string' || !tokens.refreshToken.trim()) {
      throw new Error('刷新登录状态失败');
    }
    const current = authSession();
    if (!unchangedSession(started, current)) {
      if (sameIdentity(started, current) && current.token && current.token !== started.token) return current.token;
      throw new Error('登录会话已变化，请重新操作');
    }
    if (started.identity === null || tokenIdentity(tokens.token) !== started.identity) {
      throw new Error('刷新登录状态失败');
    }
    localStorage.setItem(APP_CONFIG.TOKEN_KEY, tokens.token);
    localStorage.setItem(APP_CONFIG.REFRESH_TOKEN_KEY, tokens.refreshToken);
    return tokens.token;
  } catch (error) {
    const current = authSession();
    if (unchangedSession(started, current)) {
      if (exclusive) clearAuthAndRedirect();
      // 无跨标签页互斥能力时，不能断言另一个标签页没有正在完成刷新。
      else message.error('登录状态刷新失败，请重新登录');
    } else if (sameIdentity(started, current) && current.token && current.token !== started.token) {
      return current.token;
    }
    throw error;
  }
}

function refreshAccessToken(): Promise<string> {
  const started = authSession();
  if (refreshPromise) {
    return refreshingSession && sameSession(refreshingSession, started)
      ? refreshPromise : Promise.reject(new Error('登录会话已变化，请重新操作'));
  }
  refreshingSession = started;
  refreshPromise = Promise.resolve().then(async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function') {
      // 同源标签页共享同名独占锁，整个读取/刷新/保存及失败清理都在锁内。
      return navigator.locks.request(`auth-refresh:${APP_CONFIG.TOKEN_KEY}`,
        () => refreshSession(started, true));
    }
    return refreshSession(started, false);
  }).finally(() => {
    refreshPromise = null;
    refreshingSession = null;
  });
  return refreshPromise;
}

async function retryUnauthorized(config: AuthRequestConfig | undefined, error: unknown) {
  const current = authSession();
  if (!config?._authSession || !sameSession(config._authSession, current)) throw error;
  if (config._authRetry) {
    // 只清理本次真正发送的会话，不能清理其他标签页后来写入的新 Token。
    if (config.headers.Authorization === `Bearer ${current.token}`) clearAuthAndRedirect();
    throw error;
  }
  config._authRetry = true;
  const token = current.token && config.headers.Authorization !== `Bearer ${current.token}`
    ? current.token : await refreshAccessToken();
  const latest = authSession();
  if (!sameSession(config._authSession, latest) || latest.token !== token) {
    throw new Error('登录会话已变化，请重新操作');
  }
  config.headers.Authorization = `Bearer ${token}`;
  return service(config);
}

/**
 * 请求拦截器
 */
service.interceptors.request.use(
  (config: AuthRequestConfig) => {
    const current = authSession();
    if (config._authRetry && (!config._authSession || !sameSession(config._authSession, current))) {
      return Promise.reject(new Error('登录会话已变化，请重新操作'));
    }
    if (!config._authRetry) config._authSession = current;
    if (current.token && config.headers) {
      config.headers.Authorization = `Bearer ${current.token}`;
    }
    return config;
  },
  (error) => {
    console.error('Request error:', error);
    return Promise.reject(error);
  }
);

/**
 * 响应拦截器
 */
service.interceptors.response.use(
  (response: AxiosResponse<ApiResponse>) => {
    const { code, message: msg } = response.data;

    // 兼容 HTTP 200 内的业务 401，不能被 success 标记绕过。
    if (code === 401) {
      return retryUnauthorized(response.config, response);
    }

    if (isSuccessful(response.data)) {
      return response;
    }

    // 无权限
    if (code === 403) {
      message.error('无权限访问');
      return Promise.reject(response);
    }

    // 其他错误
    message.error(msg || '请求失败');
    return Promise.reject(response);
  },
  (error) => {
    // 网络错误
    if (!error.response) {
      message.error('网络异常，请检查网络连接');
    } else {
      const status = error.response.status;
      if (status === 401) {
        return retryUnauthorized(error.config ?? error.response.config, error);
      }
      const errorMessages: Record<number, string> = {
        400: '请求参数错误',
        401: '未授权，请登录',
        403: '拒绝访问',
        404: '请求地址不存在',
        408: '请求超时',
        500: '服务器内部错误',
        502: '网关错误',
        503: '服务不可用',
        504: '网关超时',
      };
      const backendMessage = error.response.data?.message;
      message.error(typeof backendMessage === 'string' && backendMessage.trim()
        ? backendMessage : errorMessages[status] || `请求失败 (${status})`);
    }
    return Promise.reject(error);
  }
);

/**
 * 通用请求方法
 */
const request = {
  get<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return service.get(url, config).then((res) => res.data);
  },

  post<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return service.post(url, data, config).then((res) => res.data);
  },

  put<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return service.put(url, data, config).then((res) => res.data);
  },

  delete<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return service.delete(url, config).then((res) => res.data);
  },

  patch<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return service.patch(url, data, config).then((res) => res.data);
  },
};

export default request;
