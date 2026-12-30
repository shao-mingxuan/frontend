import { describe, expect, it, vi } from 'vitest';
import { routeConfigs } from '@/router/routes';

const auth = vi.hoisted(() => ({ userInfo: null as { role: string; permissions: string[] } | null }));
vi.mock('@/store/auth.store', () => ({ useAuthStore: { getState: () => auth } }));
import {
  buildResourceRecipientOption, buildResourceTrendOption, buildResourceTypeOption,
  canReadResourceAnalytics, formatResourceBytes, formatResourceTime, resourceQualityWarnings,
} from '@/utils/resourceAnalytics';

describe('resource analytics permissions and formatters', () => {
  it('requires both permissions for ordinary users, while admin bypasses', () => {
    expect(canReadResourceAnalytics(null)).toBe(false);
    expect(canReadResourceAnalytics({ role: 'admin', permissions: [] })).toBe(true);
    for (const permissions of [[], ['file:read'], ['email:read'], ['admin']]) {
      expect(canReadResourceAnalytics({ role: 'staff', permissions })).toBe(false);
    }
    expect(canReadResourceAnalytics({ role: 'staff', permissions: ['email:read', 'file:read'] })).toBe(true);
  });

  it('hides the analytics menu unless both permissions exist, preserving file-first default', () => {
    const resource = routeConfigs.find((route) => route.path === '/resource');
    const analytics = resource?.children?.find((route) => route.path === '/resource/analytics');
    expect(resource?.children?.[0].path).toBe('/resource/file');
    expect(analytics).toBeDefined();
    for (const permissions of [[], ['file:read'], ['email:read']]) {
      auth.userInfo = { role: 'staff', permissions };
      expect(analytics?.hideInMenu).toBe(true);
    }
    auth.userInfo = { role: 'staff', permissions: ['file:read', 'email:read'] };
    expect(analytics?.hideInMenu).toBe(false);
    auth.userInfo = { role: 'admin', permissions: [] };
    expect(analytics?.hideInMenu).toBe(false);
    auth.userInfo = null;
    expect(analytics?.hideInMenu).toBe(true);
  });

  it('formats byte boundaries without turning unknown data into zero', () => {
    expect(formatResourceBytes(0)).toBe('0 B');
    expect(formatResourceBytes(1023)).toBe('1,023 B');
    expect(formatResourceBytes(1024)).toBe('1 KB');
    expect(formatResourceBytes(1536)).toBe('1.5 KB');
    expect(formatResourceBytes(1024 ** 3)).toBe('1 GB');
    expect(formatResourceBytes(-1)).toBe('—');
    expect(formatResourceBytes(NaN)).toBe('—');
    expect(formatResourceBytes(Infinity)).toBe('—');
    expect(formatResourceTime('not-a-date')).toBe('未知');
  });
});

describe('resource analytics charts and quality', () => {
  const daily = [
    { date: '2026-12-29', fileCount: 3, emailCount: 1, totalBytes: 4096 },
    { date: '2026-12-30', fileCount: 0, emailCount: 2, totalBytes: 0 },
  ];

  it('maps counts and dates without confusing bytes or fabricating days', () => {
    const option = buildResourceTrendOption(daily);
    expect(option.xAxis).toMatchObject({ data: ['2026-12-29', '2026-12-30'] });
    expect(option.series).toMatchObject([
      { name: '上传文件', type: 'bar', data: [3, 0] },
      { name: '模拟发送记录', type: 'bar', data: [1, 2] },
    ]);
    expect(buildResourceTrendOption([...daily, daily[0]]).series).toMatchObject([{ type: 'line' }, { type: 'line' }]);
    expect(buildResourceTrendOption([]).series).toMatchObject([{ data: [] }, { data: [] }]);
    expect(daily[0].totalBytes).toBe(4096);
  });

  it('preserves file type counts and recipient ordering and full names', () => {
    expect(buildResourceTypeOption([{ name: 'PDF', count: 3, totalBytes: 4096 }]).series)
      .toMatchObject([{ data: [{ name: 'PDF', value: 3 }] }]);
    const option = buildResourceRecipientOption([{ name: 'very-long-recipient@example.com', count: 5 }, { name: 'B', count: 1 }]);
    expect(option.yAxis).toMatchObject({ inverse: true, data: ['very-long-recipient@example.com', 'B'] });
    expect(option.series).toMatchObject([{ data: [5, 1] }]);
  });

  it('disables all chart animation and uses safe rich-text tooltips', () => {
    for (const option of [buildResourceTrendOption(daily), buildResourceTypeOption([]), buildResourceRecipientOption([])]) {
      expect(option.animation).toBe(false);
      expect(option.tooltip).toMatchObject({ renderMode: 'richText', confine: true });
      expect(option.grid).toMatchObject({ top: 48, containLabel: true });
    }
  });

  it('shows only nonzero quality issues and labels attachment scope correctly', () => {
    const quality = { missingFiles: 0, missingAttachments: 2, invalidFileDates: 1, invalidEmailDates: 0 };
    expect(resourceQualityWarnings(quality)).toEqual(['窗口内邮件引用的附件不可用：2', '文件创建时间无效：1']);
    expect(resourceQualityWarnings({ missingFiles: 0, missingAttachments: 0, invalidFileDates: 0, invalidEmailDates: 0 })).toEqual([]);
  });
});
