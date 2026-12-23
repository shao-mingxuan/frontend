import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button, Tag, Space, Input, Select, Modal, Form, message, Row, Col, Drawer, Descriptions, Timeline, Spin, Alert, Empty,
} from 'antd';
import {
  EyeOutlined,
  RollbackOutlined,
  ClockCircleOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import { SearchTable, StatCard, FlowSteps } from '@/components/common';
import type { FlowStep } from '@/components/common';
import { usePermission } from '@/hooks';
import { refundApi } from '@/services/api';
import { REFUND_STATUS_MAP, REFUND_TYPE_MAP, REFUND_FLOW, ORDER_STATUS_MAP, formatMoney } from '@/config/business';
import type { TableQueryParams, PaginatedData, RefundRecord } from '@/types';
import pageStyles from '@/assets/styles/pages.module.less';

interface RefundStats {
  total: number;
  pendingReview: number;
  refunding: number;
  refunded: number;
  rejected: number;
  cancelled: number;
  todayCount: number;
  refundedAmount: number;
  pendingAmount: number;
  refundRate: number;
}

const { TextArea } = Input;

const RefundManagement: React.FC = () => {
  const { can } = usePermission();
  const canWrite = can('refund:write');
  const refreshRef = useRef<(() => void) | null>(null);

  const [stats, setStats] = useState<RefundStats | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detail, setDetail] = useState<RefundRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<RefundRecord | null>(null);
  const [rejectForm] = Form.useForm();

  const loadStats = useCallback(async () => {
    try {
      const res = await refundApi.getStats();
      if (res.success && res.data) setStats(res.data as RefundStats);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const fetchData = useCallback(
    async (params: TableQueryParams): Promise<PaginatedData<RefundRecord>> => {
      const res = await refundApi.getList(params);
      if (res.success && res.data) return res.data as PaginatedData<RefundRecord>;
      return { list: [], total: 0, current: 1, pageSize: 20 };
    },
    []
  );

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    try {
      const res = await refundApi.getDetail(id);
      if (res.success && res.data) setDetail(res.data as RefundRecord);
    } catch {
      // ignore
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openDetail = useCallback(
    (record: RefundRecord) => {
      setDetail(record);
      setDrawerOpen(true);
      loadDetail(record.id);
    },
    [loadDetail]
  );

  const refreshAll = useCallback(
    (record?: RefundRecord) => {
      loadStats();
      refreshRef.current?.();
      if (record && drawerOpen) loadDetail(record.id);
    },
    [loadStats, drawerOpen, loadDetail]
  );

  const doTransition = useCallback(
    async (record: RefundRecord, payload: { action: string; rejectReason?: string }) => {
      try {
        const res = await refundApi.transition(record.id, payload);
        if (res.success) {
          message.success(res.message || '操作成功');
          refreshAll(record);
          return true;
        }
        message.error(res.message || '操作失败');
      } catch {
        message.error('操作失败，请稍后重试');
      }
      return false;
    },
    [refreshAll]
  );

  const confirmAction = useCallback(
    (record: RefundRecord, action: string, title: string, content: string, danger = false) => {
      Modal.confirm({
        title,
        content,
        okText: title,
        cancelText: '取消',
        okButtonProps: danger ? { danger: true } : undefined,
        onOk: () => doTransition(record, { action }),
      });
    },
    [doTransition]
  );

  const openReject = useCallback(
    (record: RefundRecord) => {
      setRejectTarget(record);
      rejectForm.setFieldsValue({ rejectReason: '' });
      setRejectOpen(true);
    },
    [rejectForm]
  );

  const handleRejectSubmit = async () => {
    if (!rejectTarget) return;
    try {
      const values = await rejectForm.validateFields();
      const ok = await doTransition(rejectTarget, { action: 'reject', rejectReason: values.rejectReason });
      if (ok) setRejectOpen(false);
    } catch {
      // validation
    }
  };

  const renderActions = (record: RefundRecord, includeDetail = true) => (
    <Space size={[2, 2]} wrap>
      {includeDetail && (
        <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openDetail(record)}>
          详情
        </Button>
      )}
      {canWrite && record.status === 'pending_review' && (
        <>
          <Button
            type="link"
            size="small"
            onClick={() =>
              confirmAction(
                record,
                'approve',
                '同意退款',
                `确认同意退款单 ${record.refundNo}？同意后进入退款处理，需打款后完成退款。`
              )
            }
          >
            同意
          </Button>
          <Button type="link" size="small" danger onClick={() => openReject(record)}>
            拒绝
          </Button>
          <Button
            type="link"
            size="small"
            onClick={() =>
              confirmAction(record, 'cancel', '撤销申请', `确认撤销退款单 ${record.refundNo}？订单将恢复正常状态。`)
            }
          >
            撤销
          </Button>
        </>
      )}
      {canWrite && record.status === 'refunding' && (
        <Button
          type="link"
          size="small"
          onClick={() =>
            confirmAction(
              record,
              'complete',
              '确认打款',
              `确认已向买家打款 ${formatMoney(record.amount)}？打款后订单状态将更新为已退款。`
            )
          }
        >
          确认打款
        </Button>
      )}
    </Space>
  );

  const columns = useMemo(
    () => [
      {
        title: '退款单号',
        dataIndex: 'refundNo',
        width: 180,
        fixed: 'left' as const,
        render: (v: string, record: RefundRecord) => <a onClick={() => openDetail(record)}>{v}</a>,
      },
      { title: '订单号', dataIndex: 'orderNo', width: 180 },
      { title: '客户', dataIndex: 'customerName', width: 100 },
      {
        title: '退款类型',
        dataIndex: 'type',
        width: 100,
        render: (v: string) => (
          <Tag color={REFUND_TYPE_MAP[v]?.color}>{REFUND_TYPE_MAP[v]?.text || v}</Tag>
        ),
      },
      {
        title: '退款金额',
        dataIndex: 'amount',
        width: 120,
        render: (v: number) => <span className={pageStyles.money}>{formatMoney(v)}</span>,
      },
      {
        title: '退款原因',
        dataIndex: 'reason',
        width: 160,
        ellipsis: true,
      },
      {
        title: '状态',
        dataIndex: 'status',
        width: 90,
        render: (status: string) => (
          <Tag color={REFUND_STATUS_MAP[status]?.color}>{REFUND_STATUS_MAP[status]?.text || status}</Tag>
        ),
      },
      { title: '申请时间', dataIndex: 'createdAt', width: 160 },
      {
        title: '审核人',
        dataIndex: 'reviewer',
        width: 90,
        render: (v?: string) => v || <span className={pageStyles.subText}>-</span>,
      },
      {
        title: '操作',
        key: 'action',
        width: 210,
        fixed: 'right' as const,
        render: (_: unknown, record: RefundRecord) => renderActions(record),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canWrite, openDetail, confirmAction, openReject]
  );

  const searchFields = [
    { name: 'refundNo', label: '退款单号', render: <Input placeholder="请输入退款单号" allowClear />, span: 6 },
    { name: 'orderNo', label: '订单号', render: <Input placeholder="请输入订单号" allowClear />, span: 6 },
    { name: 'customerName', label: '客户名', render: <Input placeholder="请输入客户名" allowClear />, span: 6 },
    {
      name: 'type',
      label: '退款类型',
      span: 6,
      render: (
        <Select placeholder="全部类型" allowClear style={{ width: '100%' }}>
          {Object.entries(REFUND_TYPE_MAP).map(([key, meta]) => (
            <Select.Option key={key} value={key}>{meta.text}</Select.Option>
          ))}
        </Select>
      ),
    },
    {
      name: 'status',
      label: '退款状态',
      span: 6,
      render: (
        <Select placeholder="全部状态" allowClear style={{ width: '100%' }}>
          {Object.entries(REFUND_STATUS_MAP).map(([key, meta]) => (
            <Select.Option key={key} value={key}>{meta.text}</Select.Option>
          ))}
        </Select>
      ),
    },
  ];

  const detailSteps: FlowStep[] = useMemo(() => {
    if (!detail) return REFUND_FLOW;
    if (detail.status === 'rejected' || detail.status === 'cancelled') {
      return [
        { key: 'pending_review', label: '提交申请', desc: '买家发起退款' },
        {
          key: detail.status,
          label: detail.status === 'rejected' ? '审核拒绝' : '买家撤销',
          desc: detail.status === 'rejected' ? detail.rejectReason || '不符合退款条件' : '申请人主动撤销',
        },
      ];
    }
    return REFUND_FLOW;
  }, [detail]);

  const relatedOrder = detail?.order as Record<string, unknown> | undefined;

  return (
    <>
      <Row gutter={[16, 16]} className={pageStyles.statsRow}>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="退款单总数" value={stats?.total ?? 0} suffix="单" icon={<RollbackOutlined />} color="#1890ff" footer={`今日新增 ${stats?.todayCount ?? 0} 单`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="待审核" value={stats?.pendingReview ?? 0} suffix="单" icon={<ClockCircleOutlined />} color="#faad14" footer={`待处理金额 ${formatMoney(stats?.pendingAmount ?? 0, 0)}`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="退款处理中" value={stats?.refunding ?? 0} suffix="单" icon={<SyncOutlined />} color="#1677ff" footer="审核通过待打款" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="已退款" value={stats?.refunded ?? 0} suffix="单" icon={<CheckCircleOutlined />} color="#52c41a" footer={`退款率 ${stats?.refundRate ?? 0}%`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="已拒绝 / 撤销" value={(stats?.rejected ?? 0) + (stats?.cancelled ?? 0)} suffix="单" icon={<CloseCircleOutlined />} color="#8c8c8c" footer={`拒绝 ${stats?.rejected ?? 0} · 撤销 ${stats?.cancelled ?? 0}`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="累计退款金额" value={stats?.refundedAmount ?? 0} precision={2} prefix="¥" icon={<DollarOutlined />} color="#722ed1" footer="已原路退回买家" />
        </Col>
      </Row>

      <SearchTable<RefundRecord>
        fetchData={fetchData}
        columns={columns}
        searchFields={searchFields}
        showAddButton={false}
        showBatchDelete={false}
        refreshRef={refreshRef}
        scroll={{ x: 1450 }}
      />

      <Drawer title="退款单详情" open={drawerOpen} onClose={() => setDrawerOpen(false)} width={800}>
        {!detail ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '80px 0' }}>
            <Spin spinning={detailLoading} />
          </div>
        ) : (
          <Spin spinning={detailLoading}>
            <div className={pageStyles.drawerHeader}>
              <div>
                <div className={pageStyles.drawerOrderNo}>{detail.refundNo}</div>
                <div className={pageStyles.subText}>申请时间 {detail.createdAt}</div>
              </div>
              <Space align="center">
                <span className={pageStyles.money} style={{ fontSize: 22 }}>{formatMoney(detail.amount)}</span>
                <Tag color={REFUND_STATUS_MAP[detail.status]?.color}>
                  {REFUND_STATUS_MAP[detail.status]?.text || detail.status}
                </Tag>
              </Space>
            </div>

            {detail.status === 'rejected' && (
              <Alert
                type="error"
                showIcon
                message="退款申请已被拒绝"
                description={detail.rejectReason || '不符合退款条件'}
                className={pageStyles.alertBox}
              />
            )}

            <FlowSteps
              steps={detailSteps}
              currentKey={detail.status}
              errorKeys={['rejected', 'cancelled']}
              extra={canWrite ? renderActions(detail, false) : null}
              extraHint={detail.reviewedAt ? `审核时间：${detail.reviewedAt} · 审核人：${detail.reviewer || '-'}` : '等待平台审核'}
            />

            <div className={pageStyles.detailTitle}>退款信息</div>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="退款单号">{detail.refundNo}</Descriptions.Item>
              <Descriptions.Item label="关联订单">{detail.orderNo}</Descriptions.Item>
              <Descriptions.Item label="客户名称">{detail.customerName}</Descriptions.Item>
              <Descriptions.Item label="退款类型">
                <Tag color={REFUND_TYPE_MAP[detail.type]?.color}>{REFUND_TYPE_MAP[detail.type]?.text || detail.type}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="退款金额">
                <span className={pageStyles.money}>{formatMoney(detail.amount)}</span>
              </Descriptions.Item>
              <Descriptions.Item label="退款原因">{detail.reason}</Descriptions.Item>
              <Descriptions.Item label="审核人">{detail.reviewer || '-'}</Descriptions.Item>
              <Descriptions.Item label="审核时间">{detail.reviewedAt || '-'}</Descriptions.Item>
              {detail.rejectReason && (
                <Descriptions.Item label="拒绝原因" span={2}>{detail.rejectReason}</Descriptions.Item>
              )}
            </Descriptions>

            {relatedOrder && (
              <>
                <div className={pageStyles.detailTitle}>关联订单</div>
                <Descriptions bordered size="small" column={2}>
                  <Descriptions.Item label="订单号">{String(relatedOrder.orderNo || detail.orderNo)}</Descriptions.Item>
                  <Descriptions.Item label="订单状态">
                    <Tag color={ORDER_STATUS_MAP[String(relatedOrder.status)]?.color}>
                      {ORDER_STATUS_MAP[String(relatedOrder.status)]?.text || String(relatedOrder.status)}
                    </Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="订单金额">{formatMoney(Number(relatedOrder.totalAmount || 0))}</Descriptions.Item>
                  <Descriptions.Item label="下单时间">{String(relatedOrder.createdAt || '-')}</Descriptions.Item>
                </Descriptions>
              </>
            )}

            <div className={pageStyles.detailTitle}>处理进度</div>
            {detail.timeline && detail.timeline.length > 0 ? (
              <Timeline
                items={[...detail.timeline].reverse().map((item, idx) => ({
                  color: item.title.includes('拒绝') ? 'red' : idx === 0 ? 'blue' : 'gray',
                  children: (
                    <div>
                      <div style={{ fontWeight: idx === 0 ? 600 : 400 }}>{item.title}</div>
                      <div className={pageStyles.subText} style={{ marginTop: 2 }}>
                        {item.time} · {item.operator || '系统'}
                      </div>
                      {item.description && (
                        <div className={pageStyles.subText} style={{ marginTop: 2 }}>{item.description}</div>
                      )}
                    </div>
                  ),
                }))}
              />
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无处理记录" />
            )}
          </Spin>
        )}
      </Drawer>

      {/* 拒绝退款弹窗 */}
      <Modal
        title={`拒绝退款${rejectTarget ? ` - ${rejectTarget.refundNo}` : ''}`}
        open={rejectOpen}
        onOk={handleRejectSubmit}
        onCancel={() => setRejectOpen(false)}
        okText="确认拒绝"
        okButtonProps={{ danger: true }}
        cancelText="取消"
        destroyOnClose
      >
        <Form form={rejectForm} layout="vertical">
          <Form.Item label="退款单信息">
            <span>
              {rejectTarget?.customerName} · {formatMoney(rejectTarget?.amount || 0)} · {rejectTarget?.reason}
            </span>
          </Form.Item>
          <Form.Item
            name="rejectReason"
            label="拒绝原因"
            rules={[{ required: true, message: '请输入拒绝原因' }]}
          >
            <TextArea rows={4} placeholder="请输入拒绝原因，将同步通知买家" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default RefundManagement;
