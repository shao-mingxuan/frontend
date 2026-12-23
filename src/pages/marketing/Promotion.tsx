import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button, Tag, Space, Input, Select, Modal, Form, InputNumber, message, Popconfirm, DatePicker, Progress, Row, Col,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  FireOutlined,
  ThunderboltOutlined,
  FundOutlined,
  ShoppingOutlined,
  RiseOutlined,
  PauseCircleOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { SearchTable, StatCard } from '@/components/common';
import { usePermission } from '@/hooks';
import { promotionApi } from '@/services/api';
import { PROMOTION_TYPE_MAP, PROMOTION_STATUS_MAP, formatMoney } from '@/config/business';
import type { TableQueryParams, PaginatedData, PromotionRecord } from '@/types';
import pageStyles from '@/assets/styles/pages.module.less';

interface PromotionStats {
  total: number;
  active: number;
  paused: number;
  draft: number;
  ended: number;
  totalBudget: number;
  usedBudget: number;
  totalSales: number;
}

const { TextArea } = Input;
const { RangePicker } = DatePicker;

const CampaignManagement: React.FC = () => {
  const { can } = usePermission();
  const canWrite = can('promotion:write');
  const refreshRef = useRef<(() => void) | null>(null);

  const [stats, setStats] = useState<PromotionStats | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PromotionRecord | null>(null);
  const [form] = Form.useForm();

  const loadStats = useCallback(async () => {
    try {
      const res = await promotionApi.getStats();
      if (res.success && res.data) setStats(res.data as PromotionStats);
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
    async (params: TableQueryParams): Promise<PaginatedData<PromotionRecord>> => {
      const res = await promotionApi.getList(params);
      if (res.success && res.data) return res.data as PaginatedData<PromotionRecord>;
      return { list: [], total: 0, current: 1, pageSize: 20 };
    },
    []
  );

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      type: 'seckill',
      productCount: 50,
      budget: 100000,
      dateRange: [dayjs(), dayjs().add(14, 'day')],
    });
    setModalOpen(true);
  };

  const openEdit = (record: PromotionRecord) => {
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
        type: values.type,
        productCount: values.productCount,
        budget: values.budget,
        description: values.description,
        startAt: start ? start.format('YYYY-MM-DD HH:mm:ss') : undefined,
        endAt: end ? end.format('YYYY-MM-DD HH:mm:ss') : undefined,
      };
      if (editing) {
        const res = await promotionApi.update(editing.id, payload);
        if (res.success) message.success('活动更新成功');
      } else {
        const res = await promotionApi.create(payload);
        if (res.success) message.success('活动新增成功');
      }
      setModalOpen(false);
      refreshAll();
    } catch {
      // validation
    }
  };

  const doTransition = async (record: PromotionRecord, action: string) => {
    try {
      const res = await promotionApi.transition(record.id, action);
      if (res.success) {
        message.success(res.message || '操作成功');
        refreshAll();
      } else {
        message.error(res.message || '操作失败');
      }
    } catch {
      message.error('操作失败');
    }
  };

  const handleDelete = async (record: PromotionRecord) => {
    try {
      const res = await promotionApi.remove(record.id);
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
        title: '活动名称',
        dataIndex: 'name',
        width: 220,
        fixed: 'left' as const,
        render: (name: string, record: PromotionRecord) => (
          <div>
            <div style={{ fontWeight: 500 }}>{name}</div>
            <div className={pageStyles.subText}>{record.description}</div>
          </div>
        ),
      },
      {
        title: '活动类型',
        dataIndex: 'type',
        width: 110,
        render: (type: string) => <Tag color="blue">{PROMOTION_TYPE_MAP[type] || type}</Tag>,
      },
      {
        title: '活动时间',
        key: 'period',
        width: 200,
        render: (_: unknown, record: PromotionRecord) => (
          <div>
            <div>{record.startAt?.slice(0, 10)}</div>
            <div className={pageStyles.subText}>至 {record.endAt?.slice(0, 10)}</div>
          </div>
        ),
      },
      { title: '参与商品', dataIndex: 'productCount', width: 100, render: (v: number) => `${v} 款` },
      {
        title: '预算使用',
        key: 'budget',
        width: 190,
        render: (_: unknown, record: PromotionRecord) => {
          const percent = record.budget ? Math.round((record.usedBudget / record.budget) * 100) : 0;
          return (
            <div>
              <div className={pageStyles.subText} style={{ marginBottom: 4 }}>
                {formatMoney(record.usedBudget, 0)} / {formatMoney(record.budget, 0)}
              </div>
              <Progress percent={percent} size="small" showInfo={false} strokeColor="#fa8c16" />
            </div>
          );
        },
      },
      { title: '累计销量', dataIndex: 'sales', width: 100, render: (v: number) => `${(v || 0).toLocaleString()} 件` },
      {
        title: '状态',
        dataIndex: 'status',
        width: 90,
        render: (status: string) => (
          <Tag color={PROMOTION_STATUS_MAP[status]?.color}>{PROMOTION_STATUS_MAP[status]?.text || status}</Tag>
        ),
      },
      {
        title: '操作',
        key: 'action',
        width: 250,
        fixed: 'right' as const,
        render: (_: unknown, record: PromotionRecord) => (
          <Space size={[2, 2]} wrap>
            {canWrite && ['draft', 'paused', 'ended'].includes(record.status) && (
              <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
            )}
            {canWrite && record.status === 'draft' && (
              <Button type="link" size="small" onClick={() => doTransition(record, 'publish')}>上线</Button>
            )}
            {canWrite && record.status === 'active' && (
              <>
                <Button type="link" size="small" onClick={() => doTransition(record, 'pause')}>暂停</Button>
                <Popconfirm
                  title="确定提前结束该活动？"
                  onConfirm={() => doTransition(record, 'end')}
                  okText="确定"
                  cancelText="取消"
                >
                  <Button type="link" size="small" danger>结束</Button>
                </Popconfirm>
              </>
            )}
            {canWrite && record.status === 'paused' && (
              <>
                <Button type="link" size="small" onClick={() => doTransition(record, 'resume')}>恢复</Button>
                <Popconfirm
                  title="确定结束该活动？"
                  onConfirm={() => doTransition(record, 'end')}
                  okText="确定"
                  cancelText="取消"
                >
                  <Button type="link" size="small" danger>结束</Button>
                </Popconfirm>
              </>
            )}
            {canWrite && record.status !== 'active' && (
              <Popconfirm title="确定删除该活动？" onConfirm={() => handleDelete(record)} okText="确定" cancelText="取消">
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
    { name: 'name', label: '活动名称', render: <Input placeholder="请输入活动名称" allowClear />, span: 6 },
    {
      name: 'type',
      label: '活动类型',
      span: 6,
      render: (
        <Select placeholder="全部类型" allowClear style={{ width: '100%' }}>
          {Object.entries(PROMOTION_TYPE_MAP).map(([key, label]) => (
            <Select.Option key={key} value={key}>{label}</Select.Option>
          ))}
        </Select>
      ),
    },
    {
      name: 'status',
      label: '活动状态',
      span: 6,
      render: (
        <Select placeholder="全部状态" allowClear style={{ width: '100%' }}>
          {Object.entries(PROMOTION_STATUS_MAP).map(([key, meta]) => (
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
          <StatCard title="活动总数" value={stats?.total ?? 0} suffix="个" icon={<FireOutlined />} color="#1890ff" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="进行中" value={stats?.active ?? 0} suffix="个" icon={<ThunderboltOutlined />} color="#52c41a" footer="正在火热进行" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="累计预算" value={stats?.totalBudget ?? 0} precision={0} prefix="¥" icon={<FundOutlined />} color="#13c2c2" footer="全部活动预算" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="已用预算" value={stats?.usedBudget ?? 0} precision={0} prefix="¥" icon={<ShoppingOutlined />} color="#fa8c16" footer={`预算使用率 ${stats?.totalBudget ? Math.round((stats.usedBudget / stats.totalBudget) * 100) : 0}%`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="累计销量" value={stats?.totalSales ?? 0} suffix="件" icon={<RiseOutlined />} color="#722ed1" footer="活动带动销量" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="未开始 / 暂停" value={(stats?.draft ?? 0) + (stats?.paused ?? 0)} suffix="个" icon={<PauseCircleOutlined />} color="#8c8c8c" footer={`草稿 ${stats?.draft ?? 0} · 暂停 ${stats?.paused ?? 0}`} />
        </Col>
      </Row>

      <SearchTable<PromotionRecord>
        fetchData={fetchData}
        columns={columns}
        searchFields={searchFields}
        onAdd={openCreate}
        showAddButton={canWrite}
        showBatchDelete={false}
        refreshRef={refreshRef}
        scroll={{ x: 1350 }}
      />

      <Modal
        title={editing ? '编辑营销活动' : '新增营销活动'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        width={640}
        destroyOnClose
      >
        <Form form={form} labelCol={{ span: 6 }} wrapperCol={{ span: 17 }}>
          <Form.Item name="name" label="活动名称" rules={[{ required: true, message: '请输入活动名称' }]}>
            <Input placeholder="如 双旦狂欢购物节" />
          </Form.Item>
          <Form.Item name="type" label="活动类型" rules={[{ required: true }]}>
            <Select>
              {Object.entries(PROMOTION_TYPE_MAP).map(([key, label]) => (
                <Select.Option key={key} value={key}>{label}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="dateRange" label="活动时间" rules={[{ required: true, message: '请选择活动时间' }]}>
            <RangePicker showTime style={{ width: '100%' }} format="YYYY-MM-DD HH:mm" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="productCount" label="参与商品" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} min={1} precision={0} addonAfter="款" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="budget" label="活动预算" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} min={0} precision={0} prefix="¥" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="description" label="活动说明">
            <TextArea rows={3} placeholder="请输入活动说明" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default CampaignManagement;
