import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  debounce,
  deepClone,
  formatDate,
  formatFileSize,
  formatNumber,
  throttle,
} from '@/utils';

describe('formatDate', () => {
  it('按默认格式输出本地时间', () => {
    expect(formatDate(new Date(2026, 0, 2, 3, 4, 5))).toBe('2026-01-02 03:04:05');
  });

  it('支持自定义格式', () => {
    expect(formatDate(new Date(2026, 11, 28, 16, 11, 0), 'YYYY/MM/DD HH:mm')).toBe('2026/12/28 16:11');
  });
});

describe('formatFileSize', () => {
  it('按 B / KB / MB / GB 换算并保留最多两位小数', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(1024)).toBe('1 KB');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(1024 ** 3)).toBe('1 GB');
  });
});

describe('formatNumber', () => {
  it('输出千分位格式', () => {
    expect(formatNumber(1234567)).toBe('1,234,567');
  });
});

describe('deepClone', () => {
  it('深拷贝后修改副本不影响原对象', () => {
    const source = { a: 1, nested: { b: [1, 2] } };
    const copy = deepClone(source);

    expect(copy).toEqual(source);
    expect(copy).not.toBe(source);
    expect(copy.nested).not.toBe(source.nested);

    copy.nested.b.push(3);
    expect(source.nested.b).toEqual([1, 2]);
  });
});

describe('debounce', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('延迟时间内多次调用只执行最后一次', () => {
    const target = vi.fn();
    const fn = debounce(target as (...args: unknown[]) => unknown, 300);

    fn('a');
    vi.advanceTimersByTime(200);
    fn('b');
    expect(target).not.toHaveBeenCalled();

    vi.advanceTimersByTime(299);
    expect(target).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(target).toHaveBeenCalledTimes(1);
    expect(target).toHaveBeenCalledWith('b');
  });
});

describe('throttle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 0, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('时间窗口内只执行首次调用，窗口结束后可再次执行', () => {
    const target = vi.fn();
    const fn = throttle(target as (...args: unknown[]) => unknown, 1000);

    fn('first');
    fn('second');
    expect(target).toHaveBeenCalledTimes(1);
    expect(target).toHaveBeenCalledWith('first');

    vi.advanceTimersByTime(1000);
    fn('third');
    expect(target).toHaveBeenCalledTimes(2);
    expect(target).toHaveBeenLastCalledWith('third');
  });
});
