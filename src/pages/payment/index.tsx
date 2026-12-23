import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button, Tag, Space, Input, Select, Modal, message, Row, Col, Card, Drawer, Descriptions, Spin, Alert,
} from 'antd';
import {
  EyeOutlined,
  DollarOutlined,
  RiseOutlined,
  ClockCircleOutlined,
  RollbackOutlined,
  PayCircleOutlined,
  AccountBookOutlined,
} from '@ant-design/icons';
import type { EChartsOption } from 'echarts';
import { SearchTable, StatCard, FlowSteps, EChartsWrapper } from '@/components/common';
import type { FlowStep } from '@/components/common';
import { usePermission } from '@/hooks';
import { paymentApi } from '@/services/api';
import { PAYMENT_STATUS_MAP, PAYMENT_METHOD_MAP, formatMoney } from '@/config/business';
import type { TableQueryParams, PaginatedData, PaymentRecord } from '@/types';
import pageStyles from '@/assets/styles/pages.module.less';

interface ChannelStat {
  key: string;
  name: string;
  count: number;
  amount: number;
}

interface PaymentStats {
  totalCount: number;
  successCount: number;
  successAmount: number;
  todayAmount: number;
  todayCount: number;
  successRate: number;
  pendingCount: number;
  failedCount: number;
  refundedAmount: number;
  statusCounts: Record<string, number>;
  channelStats: ChannelStat[];
}

const CHANNEL_COLORS: Record<string, string> = {
  wechat: '#07c160',
  alipay: '#1677ff',
  unionpay: '#fa541c',
  balance: '#722ed1',
};

const PaymentManagement: React.FC = () => {
  const { can } = usePermission();
  const canWrite = can('payment:write');
  const refreshRef = useRef<(() => void) | null>(null);

  const [stats, setStats] = useState<PaymentStats | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detail, setDetail] = useState<PaymentRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const res = await paymentApi.getStats();
      if (res.success && res.data) setStats(res.data as PaymentStats);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const fetchData = useCallback(
    async (params: TableQueryParams): Promise<PaginatedData<PaymentRecord>> => {
      const res = await paymentApi.getList(params);
      if (res.success && res.data) return res.data as PaginatedData<PaymentRecord>;
      return { list: [], total: 0, current: 1, pageSize: 20 };
    },
    []
  );

  const openDetail = useCallback(async (record: PaymentRecord) => {
    setDetail(record);
    setDrawerOpen(true);
    setDetailLoading(true);
    try {
      const res = await paymentApi.getDetail(record.id);
      if (res.success && res.data) setDetail(res.data as PaymentRecord);
    } catch {
      // ignore
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    loadStats();
    refreshRef.current?.();
    if (detail && drawerOpen) {
      try {
        const res = await paymentApi.getDetail(detail.id);
        if (res.success && res.data) setDetail(res.data as PaymentRecord);
      } catch {
        // ignore
      }
    }
  }, [loadStats, detail, drawerOpen]);

  const doTransition = useCallback(
    async (record: PaymentRecord, action: string, okText: string) => {
      try {
        const res = await paymentApi.transition(record.id, { action });
        if (res.success) {
          message.success(res.message || okText);
          await refreshAll();
        } else {
          message.error(res.message || '操作失败');
        }
      } catch {
        message.error('操作失败，请稍后重试');
      }
    },
    [refreshAll]
  );

  const confirmAction = useCallback(
    (record: PaymentRecord, action: string, title: string, content: string, danger = false) => {
      Modal.confirm({
        title,
        content,
        okText: title,
        cancelText: '取消',
        okButtonProps: danger ? { danger: true } : undefined,
        onOk: () => doTransition(record, action, title),
      });
    },
    [doTransition]
  );

  const renderActions = (record: PaymentRecord, includeDetail = true) => (
    <Space size={[2, 2]} wrap>
      {includeDetail && (
        <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openDetail(record)}>
          详情
        </Button>
      )}
      {canWrite && record.status === 'pending' && (
        <>
          <Button
            type="link"
            size="small"
            onClick={() =>
              confirmAction(record, 'confirm', '确认收款', `确认流水 ${record.paymentNo} 已到账 ${formatMoney(record.amount)}？`)
            }
          >
            确认收款
          </Button>
          <Button
            type="link"
            size="small"
            danger
            onClick={() =>
              confirmAction(record, 'fail', '标记失败', `确认将流水 ${record.paymentNo} 标记为支付失败？`)
            }
          >
            标记失败
          </Button>
          <Button
            type="link"
            size="small"
            danger
            onClick={() =>
              confirmAction(record, 'close', '关闭交易', `确认关闭流水 ${record.paymentNo}？关联待付款订单将被取消。`, true)
            }
          >
            关闭
          </Button>
        </>
      )}
      {canWrite && record.status === 'failed' && (
        <Button
          type="link"
          size="small"
          onClick={() =>
            confirmAction(record, 'retry', '重新发起支付', `确认将流水 ${record.paymentNo} 重新置为待支付？`)
          }
        >
          重新发起
        </Button>
      )}
      {canWrite && record.status === 'success' && (
        <Button
          type="link"
          size="small"
          danger
          onClick={() =>
            confirmAction(
              record,
              'refund',
              '标记退款',
              `确认对流水 ${record.paymentNo} 执行退款 ${formatMoney(record.amount)}？关联订单状态将同步为已退款。`,
              true
            )
          }
        >
          退款
        </Button>
      )}
    </Space>
  );

  const columns = useMemo(
    () => [
      {
        title: '支付流水号',
        dataIndex: 'paymentNo',
        width: 190,
        fixed: 'left' as const,
        render: (v: string, record: PaymentRecord) => <a onClick={() => openDetail(record)}>{v}</a>,
      },
      { title: '订单号', dataIndex: 'orderNo', width: 180 },
      { title: '客户', dataIndex: 'customerName', width: 100 },
      {
        title: '支付金额',
        dataIndex: 'amount',
        width: 120,
        render: (v: number) => <span className={pageStyles.money}>{formatMoney(v)}</span>,
      },
      {
        title: '支付渠道',
        dataIndex: 'channel',
        width: 100,
        render: (v: string) => (
          <Tag color={PAYMENT_METHOD_MAP[v]?.color}>{PAYMENT_METHOD_MAP[v]?.text || v}</Tag>
        ),
      },
      {
        title: '第三方交易号',
        dataIndex: 'tradeNo',
        width: 190,
        render: (v: string) => v || <span className={pageStyles.subText}>-</span>,
      },
      {
        title: '状态',
        dataIndex: 'status',
        width: 90,
        render: (status: string) => (
          <Tag color={PAYMENT_STATUS_MAP[status]?.color}>{PAYMENT_STATUS_MAP[status]?.text || status}</Tag>
        ),
      },
      {
        title: '支付时间',
        dataIndex: 'paidAt',
        width: 160,
        render: (v?: string) => v || <span className={pageStyles.subText}>未支付</span>,
      },
      { title: '创建时间', dataIndex: 'createdAt', width: 160 },
      {
        title: '操作',
        key: 'action',
        width: 240,
        fixed: 'right' as const,
        render: (_: unknown, record: PaymentRecord) => renderActions(record),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canWrite, openDetail, confirmAction]
  );

  const searchFields = [
    { name: 'paymentNo', label: '流水号', render: <Input placeholder="请输入支付流水号" allowClear />, span: 6 },
    { name: 'orderNo', label: '订单号', render: <Input placeholder="请输入订单号" allowClear />, span: 6 },
    { name: 'customerName', label: '客户名', render: <Input placeholder="请输入客户名" allowClear />, span: 6 },
    {
      name: 'channel',
      label: '支付渠道',
      span: 6,
      render: (
        <Select placeholder="全部渠道" allowClear style={{ width: '100%' }}>
          {Object.entries(PAYMENT_METHOD_MAP).map(([key, meta]) => (
            <Select.Option key={key} value={key}>{meta.text}</Select.Option>
          ))}
        </Select>
      ),
    },
    {
      name: 'status',
      label: '支付状态',
      span: 6,
      render: (
        <Select placeholder="全部状态" allowClear style={{ width: '100%' }}>
          {Object.entries(PAYMENT_STATUS_MAP).map(([key, meta]) => (
            <Select.Option key={key} value={key}>{meta.text}</Select.Option>
          ))}
        </Select>
      ),
    },
  ];

  const channelStats = stats?.channelStats || [];

  const channelPieOption: EChartsOption = useMemo(
    () => ({
      tooltip: { trigger: 'item', formatter: '{b}: {c} 笔 ({d}%)' },
      legend: { bottom: 0 },
      series: [
        {
          name: '支付渠道',
          type: 'pie',
          radius: ['42%', '68%'],
          center: ['50%', '45%'],
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          data: channelStats.map((item) => ({
            name: item.name,
            value: item.count,
            itemStyle: { color: CHANNEL_COLORS[item.key] || '#1890ff' },
          })),
        },
      ],
    }),
    [channelStats]
  );

  const channelBarOption: EChartsOption = useMemo(
    () => ({
      tooltip: { trigger: 'axis', renderMode: 'richText', formatter: (params: any) => {
        const item = Array.isArray(params) ? params[0] : params;
        return `${item.name}\n交易金额：${formatMoney(item.value)}`;
      } },
      grid: { left: '3%', right: '4%', bottom: '3%', top: 20, containLabel: true },
      xAxis: { type: 'category', data: channelStats.map((c) => c.name) },
      yAxis: { type: 'value', name: '金额(元)' },
      series: [
        {
          type: 'bar',
          barMaxWidth: 46,
          data: channelStats.map((c) => ({
            value: c.amount,
            itemStyle: { color: CHANNEL_COLORS[c.key] || '#1890ff', borderRadius: [6, 6, 0, 0] },
          })),
        },
      ],
    }),
    [channelStats]
  );

  const detailSteps: FlowStep[] = useMemo(() => {
    if (!detail) return [];
    if (detail.status === 'failed' || detail.status === 'closed') {
      return [
        { key: 'pending', label: '创建支付单', desc: '等待买家支付' },
        { key: detail.status, label: detail.status === 'failed' ? '支付失败' : '交易关闭', desc: '支付流程已终止' },
      ];
    }
    return [
      { key: 'pending', label: '创建支付单', desc: '等待买家支付' },
      { key: 'success', label: '支付成功', desc: '资金已到账' },
      { key: 'refunded', label: '已退款', desc: '款项已退回买家' },
    ];
  }, [detail]);

  return (
    <>
      <Row gutter={[16, 16]} className={pageStyles.statsRow}>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="今日交易额" value={stats?.todayAmount ?? 0} precision={2} prefix="¥" icon={<DollarOutlined />} color="#52c41a" footer={`今日 ${stats?.todayCount ?? 0} 笔`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="累计交易额" value={stats?.successAmount ?? 0} precision={2} prefix="¥" icon={<AccountBookOutlined />} color="#1890ff" footer={`成功 ${stats?.successCount ?? 0} 笔`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="支付成功率" value={stats?.successRate ?? 0} suffix="%" icon={<RiseOutlined />} color="#13c2c2" footer={`共 ${stats?.totalCount ?? 0} 笔流水`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="待处理流水" value={stats?.pendingCount ?? 0} suffix="笔" icon={<ClockCircleOutlined />} color="#faad14" footer={`失败 ${stats?.failedCount ?? 0} 笔`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="已退款金额" value={stats?.refundedAmount ?? 0} precision={2} prefix="¥" icon={<RollbackOutlined />} color="#722ed1" footer="原路退回买家" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="支付流水总数" value={stats?.totalCount ?? 0} suffix="笔" icon={<PayCircleOutlined />} color="#1677ff" footer="含全部支付状态" />
        </Col>
      </Row>

      <Row gutter={[16, 16]} className={pageStyles.sectionCard}>
        <Col xs={24} lg={10}>
          <Card title="支付渠道占比" size="small">
            <EChartsWrapper option={channelPieOption} height={240} />
          </Card>
        </Col>
        <Col xs={24} lg={14}>
          <Card title="各渠道交易金额" size="small">
            <EChartsWrapper option={channelBarOption} height={240} />
          </Card>
        </Col>
      </Row>

      <SearchTable<PaymentRecord>
        fetchData={fetchData}
        columns={columns}
        searchFields={searchFields}
        showAddButton={false}
        showBatchDelete={false}
        refreshRef={refreshRef}
        scroll={{ x: 1600 }}
      />

      <Drawer title="支付流水详情" open={drawerOpen} onClose={() => setDrawerOpen(false)} width={760}>
        {!detail ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '80px 0' }}>
            <Spin spinning={detailLoading} />
          </div>
        ) : (
          <Spin spinning={detailLoading}>
            <div className={pageStyles.drawerHeader}>
              <div>
                <div className={pageStyles.drawerOrderNo}>{detail.paymentNo}</div>
                <div className={pageStyles.subText}>创建于 {detail.createdAt}</div>
              </div>
              <Space align="center">
                <span className={pageStyles.money} style={{ fontSize: 22 }}>{formatMoney(detail.amount)}</span>
                <Tag color={PAYMENT_STATUS_MAP[detail.status]?.color}>
                  {PAYMENT_STATUS_MAP[detail.status]?.text || detail.status}
                </Tag>
              </Space>
            </div>

            {detail.status === 'failed' && (
              <Alert type="error" showIcon message="支付失败" description={detail.remark || '买家支付未成功，可重新发起支付。'} className={pageStyles.alertBox} />
            )}
            {detail.status === 'closed' && (
              <Alert type="warning" showIcon message="交易已关闭" description="支付流水已关闭，关联待付款订单已取消。" className={pageStyles.alertBox} />
            )}

            <FlowSteps
              steps={detailSteps}
              currentKey={detail.status}
              errorKeys={['failed', 'closed']}
              extra={canWrite ? renderActions(detail, false) : null}
              extraHint="支付状态变更将同步关联订单"
            />

            <div className={pageStyles.detailTitle}>流水信息</div>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="支付流水号">{detail.paymentNo}</Descriptions.Item>
              <Descriptions.Item label="关联订单">{detail.orderNo}</Descriptions.Item>
              <Descriptions.Item label="客户名称">{detail.customerName}</Descriptions.Item>
              <Descriptions.Item label="支付渠道">
                <Tag color={PAYMENT_METHOD_MAP[detail.channel]?.color}>
                  {PAYMENT_METHOD_MAP[detail.channel]?.text || detail.channel}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="支付金额">
                <span className={pageStyles.money}>{formatMoney(detail.amount)}</span>
              </Descriptions.Item>
              <Descriptions.Item label="第三方交易号">{detail.tradeNo || '-'}</Descriptions.Item>
              <Descriptions.Item label="支付时间">{detail.paidAt || '-'}</Descriptions.Item>
              <Descriptions.Item label="备注">{detail.remark || '无'}</Descriptions.Item>
            </Descriptions>
          </Spin>
        )}
      </Drawer>
    </>
  );
};

export default PaymentManagement;
