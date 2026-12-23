import React, { useMemo } from 'react';
import { Drawer, Descriptions, Tag, Button, Space, Table, Timeline, Spin, Empty, Divider } from 'antd';
import { ShoppingOutlined } from '@ant-design/icons';
import { FlowSteps } from '@/components/common';
import type { FlowStep } from '@/components/common';
import {
  ORDER_STATUS_MAP,
  PAYMENT_METHOD_MAP,
  MEMBER_LEVEL_MAP,
  SHIPMENT_STATUS_MAP,
  REFUND_STATUS_MAP,
  REFUND_TYPE_MAP,
  formatMoney,
} from '@/config/business';
import type { OrderRecord, OrderItem, RefundRecord } from '@/types';
import pageStyles from '@/assets/styles/pages.module.less';

export type OrderAction = 'pay' | 'cancel' | 'ship' | 'confirm' | 'refund' | 'viewRefund';

interface Props {
  open: boolean;
  loading: boolean;
  detail: OrderRecord | null;
  canWrite: boolean;
  onClose: () => void;
  onAction: (action: OrderAction, record: OrderRecord) => void;
}

const BASE_STEPS: FlowStep[] = [
  { key: 'pending', label: '提交订单', desc: '等待买家付款' },
  { key: 'paid', label: '支付成功', desc: '等待商家发货' },
  { key: 'shipped', label: '商家发货', desc: '商品配送中' },
  { key: 'completed', label: '确认收货', desc: '订单完成' },
];

const OrderDetailDrawer: React.FC<Props> = ({ open, loading, detail, canWrite, onClose, onAction }) => {
  const steps = useMemo<FlowStep[]>(() => {
    if (!detail) return BASE_STEPS;
    if (detail.status === 'cancelled') {
      return [
        { key: 'pending', label: '提交订单', desc: '订单已创建' },
        { key: 'cancelled', label: '订单取消', desc: '订单已取消' },
      ];
    }
    if (detail.status === 'refunding') {
      return [...BASE_STEPS, { key: 'refunding', label: '退款中', desc: '售后处理中' }];
    }
    if (detail.status === 'refunded') {
      return [...BASE_STEPS, { key: 'refunded', label: '已退款', desc: '款项已原路退回' }];
    }
    return BASE_STEPS;
  }, [detail]);

  const actionButtons = useMemo(() => {
    if (!detail) return null;
    const { status } = detail;
    const buttons: React.ReactNode[] = [];
    if (canWrite) {
      if (status === 'pending') {
        buttons.push(
          <Button key="pay" type="primary" onClick={() => onAction('pay', detail)}>确认收款</Button>,
          <Button key="cancel" danger onClick={() => onAction('cancel', detail)}>取消订单</Button>
        );
      }
      if (status === 'paid') {
        buttons.push(
          <Button key="ship" type="primary" onClick={() => onAction('ship', detail)}>立即发货</Button>,
          <Button key="refund" danger onClick={() => onAction('refund', detail)}>发起退款</Button>
        );
      }
      if (status === 'shipped') {
        buttons.push(
          <Button key="confirm" type="primary" onClick={() => onAction('confirm', detail)}>确认收货</Button>,
          <Button key="refund" danger onClick={() => onAction('refund', detail)}>发起退款</Button>
        );
      }
      if (status === 'completed') {
        buttons.push(
          <Button key="refund" danger onClick={() => onAction('refund', detail)}>发起退款</Button>
        );
      }
    }
    if (status === 'refunding' || status === 'refunded') {
      buttons.push(
        <Button key="refundView" type="primary" ghost onClick={() => onAction('viewRefund', detail)}>
          查看售后单
        </Button>
      );
    }
    return buttons;
  }, [detail, canWrite, onAction]);

  const latestRefund: RefundRecord | undefined = detail?.refunds?.[0];

  const itemColumns = [
    {
      title: '商品',
      dataIndex: 'productName',
      key: 'productName',
      render: (name: string) => (
        <div className={pageStyles.productCell}>
          <span className={pageStyles.productThumb}><ShoppingOutlined /></span>
          <span>{name}</span>
        </div>
      ),
    },
    { title: 'SKU', dataIndex: 'sku', key: 'sku', width: 130 },
    { title: '规格', dataIndex: 'spec', key: 'spec', width: 100 },
    {
      title: '单价',
      dataIndex: 'price',
      key: 'price',
      width: 110,
      render: (v: number) => formatMoney(v),
    },
    { title: '数量', dataIndex: 'quantity', key: 'quantity', width: 70 },
    {
      title: '小计',
      key: 'subtotal',
      width: 120,
      render: (_: unknown, record: OrderItem) => (
        <span className={pageStyles.money}>{formatMoney(record.price * record.quantity)}</span>
      ),
    },
  ];

  const statusMeta = detail ? ORDER_STATUS_MAP[detail.status] : undefined;

  return (
    <Drawer
      title="订单详情"
      open={open}
      onClose={onClose}
      width={900}
      destroyOnClose={false}
    >
      {!detail ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '80px 0' }}>
          <Spin spinning={loading} />
        </div>
      ) : (
        <Spin spinning={loading}>
          <div className={pageStyles.drawerHeader}>
            <div>
              <div className={pageStyles.drawerOrderNo}>{detail.orderNo}</div>
              <div className={pageStyles.subText}>创建于 {detail.createdAt}</div>
            </div>
            <Space align="center">
              <span className={pageStyles.money} style={{ fontSize: 22 }}>
                {formatMoney(detail.totalAmount)}
              </span>
              <Tag color={statusMeta?.color}>{statusMeta?.text || detail.status}</Tag>
            </Space>
          </div>

          <FlowSteps
            steps={steps}
            currentKey={detail.status}
            errorKeys={['cancelled']}
            extra={actionButtons}
            extraHint="订单状态流转操作将同步记录操作日志"
          />

          {/* 基本信息 */}
          <div className={pageStyles.detailTitle}>基本信息</div>
          <Descriptions bordered size="small" column={3}>
            <Descriptions.Item label="订单号">{detail.orderNo}</Descriptions.Item>
            <Descriptions.Item label="下单时间">{detail.createdAt}</Descriptions.Item>
            <Descriptions.Item label="订单渠道">{detail.channel || '-'}</Descriptions.Item>
            <Descriptions.Item label="支付方式">
              {detail.paymentMethod ? (
                <Tag color={PAYMENT_METHOD_MAP[detail.paymentMethod]?.color}>
                  {PAYMENT_METHOD_MAP[detail.paymentMethod]?.text || detail.paymentMethod}
                </Tag>
              ) : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="支付状态">{detail.payStatus || '-'}</Descriptions.Item>
            <Descriptions.Item label="支付时间">{detail.paidAt || '-'}</Descriptions.Item>
            <Descriptions.Item label="备注" span={3}>{detail.remark || '无'}</Descriptions.Item>
          </Descriptions>

          {/* 客户与收货 */}
          <div className={pageStyles.detailTitle}>客户与收货信息</div>
          <Descriptions bordered size="small" column={3}>
            <Descriptions.Item label="客户名称">{detail.customerName}</Descriptions.Item>
            <Descriptions.Item label="会员等级">
              <Tag color={MEMBER_LEVEL_MAP[detail.memberLevel || 'normal']?.color}>
                {MEMBER_LEVEL_MAP[detail.memberLevel || 'normal']?.text || detail.memberLevel || '普通会员'}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="联系电话">{detail.receiverPhone || '-'}</Descriptions.Item>
            <Descriptions.Item label="收货人">{detail.receiverName || detail.customerName}</Descriptions.Item>
            <Descriptions.Item label="收货地址" span={2}>{detail.receiverAddress || '-'}</Descriptions.Item>
          </Descriptions>

          {/* 金额信息 */}
          <div className={pageStyles.detailTitle}>金额信息</div>
          <Descriptions bordered size="small" column={3}>
            <Descriptions.Item label="商品金额">{formatMoney(detail.productAmount)}</Descriptions.Item>
            <Descriptions.Item label="运费">{formatMoney(detail.freight)}</Descriptions.Item>
            <Descriptions.Item label="优惠金额">-{formatMoney(detail.discountAmount)}</Descriptions.Item>
            <Descriptions.Item label="优惠券">
              {detail.couponName
                ? `${detail.couponName}（-${formatMoney(detail.couponDiscount)}）`
                : '未使用'}
            </Descriptions.Item>
            <Descriptions.Item label="实付金额">
              <span className={pageStyles.money}>{formatMoney(detail.totalAmount)}</span>
            </Descriptions.Item>
            <Descriptions.Item label="发货时间">{detail.shippedAt || '-'}</Descriptions.Item>
            <Descriptions.Item label="完成时间">{detail.completedAt || detail.cancelledAt || '-'}</Descriptions.Item>
          </Descriptions>

          {/* 物流信息 */}
          {detail.logisticsNo && (
            <>
              <div className={pageStyles.detailTitle}>物流信息</div>
              <Descriptions bordered size="small" column={3}>
                <Descriptions.Item label="物流公司">{detail.logisticsCompany}</Descriptions.Item>
                <Descriptions.Item label="运单号">{detail.logisticsNo}</Descriptions.Item>
                <Descriptions.Item label="物流状态">
                  {detail.shipment ? (
                    <Tag color={SHIPMENT_STATUS_MAP[detail.shipment.status]?.color}>
                      {SHIPMENT_STATUS_MAP[detail.shipment.status]?.text || detail.shipment.status}
                    </Tag>
                  ) : '-'}
                </Descriptions.Item>
              </Descriptions>
            </>
          )}

          {/* 退款信息 */}
          {latestRefund && (
            <>
              <div className={pageStyles.detailTitle}>最新售后单</div>
              <Descriptions bordered size="small" column={3}>
                <Descriptions.Item label="退款单号">{latestRefund.refundNo}</Descriptions.Item>
                <Descriptions.Item label="退款金额">
                  <span className={pageStyles.money}>{formatMoney(latestRefund.amount)}</span>
                </Descriptions.Item>
                <Descriptions.Item label="退款状态">
                  <Tag color={REFUND_STATUS_MAP[latestRefund.status]?.color}>
                    {REFUND_STATUS_MAP[latestRefund.status]?.text || latestRefund.status}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="退款类型">
                  {REFUND_TYPE_MAP[latestRefund.type]?.text || latestRefund.type}
                </Descriptions.Item>
                <Descriptions.Item label="申请时间">{latestRefund.createdAt}</Descriptions.Item>
                <Descriptions.Item label="退款原因">{latestRefund.reason}</Descriptions.Item>
              </Descriptions>
            </>
          )}

          {/* 商品明细 */}
          <div className={pageStyles.detailTitle}>商品明细</div>
          {detail.items && detail.items.length > 0 ? (
            <Table
              rowKey={(r) => `${r.sku}-${r.spec}`}
              dataSource={detail.items}
              columns={itemColumns}
              pagination={false}
              size="small"
            />
          ) : (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无商品明细" />
          )}

          {/* 操作记录 */}
          <div className={pageStyles.detailTitle}>操作记录</div>
          <div className={pageStyles.timelineWrap}>
            {detail.timeline && detail.timeline.length > 0 ? (
              <Timeline
                items={[...detail.timeline].reverse().map((item) => ({
                  color: item.title.includes('取消') || item.title.includes('拒绝') ? 'red' : 'blue',
                  children: (
                    <div>
                      <div style={{ fontWeight: 500 }}>
                        {item.title}
                        <span className={pageStyles.subText} style={{ marginLeft: 8 }}>
                          {item.time} · {item.operator || '系统'}
                        </span>
                      </div>
                      {item.description && (
                        <div className={pageStyles.subText} style={{ marginTop: 2 }}>
                          {item.description}
                        </div>
                      )}
                    </div>
                  ),
                }))}
              />
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无操作记录" />
            )}
          </div>
        </Spin>
      )}
      <Divider style={{ margin: '8px 0 0' }} />
    </Drawer>
  );
};

export default OrderDetailDrawer;
