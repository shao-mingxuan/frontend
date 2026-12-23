import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Tag, Space, Input, Select, Modal, Form, InputNumber, message, Row, Col, Typography } from 'antd';
import {
  EyeOutlined,
  ShoppingCartOutlined,
  ClockCircleOutlined,
  InboxOutlined,
  TruckOutlined,
  CheckCircleOutlined,
  RollbackOutlined,
  PlusOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { SearchTable, StatCard } from '@/components/common';
import { usePermission } from '@/hooks';
import { orderApi, productApi, memberApi, couponApi } from '@/services/api';
import {
  ORDER_STATUS_MAP,
  PAYMENT_METHOD_MAP,
  ORDER_CHANNEL_OPTIONS,
  MEMBER_LEVEL_MAP,
  EXPRESS_COMPANIES,
  COUPON_TYPE_MAP,
  formatMoney,
} from '@/config/business';
import type {
  TableQueryParams,
  PaginatedData,
  OrderRecord,
  MemberRecord,
  ProductRecord,
  CouponRecord,
} from '@/types';
import OrderDetailDrawer from './OrderDetailDrawer';
import type { OrderAction } from './OrderDetailDrawer';
import pageStyles from '@/assets/styles/pages.module.less';

interface OrderStats {
  total: number;
  statusCounts: Record<string, number>;
  pendingShip: number;
  pendingRefund: number;
  todayOrders: number;
  todayAmount: number;
  totalAmount: number;
  avgAmount: number;
  refunding: number;
}

const { TextArea } = Input;

const OrderManagement: React.FC = () => {
  const navigate = useNavigate();
  const { can } = usePermission();
  const canWrite = can('order:write');
  const refreshRef = useRef<(() => void) | null>(null);

  const [stats, setStats] = useState<OrderStats | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<OrderRecord | null>(null);

  const [shipOpen, setShipOpen] = useState(false);
  const [shipTarget, setShipTarget] = useState<OrderRecord | null>(null);
  const [shipForm] = Form.useForm();

  const [refundOpen, setRefundOpen] = useState(false);
  const [refundTarget, setRefundTarget] = useState<OrderRecord | null>(null);
  const [refundForm] = Form.useForm();

  const [createOpen, setCreateOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createForm] = Form.useForm();
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const res = await orderApi.getStats();
      if (res.success && res.data) setStats(res.data as OrderStats);
    } catch {
      // 统计加载失败不影响列表
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const fetchData = useCallback(
    async (params: TableQueryParams): Promise<PaginatedData<OrderRecord>> => {
      const res = await orderApi.getList(params);
      if (res.success && res.data) return res.data as PaginatedData<OrderRecord>;
      return { list: [], total: 0, current: 1, pageSize: 20 };
    },
    []
  );

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    try {
      const res = await orderApi.getDetail(id);
      if (res.success && res.data) setDetail(res.data as OrderRecord);
    } catch {
      // 忽略详情加载失败
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openDetail = useCallback(
    (record: OrderRecord) => {
      setDetail(record);
      setDetailOpen(true);
      loadDetail(record.id);
    },
    [loadDetail]
  );

  const refreshAll = useCallback(
    (record?: OrderRecord) => {
      loadStats();
      refreshRef.current?.();
      if (record && detailOpen) loadDetail(record.id);
    },
    [loadStats, detailOpen, loadDetail]
  );

  const doTransition = useCallback(
    async (record: OrderRecord, payload: { action: string; [key: string]: unknown }) => {
      try {
        const res = await orderApi.transition(record.id, payload);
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

  const handleAction = useCallback(
    (action: OrderAction, record: OrderRecord) => {
      if (action === 'viewRefund') {
        navigate('/trade/refund');
        return;
      }
      if (action === 'pay') {
        Modal.confirm({
          title: '确认收款',
          content: `确认订单 ${record.orderNo} 已收到款项 ¥${record.totalAmount}？确认后订单将进入待发货状态。`,
          okText: '确认收款',
          cancelText: '取消',
          onOk: () => doTransition(record, { action: 'pay' }),
        });
      } else if (action === 'cancel') {
        Modal.confirm({
          title: '取消订单',
          content: `确定取消订单 ${record.orderNo} 吗？取消后不可恢复。`,
          okText: '确定取消',
          okButtonProps: { danger: true },
          cancelText: '再想想',
          onOk: () => doTransition(record, { action: 'cancel', remark: '运营取消订单' }),
        });
      } else if (action === 'confirm') {
        Modal.confirm({
          title: '确认收货',
          content: `确认订单 ${record.orderNo} 买家已收到商品？确认后订单将自动完成。`,
          okText: '确认完成',
          cancelText: '取消',
          onOk: () => doTransition(record, { action: 'confirm' }),
        });
      } else if (action === 'ship') {
        setShipTarget(record);
        shipForm.setFieldsValue({ logisticsCompany: '顺丰速运', logisticsNo: '' });
        setShipOpen(true);
      } else if (action === 'refund') {
        setRefundTarget(record);
        refundForm.setFieldsValue({ amount: record.totalAmount, refundType: 'refund_only', reason: '' });
        setRefundOpen(true);
      }
    },
    [doTransition, navigate, shipForm, refundForm]
  );

  const handleShipSubmit = async () => {
    if (!shipTarget) return;
    try {
      const values = await shipForm.validateFields();
      const ok = await doTransition(shipTarget, { action: 'ship', ...values });
      if (ok) setShipOpen(false);
    } catch {
      // 表单校验失败
    }
  };

  const handleRefundSubmit = async () => {
    if (!refundTarget) return;
    try {
      const values = await refundForm.validateFields();
      const ok = await doTransition(refundTarget, { action: 'refund', ...values });
      if (ok) setRefundOpen(false);
    } catch {
      // 表单校验失败
    }
  };

  /** 打开新建订单弹窗并加载会员 / 在售商品 / 可用优惠券 */
  const openCreateOrder = async () => {
    setCreateOpen(true);
    createForm.resetFields();
    createForm.setFieldsValue({
      channel: '网页',
      paymentMethod: 'wechat',
      items: [{ productId: undefined, quantity: 1 }],
    });
    setOptionsLoading(true);
    try {
      const [memberRes, productRes, couponRes] = await Promise.all([
        memberApi.getList({ current: 1, pageSize: 200 }),
        productApi.getList({ current: 1, pageSize: 200, status: 'on_sale' }),
        couponApi.getList({ current: 1, pageSize: 100, status: 'active' }),
      ]);
      if (memberRes.success && memberRes.data) {
        setMembers((memberRes.data as PaginatedData<MemberRecord>).list || []);
      }
      if (productRes.success && productRes.data) {
        setProducts((productRes.data as PaginatedData<ProductRecord>).list || []);
      }
      if (couponRes.success && couponRes.data) {
        setCoupons((couponRes.data as PaginatedData<CouponRecord>).list || []);
      }
    } catch {
      // 忽略选项加载失败
    } finally {
      setOptionsLoading(false);
    }
  };

  const handleCustomerChange = (customerId: string) => {
    const member = members.find((m) => m.id === customerId);
    if (member) {
      createForm.setFieldsValue({
        receiverName: member.name,
        receiverPhone: member.phone,
        receiverAddress: member.company ? `${member.company} 收货地址` : '',
      });
    }
  };

  const handleCreateOrderSubmit = async () => {
    try {
      const values = await createForm.validateFields();
      const items = (values.items || []).map((it: { productId: string; quantity: number }) => ({
        productId: it.productId,
        quantity: it.quantity,
      }));
      setCreateSubmitting(true);
      const res = await orderApi.create({
        customerId: values.customerId,
        items,
        couponId: values.couponId || '',
        paymentMethod: values.paymentMethod,
        channel: values.channel,
        receiverName: values.receiverName,
        receiverPhone: values.receiverPhone,
        receiverAddress: values.receiverAddress,
        remark: values.remark,
      });
      if (res.success) {
        const created = res.data as OrderRecord | undefined;
        message.success(`下单成功${created?.orderNo ? `，订单号 ${created.orderNo}` : ''}，已生成待支付流水`);
        setCreateOpen(false);
        loadStats();
        refreshRef.current?.();
      } else {
        message.error(res.message || '下单失败');
      }
    } catch {
      // 表单校验失败或接口已由拦截器提示
    } finally {
      setCreateSubmitting(false);
    }
  };

  const renderActions = (record: OrderRecord, includeDetail = true) => (
    <Space size={[2, 2]} wrap>
      {includeDetail && (
        <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openDetail(record)}>
          详情
        </Button>
      )}
      {canWrite && record.status === 'pending' && (
        <>
          <Button type="link" size="small" onClick={() => handleAction('pay', record)}>确认收款</Button>
          <Button type="link" size="small" danger onClick={() => handleAction('cancel', record)}>取消</Button>
        </>
      )}
      {canWrite && record.status === 'paid' && (
        <>
          <Button type="link" size="small" onClick={() => handleAction('ship', record)}>发货</Button>
          <Button type="link" size="small" danger onClick={() => handleAction('refund', record)}>退款</Button>
        </>
      )}
      {canWrite && record.status === 'shipped' && (
        <>
          <Button type="link" size="small" onClick={() => handleAction('confirm', record)}>确认收货</Button>
          <Button type="link" size="small" danger onClick={() => handleAction('refund', record)}>退款</Button>
        </>
      )}
      {canWrite && record.status === 'completed' && (
        <Button type="link" size="small" danger onClick={() => handleAction('refund', record)}>发起退款</Button>
      )}
      {(record.status === 'refunding' || record.status === 'refunded') && (
        <Button type="link" size="small" onClick={() => handleAction('viewRefund', record)}>处理售后</Button>
      )}
    </Space>
  );

  const columns = useMemo(
    () => [
      {
        title: '订单号',
        dataIndex: 'orderNo',
        width: 180,
        fixed: 'left' as const,
        render: (orderNo: string, record: OrderRecord) => (
          <a onClick={() => openDetail(record)}>{orderNo}</a>
        ),
      },
      {
        title: '客户',
        dataIndex: 'customerName',
        width: 130,
        render: (name: string, record: OrderRecord) => (
          <div>
            <div>{name}</div>
            <Tag color={MEMBER_LEVEL_MAP[record.memberLevel || 'normal']?.color} style={{ marginTop: 2 }}>
              {MEMBER_LEVEL_MAP[record.memberLevel || 'normal']?.text || '普通会员'}
            </Tag>
          </div>
        ),
      },
      { title: '商品数', dataIndex: 'productCount', width: 80, render: (v: number) => `${v} 件` },
      {
        title: '实付金额',
        dataIndex: 'totalAmount',
        width: 120,
        render: (v: number) => <span className={pageStyles.money}>{formatMoney(v)}</span>,
      },
      {
        title: '支付方式',
        dataIndex: 'paymentMethod',
        width: 100,
        render: (v: string) => (
          <Tag color={PAYMENT_METHOD_MAP[v]?.color}>{PAYMENT_METHOD_MAP[v]?.text || v || '-'}</Tag>
        ),
      },
      { title: '渠道', dataIndex: 'channel', width: 80, render: (v: string) => v || '-' },
      {
        title: '状态',
        dataIndex: 'status',
        width: 90,
        fixed: 'left' as const,
        render: (status: string) => (
          <Tag color={ORDER_STATUS_MAP[status]?.color}>{ORDER_STATUS_MAP[status]?.text || status}</Tag>
        ),
      },
      {
        title: '物流单号',
        dataIndex: 'logisticsNo',
        width: 160,
        render: (v: string) => v || <span className={pageStyles.subText}>未发货</span>,
      },
      { title: '下单时间', dataIndex: 'createdAt', width: 160 },
      {
        title: '操作',
        key: 'action',
        width: 230,
        fixed: 'right' as const,
        render: (_: unknown, record: OrderRecord) => renderActions(record),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canWrite, openDetail, handleAction]
  );

  const searchFields = [
    { name: 'orderNo', label: '订单号', render: <Input placeholder="请输入订单号" allowClear />, span: 6 },
    { name: 'customerName', label: '客户名', render: <Input placeholder="请输入客户名" allowClear />, span: 6 },
    {
      name: 'status',
      label: '订单状态',
      span: 6,
      render: (
        <Select placeholder="全部状态" allowClear style={{ width: '100%' }}>
          {Object.entries(ORDER_STATUS_MAP).map(([key, meta]) => (
            <Select.Option key={key} value={key}>{meta.text}</Select.Option>
          ))}
        </Select>
      ),
    },
    {
      name: 'paymentMethod',
      label: '支付方式',
      span: 6,
      render: (
        <Select placeholder="全部方式" allowClear style={{ width: '100%' }}>
          {Object.entries(PAYMENT_METHOD_MAP).map(([key, meta]) => (
            <Select.Option key={key} value={key}>{meta.text}</Select.Option>
          ))}
        </Select>
      ),
    },
    {
      name: 'channel',
      label: '订单渠道',
      span: 6,
      render: (
        <Select placeholder="全部渠道" allowClear style={{ width: '100%' }}>
          {ORDER_CHANNEL_OPTIONS.map((item) => (
            <Select.Option key={item} value={item}>{item}</Select.Option>
          ))}
        </Select>
      ),
    },
  ];

  const counts = stats?.statusCounts || {};

  return (
    <>
      <Row gutter={[16, 16]} className={pageStyles.statsRow}>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="全部订单" value={stats?.total ?? 0} suffix="单" icon={<ShoppingCartOutlined />} color="#1890ff" footer={`累计成交 ${formatMoney(stats?.totalAmount ?? 0, 0)}`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="待付款" value={counts.pending ?? 0} suffix="单" icon={<ClockCircleOutlined />} color="#8c8c8c" footer="等待买家支付" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="待发货" value={stats?.pendingShip ?? 0} suffix="单" icon={<InboxOutlined />} color="#1890ff" footer="已付款待发货" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="已发货" value={counts.shipped ?? 0} suffix="单" icon={<TruckOutlined />} color="#13c2c2" footer="物流配送中" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="已完成" value={counts.completed ?? 0} suffix="单" icon={<CheckCircleOutlined />} color="#52c41a" footer={`今日 ${stats?.todayOrders ?? 0} 单`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="售后退款" value={stats?.refunding ?? 0} suffix="单" icon={<RollbackOutlined />} color="#faad14" footer={`待处理退款 ${stats?.pendingRefund ?? 0} 单`} />
        </Col>
      </Row>

      <SearchTable<OrderRecord>
        fetchData={fetchData}
        columns={columns}
        searchFields={searchFields}
        onAdd={openCreateOrder}
        showAddButton={canWrite}
        showBatchDelete={false}
        refreshRef={refreshRef}
        scroll={{ x: 1500 }}
      />

      <OrderDetailDrawer
        open={detailOpen}
        loading={detailLoading}
        detail={detail}
        canWrite={canWrite}
        onClose={() => setDetailOpen(false)}
        onAction={handleAction}
      />

      {/* 新建订单弹窗 */}
      <Modal
        title="新建订单"
        open={createOpen}
        onOk={handleCreateOrderSubmit}
        onCancel={() => setCreateOpen(false)}
        confirmLoading={createSubmitting}
        okText="提交订单"
        cancelText="取消"
        width={760}
        destroyOnClose
      >
        <Form form={createForm} labelCol={{ span: 6 }} wrapperCol={{ span: 17 }}>
          <Form.Item
            name="customerId"
            label="下单会员"
            rules={[{ required: true, message: '请选择下单会员' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="请选择会员"
              loading={optionsLoading}
              onChange={handleCustomerChange}
              options={members.map((m) => ({
                value: m.id,
                label: `${m.name}（${m.phone}）${m.levelName ? ` · ${m.levelName}` : ''}`,
              }))}
            />
          </Form.Item>
          <Form.List
            name="items"
            rules={[
              {
                validator: async (_, value) => {
                  if (!value || value.length === 0) throw new Error('请至少添加一个商品');
                },
              },
            ]}
          >
            {(fields, { add, remove }, { errors }) => (
              <Form.Item label="商品明细" required>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" style={{ display: 'flex', marginBottom: 8 }}>
                    <Form.Item
                      name={[field.name, 'productId']}
                      rules={[{ required: true, message: '请选择商品' }]}
                      style={{ marginBottom: 0, width: 340 }}
                    >
                      <Select
                        showSearch
                        optionFilterProp="label"
                        placeholder="请选择在售商品"
                        options={products.map((p) => ({
                          value: p.id,
                          label: `${p.name}（¥${p.price}，库存 ${p.stock}）`,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'quantity']}
                      rules={[{ required: true, message: '请输入数量' }]}
                      style={{ marginBottom: 0 }}
                    >
                      <InputNumber min={1} precision={0} addonAfter="件" style={{ width: 110 }} />
                    </Form.Item>
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      disabled={fields.length <= 1}
                      onClick={() => remove(field.name)}
                    />
                  </Space>
                ))}
                <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({ quantity: 1 })} block>
                  添加商品
                </Button>
                <Form.ErrorList errors={errors} />
              </Form.Item>
            )}
          </Form.List>
          <Form.Item name="couponId" label="优惠券">
            <Select
              allowClear
              placeholder="不使用优惠券"
              options={coupons.map((c) => ({
                value: c.id,
                label: `${c.name}（${
                  c.type === 'discount'
                    ? `${(c.discount / 10).toFixed(1).replace(/\.0$/, '')}折`
                    : c.type === 'free_shipping'
                      ? '免邮'
                      : `减¥${c.amount}`
                }${c.threshold > 0 ? ` · 满¥${c.threshold}可用` : ''} · ${COUPON_TYPE_MAP[c.type]?.text || ''}）`,
              }))}
            />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="paymentMethod" label="支付方式" rules={[{ required: true }]}>
                <Select>
                  {Object.entries(PAYMENT_METHOD_MAP).map(([key, meta]) => (
                    <Select.Option key={key} value={key}>{meta.text}</Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="channel" label="订单渠道" rules={[{ required: true }]}>
                <Select>
                  {ORDER_CHANNEL_OPTIONS.map((item) => (
                    <Select.Option key={item} value={item}>{item}</Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="receiverName" label="收货人" rules={[{ required: true, message: '请输入收货人' }]}>
                <Input placeholder="收货人姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="receiverPhone" label="联系电话">
                <Input placeholder="联系电话" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="receiverAddress" label="收货地址">
            <Input placeholder="请输入收货地址" />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <TextArea rows={2} placeholder="请输入备注" />
          </Form.Item>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            订单金额将按会员等级折扣、优惠券门槛与满 99 包邮自动计算；提交后自动生成待支付流水。
          </Typography.Text>
        </Form>
      </Modal>

      {/* 发货弹窗 */}
      <Modal
        title={`订单发货${shipTarget ? ` - ${shipTarget.orderNo}` : ''}`}
        open={shipOpen}
        onOk={handleShipSubmit}
        onCancel={() => setShipOpen(false)}
        okText="确认发货"
        cancelText="取消"
        destroyOnClose
      >
        <Form form={shipForm} labelCol={{ span: 6 }} wrapperCol={{ span: 17 }}>
          <Form.Item label="收货人">
            <span>{shipTarget?.receiverName || shipTarget?.customerName}</span>
            <span className={pageStyles.subText} style={{ marginLeft: 8 }}>{shipTarget?.receiverPhone}</span>
          </Form.Item>
          <Form.Item label="收货地址">
            <span>{shipTarget?.receiverAddress || '-'}</span>
          </Form.Item>
          <Form.Item
            name="logisticsCompany"
            label="物流公司"
            rules={[{ required: true, message: '请选择物流公司' }]}
          >
            <Select placeholder="请选择物流公司">
              {EXPRESS_COMPANIES.map((company) => (
                <Select.Option key={company} value={company}>{company}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="logisticsNo" label="运单号">
            <Input placeholder="留空将自动生成运单号" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 退款弹窗 */}
      <Modal
        title={`发起退款${refundTarget ? ` - ${refundTarget.orderNo}` : ''}`}
        open={refundOpen}
        onOk={handleRefundSubmit}
        onCancel={() => setRefundOpen(false)}
        okText="提交退款申请"
        cancelText="取消"
        destroyOnClose
      >
        <Form form={refundForm} labelCol={{ span: 6 }} wrapperCol={{ span: 17 }}>
          <Form.Item label="订单金额">
            <span className={pageStyles.money}>{formatMoney(refundTarget?.totalAmount)}</span>
          </Form.Item>
          <Form.Item
            name="amount"
            label="退款金额"
            rules={[{ required: true, message: '请输入退款金额' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0.01}
              max={refundTarget?.totalAmount}
              precision={2}
              prefix="¥"
            />
          </Form.Item>
          <Form.Item name="refundType" label="退款类型" rules={[{ required: true }]}>
            <Select>
              <Select.Option value="refund_only">仅退款</Select.Option>
              <Select.Option value="return_refund">退货退款</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item
            name="reason"
            label="退款原因"
            rules={[{ required: true, message: '请输入退款原因' }]}
          >
            <TextArea rows={3} placeholder="请输入退款原因" />
          </Form.Item>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            提交后将生成退款单并进入待审核状态，可在「退款售后」中审核打款。
          </Typography.Text>
        </Form>
      </Modal>
    </>
  );
};

export default OrderManagement;
