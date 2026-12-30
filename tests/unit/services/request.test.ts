import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_CONFIG } from '@/config';

const mocks = vi.hoisted(() => ({ refresh: vi.fn(), notify: vi.fn() }));
vi.mock('antd', () => ({ message: { error: mocks.notify } }));
vi.mock('axios', async (importOriginal) => {
  const original = await importOriginal<typeof import('axios')>();
  return { ...original, default: {
    ...original.default, create: vi.fn(original.default.create), post: mocks.refresh,
  } };
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
function jwt(userId: string, sessionVersion: number, jti: string) {
  return `header.${Buffer.from(JSON.stringify({ userId, sessionVersion, jti })).toString('base64url')}.signature`;
}
const oldToken = jwt('A', 0, 'old');
const newToken = jwt('A', 0, 'new');
const otherToken = jwt('B', 0, 'other');
const ok = { success: true, code: 200, message: '', data: { value: 1 } };
const expired = { success: false, code: 401, message: 'expired', data: null };
const rotated = { data: { success: true, code: 200,
  data: { token: newToken, refreshToken: 'refresh-new' } } };
function response(config: InternalAxiosRequestConfig, data: unknown = ok, status = 200) {
  return { config, data, status, statusText: '', headers: {} };
}
function httpError(config: InternalAxiosRequestConfig, status: number, data: unknown = {}) {
  return new AxiosError('HTTP error', 'ERR_BAD_RESPONSE', config, undefined,
    { ...response(config, ok, status), data });
}
let request: typeof import('@/services/request').default;
let service: AxiosInstance;
type TestAdapter = (config: InternalAxiosRequestConfig & { _authRetry?: boolean }) => Promise<ReturnType<typeof response>>;
let adapter: ReturnType<typeof vi.fn<TestAdapter>>;
let storage: Map<string, string>;
let location: { href: string };
type LockRequest = (name: string, callback: () => Promise<string>) => Promise<string>;
let lockRequest: ReturnType<typeof vi.fn<LockRequest>>;
function expectLoggedOut() {
  for (const key of [APP_CONFIG.TOKEN_KEY, APP_CONFIG.REFRESH_TOKEN_KEY,
    APP_CONFIG.USER_INFO_KEY, APP_CONFIG.PERMISSION_KEY]) expect(storage.has(key)).toBe(false);
  expect(location.href).toBe(APP_CONFIG.LOGIN_PATH);
}

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  mocks.refresh.mockReset();
  storage = new Map([
    [APP_CONFIG.TOKEN_KEY, oldToken], [APP_CONFIG.REFRESH_TOKEN_KEY, 'refresh-old'],
    [APP_CONFIG.USER_INFO_KEY, '{}'], [APP_CONFIG.PERMISSION_KEY, '[]'],
  ]);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  location = { href: '/dashboard' };
  vi.stubGlobal('window', { location });
  const lockTails = new Map<string, Promise<void>>();
  lockRequest = vi.fn((name, callback) => {
    const result = (lockTails.get(name) ?? Promise.resolve()).then(callback);
    lockTails.set(name, result.then(() => undefined, () => undefined));
    return result;
  });
  vi.stubGlobal('navigator', { locks: { request: lockRequest } });
  request = (await import('@/services/request')).default;
  const results = vi.mocked(axios.create).mock.results;
  service = results[results.length - 1].value;
  adapter = vi.fn(async (config) => response(config));
  service.defaults.adapter = (config) => adapter(config);
});
afterEach(() => vi.unstubAllGlobals());

describe('request authentication and error handling', () => {
  it('shares a refresh for concurrent HTTP/business 401 and stores both rotated tokens', async () => {
    const refresh = deferred<typeof rotated>();
    mocks.refresh.mockReturnValue(refresh.promise);
    adapter.mockImplementation(async (config) => {
      if (!config._authRetry) {
        if (config.url === '/http') throw httpError(config, 401);
        return response(config, expired);
      }
      expect(config.headers.Authorization).toBe(`Bearer ${newToken}`);
      return response(config);
    });
    const pending = Promise.all([request.get('/http'), request.get('/business')]);
    await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    refresh.resolve(rotated);
    expect(await pending).toEqual([ok, ok]);
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(newToken);
    expect(storage.get(APP_CONFIG.REFRESH_TOKEN_KEY)).toBe('refresh-new');
    expect(mocks.refresh).toHaveBeenCalledWith(`${APP_CONFIG.API_BASE_URL}/auth/refresh`,
      { refreshToken: 'refresh-old' }, { timeout: APP_CONFIG.API_TIMEOUT });
    expect(adapter).toHaveBeenCalledTimes(4);
  });

  it('uses the rotated refresh token on the next expiry', async () => {
    mocks.refresh.mockResolvedValue(rotated);
    adapter.mockImplementation(async (config) => response(config, config._authRetry ? ok : expired));
    await request.get('/first');
    await request.get('/second');
    expect(mocks.refresh).toHaveBeenLastCalledWith(`${APP_CONFIG.API_BASE_URL}/auth/refresh`,
      { refreshToken: 'refresh-new' }, { timeout: APP_CONFIG.API_TIMEOUT });
  });

  it('retries a late old-token 401 with the current token without refreshing twice', async () => {
    const late = deferred<ReturnType<typeof response>>();
    let lateConfig!: InternalAxiosRequestConfig;
    mocks.refresh.mockResolvedValue(rotated);
    adapter.mockImplementation(async (config) => {
      if (config._authRetry) return response(config);
      if (config.url === '/late') { lateConfig = config; return late.promise; }
      return response(config, expired);
    });
    const pending = request.get('/late');
    await request.get('/fast');
    late.resolve(response(lateConfig, expired));
    expect(await pending).toEqual(ok);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('rejects every concurrent waiter on refresh failure and clears authentication', async () => {
    const refresh = deferred<typeof rotated>();
    const failure = new Error('refresh rejected');
    mocks.refresh.mockReturnValue(refresh.promise);
    adapter.mockImplementation(async (config) => { throw httpError(config, 401); });
    const pending = Promise.allSettled([request.get('/one'), request.get('/two'), request.get('/three')]);
    await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(3));
    await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    refresh.reject(failure);
    const results = await pending;
    expect(results).toEqual(Array.from({ length: 3 }, () => ({ status: 'rejected', reason: failure })));
    expectLoggedOut();
    expect(adapter).toHaveBeenCalledTimes(3);
  });

  it('rejects without a refresh token and never calls refresh', async () => {
    storage.delete(APP_CONFIG.REFRESH_TOKEN_KEY);
    adapter.mockImplementation(async (config) => { throw httpError(config, 401); });
    await expect(request.get('/missing')).rejects.toThrow('登录已失效');
    expect(mocks.refresh).not.toHaveBeenCalled();
    expectLoggedOut();
  });

  it('releases a rejected shared promise so a later login can refresh again', async () => {
    mocks.refresh.mockRejectedValueOnce(new Error('expired refresh')).mockResolvedValueOnce(rotated);
    adapter.mockImplementation(async (config) => response(config, config._authRetry ? ok : expired));
    await expect(request.get('/first')).rejects.toThrow('expired refresh');
    storage.set(APP_CONFIG.TOKEN_KEY, oldToken);
    storage.set(APP_CONFIG.REFRESH_TOKEN_KEY, 'refresh-after-login');
    expect(await request.get('/after-login')).toEqual(ok);
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
  });

  it.each([
    { success: false, code: 200, data: rotated.data.data },
    { success: true, code: 401, data: rotated.data.data },
    { success: 'true', data: rotated.data.data },
    { success: true, code: 200, data: { token: 123, refreshToken: 'refresh' } },
    { success: true, code: 200, data: { token: 'access', refreshToken: null } },
    { success: true, code: 200, data: { token: 'access', refreshToken: '  ' } },
    { success: true, code: 200, data: { token: '', refreshToken: 'refresh' } },
    { success: true, code: 200, data: {} },
    null,
  ])('rejects invalid refresh payload %# without retaining stale credentials', async (data) => {
    mocks.refresh.mockResolvedValue({ data });
    adapter.mockImplementation(async (config) => response(config, expired));
    await expect(request.get('/invalid')).rejects.toThrow('刷新登录状态失败');
    expectLoggedOut();
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it.each(['http', 'business'])('does not refresh or retry repeatedly after a second %s 401', async (kind) => {
    mocks.refresh.mockResolvedValue(rotated);
    adapter.mockImplementation(async (config) => {
      if (kind === 'http') throw httpError(config, 401);
      return response(config, { ...expired, success: true });
    });
    await expect(request.get('/always-expired')).rejects.toBeDefined();
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expectLoggedOut();
  });

  it('does not treat a non-auth retry error as refresh failure', async () => {
    mocks.refresh.mockResolvedValue(rotated);
    adapter.mockImplementation(async (config) => {
      if (config._authRetry) throw httpError(config, 503, { message: '暂时无法处理请求' });
      return response(config, expired);
    });
    await expect(request.get('/busy')).rejects.toMatchObject({ response: { status: 503 } });
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(newToken);
    expect(location.href).toBe('/dashboard');
    expect(mocks.notify).toHaveBeenCalledWith('暂时无法处理请求');
  });

  it.each([422, 503])('displays backend safe message for HTTP %s', async (status) => {
    adapter.mockImplementation(async (config) => { throw httpError(config, status, { message: '安全错误文案' }); });
    await expect(request.get('/error')).rejects.toMatchObject({ response: { status } });
    expect(mocks.notify).toHaveBeenCalledWith('安全错误文案');
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('falls back for malformed HTTP messages and network errors', async () => {
    adapter.mockImplementationOnce(async (config) => { throw httpError(config, 503, { message: {} }); });
    await expect(request.get('/http')).rejects.toBeDefined();
    expect(mocks.notify).toHaveBeenLastCalledWith('服务不可用');
    adapter.mockRejectedValueOnce(new Error('offline'));
    await expect(request.get('/network')).rejects.toThrow('offline');
    expect(mocks.notify).toHaveBeenLastCalledWith('网络异常，请检查网络连接');
  });

  it('rejects business errors and contradictory success responses', async () => {
    adapter.mockImplementationOnce(async (config) => response(config, { ...ok, success: false, message: '业务失败' }));
    await expect(request.get('/business')).rejects.toBeDefined();
    expect(mocks.notify).toHaveBeenCalledWith('业务失败');
    adapter.mockImplementationOnce(async (config) => response(config, { ...ok, code: 403 }));
    await expect(request.get('/forbidden')).rejects.toBeDefined();
    expect(mocks.notify).toHaveBeenLastCalledWith('无权限访问');
  });

  it('serializes independent tabs so an immediate second refresh failure cannot beat the first success', async () => {
    const first = deferred<typeof rotated>();
    // 没有锁时第二个网络请求会立即失败，早于第一个请求的成功响应。
    mocks.refresh.mockReturnValueOnce(first.promise)
      .mockRejectedValueOnce(new Error('refresh token has been consumed'));
    adapter.mockImplementation(async (config) => response(config, config._authRetry ? ok : expired));
    vi.resetModules();
    const otherRequest = (await import('@/services/request')).default;
    const results = vi.mocked(axios.create).mock.results;
    const otherService: AxiosInstance = results[results.length - 1].value;
    otherService.defaults.adapter = (config) => adapter(config);
    const one = request.post('/tab-one', {});
    const two = otherRequest.post('/tab-two', {});
    await vi.waitFor(() => expect(lockRequest).toHaveBeenCalledTimes(2));
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(oldToken);
    expect(location.href).toBe('/dashboard');
    first.resolve(rotated);
    expect(await one).toEqual(ok);
    expect(await two).toEqual(ok);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(lockRequest.mock.calls.map(([name]) => name))
      .toEqual(Array(2).fill(`auth-refresh:${APP_CONFIG.TOKEN_KEY}`));
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(newToken);
    expect(storage.get(APP_CONFIG.REFRESH_TOKEN_KEY)).toBe('refresh-new');
    expect(location.href).toBe('/dashboard');
  });

  it.each([undefined, {}, { locks: {} }])('preserves credentials on refresh failure without Web Locks: %#', async (navigatorValue) => {
    vi.stubGlobal('navigator', navigatorValue);
    const failure = new Error('refresh failed');
    mocks.refresh.mockRejectedValue(failure);
    adapter.mockImplementation(async (config) => response(config, expired));
    const result = await Promise.allSettled([request.get('/one'), request.get('/two')]);
    expect(result).toEqual(Array(2).fill({ status: 'rejected', reason: failure }));
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(oldToken);
    expect(storage.get(APP_CONFIG.REFRESH_TOKEN_KEY)).toBe('refresh-old');
    expect(storage.get(APP_CONFIG.USER_INFO_KEY)).toBe('{}');
    expect(location.href).toBe('/dashboard');
    expect(mocks.notify).toHaveBeenCalledWith('登录状态刷新失败，请重新登录');
    expect(lockRequest).not.toHaveBeenCalled();
  });

  it('does not destroy a still-pending successful tab refresh when an unlocked tab fails first', async () => {
    vi.stubGlobal('navigator', {});
    const failing = deferred<typeof rotated>();
    const succeeding = deferred<typeof rotated>();
    mocks.refresh.mockReturnValueOnce(failing.promise).mockReturnValueOnce(succeeding.promise);
    adapter.mockImplementation(async (config) => response(config, config._authRetry ? ok : expired));
    vi.resetModules();
    const otherRequest = (await import('@/services/request')).default;
    const results = vi.mocked(axios.create).mock.results;
    const otherService: AxiosInstance = results[results.length - 1].value;
    otherService.defaults.adapter = (config) => adapter(config);
    const one = Promise.allSettled([request.post('/failing-tab', {})]);
    const two = otherRequest.post('/successful-tab', {});
    await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(2));
    failing.reject(new Error('old refresh already consumed'));
    expect((await one)[0].status).toBe('rejected');
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(oldToken);
    expect(storage.get(APP_CONFIG.REFRESH_TOKEN_KEY)).toBe('refresh-old');
    succeeding.resolve(rotated);
    expect(await two).toEqual(ok);
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(newToken);
    expect(storage.get(APP_CONFIG.REFRESH_TOKEN_KEY)).toBe('refresh-new');
    expect(location.href).toBe('/dashboard');
  });

  it('rechecks identity inside a queued tab lock and never refreshes an obsolete A session after B login', async () => {
    const first = deferred<typeof rotated>();
    mocks.refresh.mockReturnValue(first.promise);
    adapter.mockImplementation(async (config) => response(config, expired));
    vi.resetModules();
    const otherRequest = (await import('@/services/request')).default;
    const results = vi.mocked(axios.create).mock.results;
    const otherService: AxiosInstance = results[results.length - 1].value;
    otherService.defaults.adapter = (config) => adapter(config);
    const result = Promise.allSettled([request.post('/one', {}), otherRequest.post('/two', {})]);
    await vi.waitFor(() => expect(lockRequest).toHaveBeenCalledTimes(2));
    storage.set(APP_CONFIG.TOKEN_KEY, otherToken);
    storage.set(APP_CONFIG.REFRESH_TOKEN_KEY, 'B-refresh');
    first.resolve(rotated);
    expect((await result).map((item) => item.status)).toEqual(['rejected', 'rejected']);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(otherToken);
    expect(storage.get(APP_CONFIG.REFRESH_TOKEN_KEY)).toBe('B-refresh');
    expect(location.href).toBe('/dashboard');
  });

  it('does not clear credentials when only the captured refresh token changed in another tab', async () => {
    const refresh = deferred<typeof rotated>();
    mocks.refresh.mockReturnValue(refresh.promise);
    adapter.mockImplementation(async (config) => response(config, expired));
    const pending = Promise.allSettled([request.get('/read')]);
    await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    storage.set(APP_CONFIG.REFRESH_TOKEN_KEY, 'other-refresh');
    refresh.reject(new Error('refresh failed'));
    expect((await pending)[0].status).toBe('rejected');
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(oldToken);
    expect(storage.get(APP_CONFIG.REFRESH_TOKEN_KEY)).toBe('other-refresh');
    expect(location.href).toBe('/dashboard');
  });

  it('preserves and reuses the same-session tokens rotated by another tab when refresh fails', async () => {
    const refresh = deferred<typeof rotated>();
    mocks.refresh.mockReturnValue(refresh.promise);
    adapter.mockImplementation(async (config) => response(config, config._authRetry ? ok : expired));
    const pending = request.post('/write', { value: 1 });
    await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    storage.set(APP_CONFIG.TOKEN_KEY, newToken);
    storage.set(APP_CONFIG.REFRESH_TOKEN_KEY, 'refresh-other-tab');
    refresh.reject(new Error('old refresh already rotated'));
    expect(await pending).toEqual(ok);
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(newToken);
    expect(storage.get(APP_CONFIG.REFRESH_TOKEN_KEY)).toBe('refresh-other-tab');
    expect(location.href).toBe('/dashboard');
  });

  it.each([otherToken, jwt('A', 1, 'relogin'), 'unknown-new-token'])
    ('does not replay a delayed A write under a changed identity/session: %s', async (replacement) => {
      const late = deferred<ReturnType<typeof response>>();
      let config!: InternalAxiosRequestConfig;
      adapter.mockImplementation(async (sent) => { config = sent; return late.promise; });
      const pending = request.post('/write', { value: 1 });
      const result = Promise.allSettled([pending]);
      await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1));
      storage.set(APP_CONFIG.TOKEN_KEY, replacement);
      storage.set(APP_CONFIG.REFRESH_TOKEN_KEY, 'new-login-refresh');
      storage.set(APP_CONFIG.USER_INFO_KEY, '{"id":"B"}');
      late.resolve(response(config, expired));
      expect((await result)[0].status).toBe('rejected');
      expect(adapter).toHaveBeenCalledTimes(1);
      expect(mocks.refresh).not.toHaveBeenCalled();
      expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(replacement);
      expect(storage.get(APP_CONFIG.REFRESH_TOKEN_KEY)).toBe('new-login-refresh');
      expect(location.href).toBe('/dashboard');
    });

  it.each(['success', 'failure'])('does not overwrite or clear B login when A refresh returns %s', async (outcome) => {
    const refresh = deferred<typeof rotated>();
    mocks.refresh.mockReturnValue(refresh.promise);
    adapter.mockImplementation(async (config) => response(config, expired));
    const pending = Promise.allSettled([request.post('/write', {})]);
    await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    storage.set(APP_CONFIG.TOKEN_KEY, otherToken);
    storage.set(APP_CONFIG.REFRESH_TOKEN_KEY, 'B-refresh');
    storage.set(APP_CONFIG.USER_INFO_KEY, '{"id":"B"}');
    if (outcome === 'success') refresh.resolve(rotated);
    else refresh.reject(new Error('old refresh rejected'));
    expect((await pending)[0].status).toBe('rejected');
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(otherToken);
    expect(storage.get(APP_CONFIG.REFRESH_TOKEN_KEY)).toBe('B-refresh');
    expect(storage.get(APP_CONFIG.USER_INFO_KEY)).toBe('{"id":"B"}');
    expect(location.href).toBe('/dashboard');
  });

  it('does not overwrite a successful same-session rotation from another tab with an older refresh response', async () => {
    const refresh = deferred<typeof rotated>();
    const newer = jwt('A', 0, 'other-tab');
    mocks.refresh.mockReturnValue(refresh.promise);
    adapter.mockImplementation(async (config) => response(config, config._authRetry ? ok : expired));
    const pending = request.get('/read');
    await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    storage.set(APP_CONFIG.TOKEN_KEY, newer);
    storage.set(APP_CONFIG.REFRESH_TOKEN_KEY, 'newer-refresh');
    refresh.resolve(rotated);
    expect(await pending).toEqual(ok);
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe(newer);
    expect(storage.get(APP_CONFIG.REFRESH_TOKEN_KEY)).toBe('newer-refresh');
  });

  it('does not resurrect a logged-out session when an old refresh succeeds', async () => {
    const refresh = deferred<typeof rotated>();
    mocks.refresh.mockReturnValue(refresh.promise);
    adapter.mockImplementation(async (config) => response(config, expired));
    const pending = Promise.allSettled([request.post('/write', {})]);
    await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    storage.clear();
    refresh.resolve(rotated);
    expect((await pending)[0].status).toBe('rejected');
    expect(storage.size).toBe(0);
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it.each([otherToken, jwt('A', 1, 'changed-version'), 'opaque-token', 'header.bad.signature'])
    ('rejects refreshed tokens without the original verified client identity: %s', async (token) => {
      mocks.refresh.mockResolvedValue({ data: { ...rotated.data, data: { token, refreshToken: 'new-refresh' } } });
      adapter.mockImplementation(async (config) => response(config, expired));
      await expect(request.get('/read')).rejects.toThrow('刷新登录状态失败');
      expectLoggedOut();
      expect(adapter).toHaveBeenCalledTimes(1);
    });

  it('does not infer a shared session from changed opaque tokens after another tab rotates', async () => {
    storage.set(APP_CONFIG.TOKEN_KEY, 'opaque-old');
    const refresh = deferred<typeof rotated>();
    mocks.refresh.mockReturnValue(refresh.promise);
    adapter.mockImplementation(async (config) => response(config, expired));
    const pending = Promise.allSettled([request.post('/write', {})]);
    await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    storage.set(APP_CONFIG.TOKEN_KEY, 'opaque-new');
    storage.set(APP_CONFIG.REFRESH_TOKEN_KEY, 'opaque-new-refresh');
    refresh.reject(new Error('old refresh invalid'));
    expect((await pending)[0].status).toBe('rejected');
    expect(storage.get(APP_CONFIG.TOKEN_KEY)).toBe('opaque-new');
    expect(storage.get(APP_CONFIG.REFRESH_TOKEN_KEY)).toBe('opaque-new-refresh');
    expect(location.href).toBe('/dashboard');
  });

  it('preserves the ApiResponse return value for every request method', async () => {
    expect(await request.get('/get')).toEqual(ok);
    expect(await request.post('/post', {})).toEqual(ok);
    expect(await request.put('/put', {})).toEqual(ok);
    expect(await request.delete('/delete')).toEqual(ok);
    expect(await request.patch('/patch', {})).toEqual(ok);
    for (const [config] of adapter.mock.calls) expect(config.headers.Authorization).toBe(`Bearer ${oldToken}`);
    expect(mocks.notify).not.toHaveBeenCalled();
  });
});
