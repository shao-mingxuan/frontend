import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button, Tag, Space, Input, Select, Modal, message, Row, Col, Drawer, Descriptions, Timeline, Empty, Spin, Alert,
} from 'antd';
import {
  EyeOutlined,
  InboxOutlined,
  TruckOutlined,
  EnvironmentOutlined,
  SendOutlined,
  CheckCircleOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { SearchTable, StatCard, FlowSteps } from '@/components/common';
import { usePermission } from '@/hooks';
import { logisticsApi } from '@/services/api';
import { SHIPMENT_STATUS_MAP, SHIPMENT_FLOW, EXPRESS_COMPANIES } from '@/config/business';
import type { TableQueryParams, PaginatedData, ShipmentRecord } from '@/types';
import pageStyles from '@/assets/styles/pages.module.less';

interface LogisticsStats {
  total: number;
  pendingPickup: number;
  inTransit: number;
  delivering: number;
  signed: number;
  exception: number;
}

interface ActionDef {
  action: string;
  label: string;
  nextText: string;
  primary?: boolean;
}

const NEXT_ACTIONS: Record<string, ActionDef[]> = {
  pending_pickup: [{ action: 'pickup', label: '揽收', nextText: '已揽收', primary: true }],
  picked_up: [{ action: 'transit', label: '发运', nextText: '运输中', primary: true }],
  in_transit: [{ action: 'deliver', label: '派送', nextText: '派送中', primary: true }],
  delivering: [{ action: 'sign', label: '签收', nextText: '已签收', primary: true }],
  exception: [
    { action: 'resume', label: '恢复运输', nextText: '运输中', primary: true },
    { action: 'sign', label: '签收', nextText: '已签收' },
  ],
  signed: [],
};

const LogisticsManagement: React.FC = () => {
  const { can } = usePermission();
  const canWrite = can('logistics:write');
  const refreshRef = useRef<(() => void) | null>(null);

  const [stats, setStats] = useState<LogisticsStats | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<ShipmentRecord | null>(null);

  const loadStats = useCallback(async () => {
    try {
      const res = await logisticsApi.getStats();
      if (res.success && res.data) setStats(res.data as LogisticsStats);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const fetchData = useCallback(
    async (params: TableQueryParams): Promise<PaginatedData<ShipmentRecord>> => {
      const res = await logisticsApi.getList(params);
      if (res.success && res.data) return res.data as PaginatedData<ShipmentRecord>;
      return { list: [], total: 0, current: 1, pageSize: 20 };
    },
    []
  );

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    try {
      const res = await logisticsApi.getDetail(id);
      if (res.success && res.data) setDetail(res.data as ShipmentRecord);
    } catch {
      // ignore
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openDetail = useCallback(
    (record: ShipmentRecord) => {
      setDetail(record);
      setDrawerOpen(true);
      loadDetail(record.id);
    },
    [loadDetail]
  );

  const refreshAll = useCallback(
    (record?: ShipmentRecord) => {
      loadStats();
      refreshRef.current?.();
      if (record && drawerOpen) loadDetail(record.id);
    },
    [loadStats, drawerOpen, loadDetail]
  );

  const doTransition = useCallback(
    async (record: ShipmentRecord, action: string, nextText: string) => {
      try {
        const res = await logisticsApi.transition(record.id, { action });
        if (res.success) {
          message.success(res.message || `运单已更新为${nextText}`);
          refreshAll(record);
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
    (record: ShipmentRecord, def: ActionDef) => {
      Modal.confirm({
        title: `确认${def.label}`,
        content: `确认将运单 ${record.logisticsNo}（${record.company}）更新为「${def.nextText}」？`,
        okText: `确认${def.label}`,
        cancelText: '取消',
        okButtonProps: def.action === 'exception' ? { danger: true } : undefined,
        onOk: () => doTransition(record, def.action, def.nextText),
      });
    },
    [doTransition]
  );

  const renderActions = (record: ShipmentRecord, includeDetail = true) => {
    const actions = NEXT_ACTIONS[record.status] || [];
    const canException = ['pending_pickup', 'picked_up', 'in_transit', 'delivering'].includes(record.status);
    return (
      <Space size={[2, 2]} wrap>
        {includeDetail && (
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openDetail(record)}>
            详情
          </Button>
        )}
        {canWrite && actions.map((def) => (
          <Button
            key={def.action}
            type="link"
            size="small"
            danger={def.action === 'sign' && record.status === 'exception' ? false : undefined}
            onClick={() => confirmAction(record, def)}
          >
            {def.label}
          </Button>
        ))}
        {canWrite && canException && (
          <Button
            type="link"
            size="small"
            danger
            onClick={() => confirmAction(record, { action: 'exception', label: '标记异常', nextText: '运输异常' })}
          >
            标记异常
          </Button>
        )}
      </Space>
    );
  };

  const columns = useMemo(
    () => [
      {
        title: '运单号',
        dataIndex: 'logisticsNo',
        width: 190,
        fixed: 'left' as const,
        render: (v: string, record: ShipmentRecord) => <a onClick={() => openDetail(record)}>{v}</a>,
      },
      { title: '物流公司', dataIndex: 'company', width: 110 },
      {
        title: '关联订单',
        dataIndex: 'orderNo',
        width: 180,
      },
      {
        title: '收货人',
        dataIndex: 'receiverName',
        width: 150,
        render: (name: string, record: ShipmentRecord) => (
          <div>
            <div>{name}</div>
            <div className={pageStyles.subText}>{record.receiverPhone}</div>
          </div>
        ),
      },
      {
        title: '收货地址',
        dataIndex: 'address',
        width: 220,
        ellipsis: true,
      },
      {
        title: '状态',
        dataIndex: 'status',
        width: 100,
        render: (status: string) => (
          <Tag color={SHIPMENT_STATUS_MAP[status]?.color}>{SHIPMENT_STATUS_MAP[status]?.text || status}</Tag>
        ),
      },
      {
        title: '最新轨迹',
        key: 'latest',
        width: 240,
        render: (_: unknown, record: ShipmentRecord) => {
          const last = record.events?.[record.events.length - 1];
          return last ? (
            <div>
              <div style={{ maxWidth: 230, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {last.description}
              </div>
              <div className={pageStyles.subText}>{last.time}</div>
            </div>
          ) : '-';
        },
      },
      { title: '更新时间', dataIndex: 'updatedAt', width: 160 },
      {
        title: '操作',
        key: 'action',
        width: 250,
        fixed: 'right' as const,
        render: (_: unknown, record: ShipmentRecord) => renderActions(record),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canWrite, openDetail, confirmAction]
  );

  const searchFields = [
    { name: 'logisticsNo', label: '运单号', render: <Input placeholder="请输入运单号" allowClear />, span: 6 },
    { name: 'orderNo', label: '订单号', render: <Input placeholder="请输入订单号" allowClear />, span: 6 },
    {
      name: 'company',
      label: '物流公司',
      span: 6,
      render: (
        <Select placeholder="全部物流" allowClear style={{ width: '100%' }}>
          {EXPRESS_COMPANIES.map((c) => (
            <Select.Option key={c} value={c}>{c}</Select.Option>
          ))}
        </Select>
      ),
    },
    {
      name: 'status',
      label: '物流状态',
      span: 6,
      render: (
        <Select placeholder="全部状态" allowClear style={{ width: '100%' }}>
          {Object.entries(SHIPMENT_STATUS_MAP).map(([key, meta]) => (
            <Select.Option key={key} value={key}>{meta.text}</Select.Option>
          ))}
        </Select>
      ),
    },
  ];

  const detailIsException = detail?.status === 'exception';
  const flowCurrent = detailIsException ? 'in_transit' : detail?.status || 'pending_pickup';
  const flowError = detailIsException ? ['in_transit'] : [];

  return (
    <>
      <Row gutter={[16, 16]} className={pageStyles.statsRow}>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="运单总数" value={stats?.total ?? 0} suffix="单" icon={<TruckOutlined />} color="#1890ff" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="待揽收" value={stats?.pendingPickup ?? 0} suffix="单" icon={<InboxOutlined />} color="#8c8c8c" footer="等待快递上门揽件" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="运输中" value={stats?.inTransit ?? 0} suffix="单" icon={<SendOutlined />} color="#13c2c2" footer="含已揽收与干线运输" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="派送中" value={stats?.delivering ?? 0} suffix="单" icon={<EnvironmentOutlined />} color="#1677ff" footer="快递员正在派送" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="已签收" value={stats?.signed ?? 0} suffix="单" icon={<CheckCircleOutlined />} color="#52c41a" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="运输异常" value={stats?.exception ?? 0} suffix="单" icon={<WarningOutlined />} color="#ff4d4f" footer="需及时跟进处理" />
        </Col>
      </Row>

      <SearchTable<ShipmentRecord>
        fetchData={fetchData}
        columns={columns}
        searchFields={searchFields}
        showAddButton={false}
        showBatchDelete={false}
        refreshRef={refreshRef}
        scroll={{ x: 1650 }}
      />

      <Drawer
        title="运单详情"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={820}
      >
        {!detail ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '80px 0' }}>
            <Spin spinning={detailLoading} />
          </div>
        ) : (
          <Spin spinning={detailLoading}>
            <div className={pageStyles.drawerHeader}>
              <div>
                <div className={pageStyles.drawerOrderNo}>{detail.logisticsNo}</div>
                <div className={pageStyles.subText}>{detail.company} · 创建于 {detail.createdAt}</div>
              </div>
              <Tag color={SHIPMENT_STATUS_MAP[detail.status]?.color} style={{ fontSize: 14, padding: '2px 10px' }}>
                {SHIPMENT_STATUS_MAP[detail.status]?.text || detail.status}
              </Tag>
            </div>

            {detailIsException && (
              <Alert
                type="error"
                showIcon
                message="运输异常"
                description="包裹在运输途中出现异常，请尽快联系快递公司核实，处理完成后可恢复运输或直接签收。"
                className={pageStyles.alertBox}
              />
            )}

            <FlowSteps
              steps={SHIPMENT_FLOW}
              currentKey={flowCurrent}
              errorKeys={flowError}
              extra={canWrite ? renderActions(detail, false) : null}
              extraHint={`预计送达时间：${detail.expectedAt || '-'}`}
            />

            <div className={pageStyles.detailTitle}>收件信息</div>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="收货人">{detail.receiverName}</Descriptions.Item>
              <Descriptions.Item label="联系电话">{detail.receiverPhone}</Descriptions.Item>
              <Descriptions.Item label="收货地址" span={2}>{detail.address}</Descriptions.Item>
              <Descriptions.Item label="关联订单">{detail.orderNo}</Descriptions.Item>
              <Descriptions.Item label="物流公司">{detail.company}（{detail.companyCode}）</Descriptions.Item>
            </Descriptions>

            <div className={pageStyles.detailTitle}>物流轨迹</div>
            {detail.events && detail.events.length > 0 ? (
              <Timeline
                items={[...detail.events].reverse().map((ev, idx) => ({
                  color: idx === 0 ? (detailIsException ? 'red' : 'blue') : 'gray',
                  children: (
                    <div>
                      <div style={{ fontWeight: idx === 0 ? 600 : 400 }}>{ev.description}</div>
                      <div className={pageStyles.subText} style={{ marginTop: 2 }}>
                        {ev.time} · {ev.location}
                      </div>
                    </div>
                  ),
                }))}
              />
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无物流轨迹" />
            )}
          </Spin>
        )}
      </Drawer>
    </>
  );
};

export default LogisticsManagement;
