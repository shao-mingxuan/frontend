import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button, Tag, Space, Input, Select, Modal, Form, InputNumber, message, Popconfirm, DatePicker, Progress, Row, Col, Typography,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  TagsOutlined,
  ThunderboltOutlined,
  SendOutlined,
  CheckCircleOutlined,
  BarChartOutlined,
  PauseCircleOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { SearchTable, StatCard } from '@/components/common';
import { usePermission } from '@/hooks';
import { couponApi } from '@/services/api';
import { COUPON_TYPE_MAP, COUPON_STATUS_MAP } from '@/config/business';
import type { TableQueryParams, PaginatedData, CouponRecord } from '@/types';
import pageStyles from '@/assets/styles/pages.module.less';

interface CouponStats {
  total: number;
  active: number;
  paused: number;
  draft: number;
  ended: number;
  totalIssued: number;
  totalUsed: number;
  useRate: number;
}

const { TextArea } = Input;
const { RangePicker } = DatePicker;

const CouponManagement: React.FC = () => {
  const { can } = usePermission();
  const canWrite = can('coupon:write');
  const refreshRef = useRef<(() => void) | null>(null);

  const [stats, setStats] = useState<CouponStats | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CouponRecord | null>(null);
  const [form] = Form.useForm();
  const couponType = Form.useWatch('type', form) || 'full_reduction';

  const loadStats = useCallback(async () => {
    try {
      const res = await couponApi.getStats();
      if (res.success && res.data) setStats(res.data as CouponStats);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const refreshAll = useCallback(() => {
    loadStats();
    refreshRef.current?.();
  }, [loadStats]);

  const fetchData = useCallback(
    async (params: TableQueryParams): Promise<PaginatedData<CouponRecord>> => {
      const res = await couponApi.getList(params);
      if (res.success && res.data) return res.data as PaginatedData<CouponRecord>;
      return { list: [], total: 0, current: 1, pageSize: 20 };
    },
    []
  );

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      type: 'full_reduction',
      threshold: 199,
      amount: 30,
      discount: 90,
      total: 1000,
      dateRange: [dayjs(), dayjs().add(30, 'day')],
    });
    setModalOpen(true);
  };

  const openEdit = (record: CouponRecord) => {
    setEditing(record);
    form.setFieldsValue({
      ...record,
      dateRange: [dayjs(record.startAt), dayjs(record.endAt)],
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const [start, end] = (values.dateRange || []) as [Dayjs, Dayjs];
      const payload = {
        name: values.name,
        code: values.code,
        type: values.type,
        threshold: values.threshold,
        amount: values.amount,
        discount: values.discount,
        total: values.total,
        description: values.description,
        startAt: start ? start.format('YYYY-MM-DD HH:mm:ss') : undefined,
        endAt: end ? end.format('YYYY-MM-DD HH:mm:ss') : undefined,
      };
      if (editing) {
        const res = await couponApi.update(editing.id, payload);
        if (res.success) message.success('优惠券更新成功');
      } else {
        const res = await couponApi.create(payload);
        if (res.success) message.success('优惠券新增成功');
      }
      setModalOpen(false);
      refreshAll();
    } catch {
      // validation
    }
  };

  const doTransition = async (record: CouponRecord, action: string, successText: string) => {
    try {
      const res = await couponApi.transition(record.id, action);
      if (res.success) {
        message.success(res.message || successText);
        refreshAll();
      } else {
        message.error(res.message || '操作失败');
      }
    } catch {
      message.error('操作失败');
    }
  };

  const handleDelete = async (record: CouponRecord) => {
    try {
      const res = await couponApi.remove(record.id);
      if (res.success) {
        message.success('删除成功');
        refreshAll();
      } else {
        message.error(res.message || '删除失败');
      }
    } catch {
      message.error('删除失败');
    }
  };

  const columns = useMemo(
    () => [
      {
        title: '优惠券',
        dataIndex: 'name',
        width: 220,
        fixed: 'left' as const,
        render: (name: string, record: CouponRecord) => (
          <div>
            <div style={{ fontWeight: 500 }}>{name}</div>
            <div className={pageStyles.subText}>券码 {record.code}</div>
          </div>
        ),
      },
      {
        title: '类型',
        dataIndex: 'type',
        width: 100,
        render: (type: string) => (
          <Tag color={COUPON_TYPE_MAP[type]?.color}>{COUPON_TYPE_MAP[type]?.text || type}</Tag>
        ),
      },
      {
        title: '优惠内容',
        key: 'benefit',
        width: 170,
        render: (_: unknown, record: CouponRecord) => {
          if (record.type === 'discount') {
            return (
              <div>
                <span className={pageStyles.money}>{(record.discount / 10).toFixed(1).replace(/\.0$/, '')} 折</span>
                {record.threshold > 0 && <div className={pageStyles.subText}>满 ¥{record.threshold} 可用</div>}
              </div>
            );
          }
          if (record.type === 'free_shipping') {
            return <Tag color="green">免运费</Tag>;
          }
          return (
            <div>
              <span className={pageStyles.money}>减 ¥{record.amount}</span>
              <div className={pageStyles.subText}>满 ¥{record.threshold} 可用</div>
            </div>
          );
        },
      },
      {
        title: '有效期',
        key: 'validity',
        width: 210,
        render: (_: unknown, record: CouponRecord) => (
          <div>
            <div>{record.startAt?.slice(0, 10)}</div>
            <div className={pageStyles.subText}>至 {record.endAt?.slice(0, 10)}</div>
          </div>
        ),
      },
      {
        title: '发放 / 核销',
        key: 'usage',
        width: 170,
        render: (_: unknown, record: CouponRecord) => (
          <div>
            <div className={pageStyles.subText} style={{ marginBottom: 4 }}>
              已核销 {record.used} / 发放 {record.total}
            </div>
            <Progress
              percent={record.total ? Math.round((record.used / record.total) * 100) : 0}
              size="small"
              showInfo={false}
              strokeColor="#1677ff"
            />
          </div>
        ),
      },
      {
        title: '状态',
        dataIndex: 'status',
        width: 90,
        render: (status: string) => (
          <Tag color={COUPON_STATUS_MAP[status]?.color}>{COUPON_STATUS_MAP[status]?.text || status}</Tag>
        ),
      },
      {
        title: '操作',
        key: 'action',
        width: 260,
        fixed: 'right' as const,
        render: (_: unknown, record: CouponRecord) => (
          <Space size={[2, 2]} wrap>
            {canWrite && ['draft', 'ended'].includes(record.status) && (
              <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
            )}
            {canWrite && record.status === 'draft' && (
              <Button type="link" size="small" onClick={() => doTransition(record, 'publish', '优惠券已发布')}>
                发布
              </Button>
            )}
            {canWrite && record.status === 'active' && (
              <>
                <Button type="link" size="small" onClick={() => doTransition(record, 'pause', '优惠券已暂停')}>
                  暂停
                </Button>
                <Popconfirm
                  title="确定提前结束该优惠券活动？"
                  onConfirm={() => doTransition(record, 'end', '优惠券已结束')}
                  okText="确定"
                  cancelText="取消"
                >
                  <Button type="link" size="small" danger>结束</Button>
                </Popconfirm>
              </>
            )}
            {canWrite && record.status === 'paused' && (
              <>
                <Button type="link" size="small" onClick={() => doTransition(record, 'resume', '优惠券已恢复')}>
                  恢复
                </Button>
                <Popconfirm
                  title="确定结束该优惠券活动？"
                  onConfirm={() => doTransition(record, 'end', '优惠券已结束')}
                  okText="确定"
                  cancelText="取消"
                >
                  <Button type="link" size="small" danger>结束</Button>
                </Popconfirm>
              </>
            )}
            {canWrite && record.status !== 'active' && (
              <Popconfirm title="确定删除该优惠券？" onConfirm={() => handleDelete(record)} okText="确定" cancelText="取消">
                <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
              </Popconfirm>
            )}
          </Space>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canWrite]
  );

  const searchFields = [
    { name: 'name', label: '券名称', render: <Input placeholder="请输入优惠券名称" allowClear />, span: 6 },
    {
      name: 'type',
      label: '券类型',
      span: 6,
      render: (
        <Select placeholder="全部类型" allowClear style={{ width: '100%' }}>
          {Object.entries(COUPON_TYPE_MAP).map(([key, meta]) => (
            <Select.Option key={key} value={key}>{meta.text}</Select.Option>
          ))}
        </Select>
      ),
    },
    {
      name: 'status',
      label: '状态',
      span: 6,
      render: (
        <Select placeholder="全部状态" allowClear style={{ width: '100%' }}>
          {Object.entries(COUPON_STATUS_MAP).map(([key, meta]) => (
            <Select.Option key={key} value={key}>{meta.text}</Select.Option>
          ))}
        </Select>
      ),
    },
  ];

  return (
    <>
      <Row gutter={[16, 16]} className={pageStyles.statsRow}>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="优惠券总数" value={stats?.total ?? 0} suffix="张" icon={<TagsOutlined />} color="#1890ff" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="进行中" value={stats?.active ?? 0} suffix="张" icon={<ThunderboltOutlined />} color="#52c41a" footer="正在发放使用" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="已发放" value={stats?.totalIssued ?? 0} suffix="张" icon={<SendOutlined />} color="#13c2c2" footer="累计发行总量" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="已核销" value={stats?.totalUsed ?? 0} suffix="张" icon={<CheckCircleOutlined />} color="#722ed1" footer="已被下单使用" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="核销率" value={stats?.useRate ?? 0} suffix="%" icon={<BarChartOutlined />} color="#faad14" footer="已核销 / 已发放" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="暂停 / 草稿" value={(stats?.paused ?? 0) + (stats?.draft ?? 0)} suffix="张" icon={<PauseCircleOutlined />} color="#8c8c8c" footer={`暂停 ${stats?.paused ?? 0} · 草稿 ${stats?.draft ?? 0}`} />
        </Col>
      </Row>

      <SearchTable<CouponRecord>
        fetchData={fetchData}
        columns={columns}
        searchFields={searchFields}
        onAdd={openCreate}
        showAddButton={canWrite}
        showBatchDelete={false}
        refreshRef={refreshRef}
        scroll={{ x: 1300 }}
      />

      <Modal
        title={editing ? '编辑优惠券' : '新增优惠券'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        width={640}
        destroyOnClose
      >
        <Form form={form} labelCol={{ span: 6 }} wrapperCol={{ span: 17 }}>
          <Form.Item name="name" label="券名称" rules={[{ required: true, message: '请输入券名称' }]}>
            <Input placeholder="如 双旦满减券" />
          </Form.Item>
          <Form.Item name="code" label="券码">
            <Input placeholder="留空将自动生成" disabled={!!editing} />
          </Form.Item>
          <Form.Item name="type" label="券类型" rules={[{ required: true }]}>
            <Select>
              {Object.entries(COUPON_TYPE_MAP).map(([key, meta]) => (
                <Select.Option key={key} value={key}>{meta.text}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="threshold" label="使用门槛" extra="订单满多少元可用，0 表示无门槛">
            <InputNumber style={{ width: '100%' }} min={0} precision={2} prefix="¥" />
          </Form.Item>
          {couponType === 'discount' ? (
            <Form.Item
              name="discount"
              label="折扣力度"
              rules={[{ required: true, message: '请输入折扣' }]}
              extra="填 90 表示 9 折，85 表示 8.5 折"
            >
              <InputNumber style={{ width: '100%' }} min={50} max={99} precision={0} addonAfter="%" />
            </Form.Item>
          ) : (
            <Form.Item
              name="amount"
              label="优惠金额"
              rules={[{ required: couponType === 'full_reduction', message: '请输入优惠金额' }]}
              extra={couponType === 'free_shipping' ? '免邮券无需填写' : undefined}
            >
              <InputNumber style={{ width: '100%' }} min={0} precision={2} prefix="¥" />
            </Form.Item>
          )}
          <Form.Item name="total" label="发放总量" rules={[{ required: true, message: '请输入发放总量' }]}>
            <InputNumber style={{ width: '100%' }} min={1} precision={0} addonAfter="张" />
          </Form.Item>
          <Form.Item name="dateRange" label="有效期" rules={[{ required: true, message: '请选择有效期' }]}>
            <RangePicker showTime style={{ width: '100%' }} format="YYYY-MM-DD HH:mm" />
          </Form.Item>
          <Form.Item name="description" label="使用说明">
            <TextArea rows={2} placeholder="请输入使用说明" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default CouponManagement;
