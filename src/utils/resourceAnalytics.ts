import type { EChartsOption } from 'echarts';
import type { ResourceAnalyticsData, UserInfo } from '@/types';

export function canReadResourceAnalytics(user: Pick<UserInfo, 'role' | 'permissions'> | null | undefined): boolean {
  return user?.role === 'admin'
    || ['file:read', 'email:read'].every((permission) => user?.permissions?.includes(permission));
}

export function formatResourceBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toLocaleString('zh-CN', { maximumFractionDigits: index === 0 ? 0 : 2 })} ${units[index]}`;
}

export function formatResourceTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '未知' : date.toLocaleString('zh-CN', { hour12: false });
}

export function resourceQualityWarnings(quality: ResourceAnalyticsData['quality']): string[] {
  const labels: Record<keyof ResourceAnalyticsData['quality'], string> = {
    missingFiles: '文件记录对应实体不可用',
    missingAttachments: '窗口内邮件引用的附件不可用',
    invalidFileDates: '文件创建时间无效',
    invalidEmailDates: '邮件创建时间无效',
  };
  return (Object.keys(labels) as Array<keyof typeof labels>)
    .filter((key) => quality[key] > 0)
    .map((key) => `${labels[key]}：${quality[key].toLocaleString('zh-CN')}`);
}

const chartBase: EChartsOption = {
  animation: false,
  color: ['#1677ff', '#00B09B', '#F5A623', '#9B59B6', '#9395A8'],
  textStyle: { fontSize: 12 },
  tooltip: { trigger: 'axis', renderMode: 'richText', confine: true },
  grid: { top: 48, right: 16, bottom: 24, left: 16, containLabel: true },
};
const quantityAxis = {
  type: 'value' as const,
  minInterval: 1,
  splitLine: { lineStyle: { color: '#f0f0f0', type: 'dashed' as const } },
};

export function buildResourceTrendOption(daily: ResourceAnalyticsData['daily']): EChartsOption {
  return {
    ...chartBase,
    legend: { data: ['上传文件', '模拟发送记录'], top: 0 },
    xAxis: { type: 'category', data: daily.map((item) => item.date), axisTick: { show: false } },
    yAxis: { ...quantityAxis, name: '数量' },
    series: [
      { name: '上传文件', type: daily.length < 3 ? 'bar' : 'line', data: daily.map((item) => item.fileCount) },
      { name: '模拟发送记录', type: daily.length < 3 ? 'bar' : 'line', data: daily.map((item) => item.emailCount) },
    ],
  };
}

export function buildResourceTypeOption(types: ResourceAnalyticsData['fileTypes']): EChartsOption {
  return {
    ...chartBase,
    tooltip: { trigger: 'item', renderMode: 'richText', confine: true },
    legend: { type: 'scroll', bottom: 0 },
    series: [{
      name: '文件类型', type: 'pie', radius: ['40%', '65%'], center: ['50%', '43%'],
      label: { show: false },
      data: types.map((item) => ({ name: item.name, value: item.count })),
    }],
  };
}

export function buildResourceRecipientOption(recipients: ResourceAnalyticsData['topRecipients']): EChartsOption {
  return {
    ...chartBase,
    xAxis: { ...quantityAxis, name: '引用次数' },
    yAxis: {
      type: 'category', inverse: true, data: recipients.map((item) => item.name),
      axisTick: { show: false }, axisLine: { show: false },
      // Full recipient names remain available in the accessible detail table below.
      axisLabel: { formatter: (_value: string, index: number) => String(index + 1) },
    },
    series: [{ name: '收件人引用次数', type: 'bar', barMaxWidth: 24, data: recipients.map((item) => item.count) }],
  };
}
