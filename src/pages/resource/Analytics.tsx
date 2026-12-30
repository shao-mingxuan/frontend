import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Empty, Result, Segmented, Space, Spin, Statistic, Table, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { EChartsWrapper } from '@/components/common';
import { usePermission } from '@/hooks/usePermission';
import { resourceAnalyticsApi } from '@/services/api';
import type { ResourceAnalyticsData, ResourceAnalyticsDays } from '@/types';
import {
  buildResourceRecipientOption, buildResourceTrendOption, buildResourceTypeOption,
  canReadResourceAnalytics, formatResourceBytes, formatResourceTime, resourceQualityWarnings,
} from '@/utils/resourceAnalytics';
import styles from './Analytics.module.less';

const { Text, Title } = Typography;

const Analytics: React.FC = () => {
  const { userInfo } = usePermission();
  const allowed = canReadResourceAnalytics(userInfo);
  const [days, setDays] = useState<ResourceAnalyticsDays>(30);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<ResourceAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    setData(null);
    resourceAnalyticsApi.get(days, controller.signal).then((response) => {
      if (!active) return;
      if (!response.success || !response.data || response.data.days !== days) {
        throw new Error(response.message || '统计响应无效，请重试');
      }
      setData(response.data);
    }).catch((reason: unknown) => {
      if (!active) return;
      const failure = reason as { response?: { status?: number }; data?: { code?: number }; message?: string };
      setError(failure.response?.status === 403 || failure.data?.code === 403
        ? '资源分析需要文件读取和邮件读取两项权限，请联系管理员。'
        : '资源分析加载失败，请检查网络或稍后重试。');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; controller.abort(); };
  }, [allowed, days, revision]);

  const trendOption = useMemo(() => buildResourceTrendOption(data?.daily || []), [data]);
  const typeOption = useMemo(() => buildResourceTypeOption(data?.fileTypes || []), [data]);
  const recipientOption = useMemo(() => buildResourceRecipientOption(data?.topRecipients || []), [data]);
  const warnings = data ? resourceQualityWarnings(data.quality) : [];
  const retry = () => setRevision((value) => value + 1);
  const hasTrend = data?.daily.some((item) => item.fileCount > 0 || item.emailCount > 0);

  if (!allowed) {
    return <Result status="403" title="无权访问资源分析" subTitle="需要同时具备文件读取和邮件读取权限。" />;
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <Title level={4} className={styles.title}>资源分析</Title>
          <Text type="secondary">按记录创建时间统计上传文件与模拟发送记录</Text>
        </div>
        <Space wrap>
          <Segmented
            aria-label="统计时间窗口"
            options={[7, 30, 90].map((value) => ({ label: `近 ${value} 天`, value }))}
            value={days}
            onChange={(value) => setDays(value as ResourceAnalyticsDays)}
          />
          <Button icon={<ReloadOutlined />} loading={loading} onClick={retry}>刷新</Button>
        </Space>
      </div>
      <Alert type="info" showIcon message="模拟发送记录 · 非真实投递率 · 未采集任务耗时成功率"
        description="邮件指标仅反映本系统保存的记录，不代表邮件实际投递结果；不展示未采集的任务统计。" />
      {loading ? (
        <Card><div className={styles.loading} role="status"><Spin /><Text>正在加载近 {days} 天资源分析…</Text></div></Card>
      ) : error ? (
        <Alert type="error" showIcon message="加载失败" description={error}
          action={<Button onClick={retry}>重试</Button>} />
      ) : data ? (
        <>
          <div className={styles.status}>
            <Text type="secondary">最近更新：{formatResourceTime(data.generatedAt)} · 统计窗口：近 {data.days} 天</Text>
            <Space><Link to="/resource/file">查看文件明细</Link><Link to="/resource/email">查看邮件明细</Link></Space>
          </div>
          {warnings.length > 0 ? (
            <Alert type="warning" showIcon message="数据质量告警"
              description={<><ul className={styles.warningList}>{warnings.map((item) => <li key={item}>{item}</li>)}</ul>
                <Text>缺失附件依据窗口内邮件引用检查全量当前文件，与文件上传时间无关。</Text></>} />
          ) : <Alert type="success" showIcon message="本次统计未发现数据质量异常" />}
          <div className={styles.kpis}>
            <Card size="small"><Statistic title="上传文件" value={data.summary.fileCount} suffix="个" /></Card>
            <Card size="small"><Statistic title="上传文件总大小" value={formatResourceBytes(data.summary.totalBytes)} /></Card>
            <Card size="small"><Statistic title="模拟发送记录" value={data.summary.emailCount} suffix="条" /></Card>
            <Card size="small"><Statistic title="收件人数" value={data.summary.recipientCount} suffix="人" /></Card>
            <Card size="small"><Statistic title="附件引用" value={data.summary.attachmentReferences} suffix="次" /></Card>
          </div>
          {data.summary.fileCount === 0 && data.summary.emailCount === 0 && (
            <Card><Empty description="所选时间窗口暂无文件上传或模拟发送记录，可切换时间窗口查看。" /></Card>
          )}
          <div className={styles.charts}>
            <Card title="上传与模拟邮件数量趋势" className={styles.trendCard}>
              <div className={styles.chartBody}>
                {hasTrend ? <EChartsWrapper option={trendOption} height="100%" className={styles.chart} />
                  : <Empty description="此窗口暂无趋势数据" />}
              </div>
            </Card>
            <Card title="文件类型分布">
              <div className={styles.chartBody}>
                {data.fileTypes.some((item) => item.count > 0)
                  ? <EChartsWrapper option={typeOption} height="100%" className={styles.chart} />
                  : <Empty description="此窗口暂无文件类型数据" />}
              </div>
            </Card>
          </div>
          <div className={styles.details}>
            <Card title="文件类型明细">
              <Table size="small" rowKey="name" dataSource={data.fileTypes} pagination={false}
                locale={{ emptyText: '暂无文件类型数据' }} columns={[
                  { title: '类型', dataIndex: 'name' },
                  { title: '文件数量', dataIndex: 'count', align: 'right' },
                  { title: '总大小', dataIndex: 'totalBytes', align: 'right', render: formatResourceBytes },
                ]} />
            </Card>
            <Card title="收件人排名" extra={<Text type="secondary">模拟记录引用次数</Text>}>
              {data.topRecipients.length > 0 && (
                <div className={styles.chartBody}>
                  <EChartsWrapper option={recipientOption} height="100%" className={styles.chart} />
                </div>
              )}
              <Table size="small" rowKey="name" dataSource={data.topRecipients} pagination={false}
                locale={{ emptyText: '暂无收件人数据' }} columns={[
                  { title: '排名', key: 'rank', width: 60, render: (_: unknown, __: unknown, index: number) => index + 1 },
                  { title: '收件人', dataIndex: 'name', render: (name: string) => <span className={styles.recipient}>{name}</span> },
                  { title: '引用次数', dataIndex: 'count', align: 'right', width: 90 },
                ]} />
            </Card>
          </div>
          <Card title="统计口径说明" size="small">
            <ul className={styles.notes}>
              <li>文件和邮件按 createdAt 纳入统计窗口；无效创建时间不会被当作窗口内记录。</li>
              <li>缺失附件指窗口内邮件所引用的当前不可用文件，文件可能在窗口外上传。</li>
              {data.notes.map((note, index) => <li key={`${index}-${note}`}>{note}</li>)}
            </ul>
          </Card>
        </>
      ) : <Card><Empty description="暂无统计结果"><Button onClick={retry}>重新加载</Button></Empty></Card>}
    </div>
  );
};

export default Analytics;
