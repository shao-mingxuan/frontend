import React, { useMemo, useState, useEffect } from 'react';
import { Row, Col, Card, Spin, Segmented, Table, Tag, Empty, Typography } from 'antd';
import {
  ShoppingCartOutlined,
  DollarOutlined,
  CarOutlined,
  RollbackOutlined,
  AppstoreOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import type { EChartsOption } from 'echarts';
import { useNavigate } from 'react-router-dom';
import { EChartsWrapper, StatCard } from '@/components/common';
import { dashboardApi } from '@/services/api';
import { ORDER_STATUS_MAP, ORDER_CHANNEL_OPTIONS, formatMoney } from '@/config/business';
import type { OrderRecord, TodoItem } from '@/types';
import styles from './index.module.less';

const { Text } = Typography;

interface OverviewData {
  todayOrders: number;
  todayRevenue: number;
  totalOrders: number;
  totalRevenue: number;
  avgOrderValue: number;
  totalUsers: number;
  totalMembers: number;
  totalProducts: number;
  onSaleProducts: number;
  totalArticles: number;
  totalVisits: number;
  pendingShip: number;
  pendingRefund: number;
  logisticsException: number;
  lowStock: number;
  userGrowth: number;
  orderGrowth: number;
  revenueGrowth: number;
  visitGrowth: number;
  customerGrowth: number;
}

interface TrendData {
  labels: string[];
  visits: number[];
  orders: number[];
  revenue: number[];
}

interface OrderStatusItem {
  name: string;
  value: number;
  status: string;
}

interface ChannelItem {
  key: string;
  name: string;
  color: string;
  value: number;
  amount: number;
}

interface RankingData {
  topProducts: Array<{ name: string; sales: number; amount: number }>;
  topCustomers: Array<{ name: string; amount: number }>;
}

interface StockAlert {
  id: string;
  name: string;
  sku: string;
  stock: number;
  warningStock: number;
  categoryName: string;
}

const STATUS_CHART_COLORS: Record<string, string> = {
  pending: '#8c8c8c',
  paid: '#1890ff',
  shipped: '#13c2c2',
  completed: '#52c41a',
  cancelled: '#ff4d4f',
  refunding: '#faad14',
  refunded: '#722ed1',
};

const TODO_TAG_COLOR: Record<string, string> = {
  warning: 'orange',
  error: 'red',
  processing: 'blue',
};

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [trends, setTrends] = useState<TrendData | null>(null);
  const [orderStatus, setOrderStatus] = useState<OrderStatusItem[]>([]);
  const [channels, setChannels] = useState<ChannelItem[]>([]);
  const [recentOrders, setRecentOrders] = useState<Partial<OrderRecord>[]>([]);
  const [ranking, setRanking] = useState<RankingData | null>(null);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [stockAlerts, setStockAlerts] = useState<StockAlert[]>([]);
  const [trendPeriod, setTrendPeriod] = useState<string>('month');

  useEffect(() => {
    let mounted = true;
    const fetchAll = async () => {
      setLoading(true);
      try {
        const [
          overviewRes,
          trendsRes,
          statusRes,
          channelRes,
          recentRes,
          rankingRes,
          todosRes,
          stockRes,
        ] = await Promise.all([
          dashboardApi.getOverview(),
          dashboardApi.getTrends({ period: trendPeriod }),
          dashboardApi.getOrderStatus(),
          dashboardApi.getPaymentChannels(),
          dashboardApi.getRecentOrders(),
          dashboardApi.getRanking(),
          dashboardApi.getTodos(),
          dashboardApi.getStockAlerts(),
        ]);
        if (!mounted) return;
        if (overviewRes.success) setOverview(overviewRes.data as OverviewData);
        if (trendsRes.success) setTrends(trendsRes.data as TrendData);
        if (statusRes.success) setOrderStatus(statusRes.data as OrderStatusItem[]);
        if (channelRes.success) setChannels(channelRes.data as ChannelItem[]);
        if (recentRes.success) setRecentOrders(recentRes.data as Partial<OrderRecord>[]);
        if (rankingRes.success) setRanking(rankingRes.data as RankingData);
        if (todosRes.success) setTodos(todosRes.data as TodoItem[]);
        if (stockRes.success) setStockAlerts(stockRes.data as StockAlert[]);
      } catch {
        // 接口异常时保持空态
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchAll();
    return () => {
      mounted = false;
    };
  }, [trendPeriod]);

  /** 趋势图配置 */
  const trendOption: EChartsOption = useMemo(() => {
    if (!trends) return {};
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
      legend: { data: ['访问量', '订单量', '营收'] },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: { type: 'category', data: trends.labels },
      yAxis: [
        { type: 'value', name: '数量' },
        { type: 'value', name: '营收(元)', position: 'right' },
      ],
      series: [
        { name: '访问量', type: 'bar', data: trends.visits, itemStyle: { color: '#91caff' }, barMaxWidth: 20 },
        { name: '订单量', type: 'bar', data: trends.orders, itemStyle: { color: '#52c41a' }, barMaxWidth: 20 },
        { name: '营收', type: 'line', yAxisIndex: 1, data: trends.revenue, smooth: true, itemStyle: { color: '#faad14' } },
      ],
    };
  }, [trends]);

  /** 订单状态分布 */
  const statusOption: EChartsOption = useMemo(() => {
    if (!orderStatus.length) return {};
    return {
      tooltip: { trigger: 'item', formatter: '{b}: {c} 单 ({d}%)' },
      legend: { orient: 'vertical', right: 8, top: 'center' },
      series: [
        {
          name: '订单状态',
          type: 'pie',
          radius: ['45%', '70%'],
          center: ['38%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          data: orderStatus.map((item) => ({
            name: item.name,
            value: item.value,
            itemStyle: { color: STATUS_CHART_COLORS[item.status] || '#1890ff' },
          })),
        },
      ],
    };
  }, [orderStatus]);

  /** 支付渠道分布 */
  const channelOption: EChartsOption = useMemo(() => {
    if (!channels.length) return {};
    return {
      tooltip: { trigger: 'item', formatter: '{b}: {c} 笔 ({d}%)' },
      legend: { bottom: 0 },
      series: [
        {
          name: '支付渠道',
          type: 'pie',
          radius: ['40%', '68%'],
          center: ['50%', '45%'],
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          data: channels.map((item) => ({
            name: item.name,
            value: item.value,
            itemStyle: { color: item.color },
          })),
        },
      ],
    };
  }, [channels]);

  const recentColumns = [
    {
      title: '订单号',
      dataIndex: 'orderNo',
      width: 170,
      render: (v: string, record: Partial<OrderRecord>) => (
        <span className={styles.orderNo} onClick={() => navigate('/trade/order')}>
          {v}
        </span>
      ),
    },
    { title: '客户', dataIndex: 'customerName', width: 90 },
    {
      title: '金额',
      dataIndex: 'totalAmount',
      width: 110,
      render: (v: number) => formatMoney(v),
    },
    {
      title: '渠道',
      dataIndex: 'channel',
      width: 80,
      render: (v: string) => <Tag>{ORDER_CHANNEL_OPTIONS.includes(v) ? v : v || '-'}</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (status: string) => (
        <Tag color={ORDER_STATUS_MAP[status]?.color}>{ORDER_STATUS_MAP[status]?.text || status}</Tag>
      ),
    },
    { title: '下单时间', dataIndex: 'createdAt', width: 150 },
  ];

  const productRankCols = [
    { title: '排名', key: 'rank', width: 56, render: (_: unknown, __: unknown, idx: number) => idx + 1 },
    { title: '商品名称', dataIndex: 'name', key: 'name', ellipsis: true },
    { title: '销量', dataIndex: 'sales', key: 'sales', width: 80 },
    { title: '销售额', dataIndex: 'amount', key: 'amount', width: 110, render: (v: number) => formatMoney(v, 0) },
  ];

  const customerRankCols = [
    { title: '排名', key: 'rank', width: 56, render: (_: unknown, __: unknown, idx: number) => idx + 1 },
    { title: '会员名称', dataIndex: 'name', key: 'name' },
    { title: '累计消费', dataIndex: 'amount', key: 'amount', width: 130, render: (v: number) => formatMoney(v, 0) },
  ];

  if (loading && !overview) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 400 }}>
        <Spin size="large" tip="加载中..." />
      </div>
    );
  }

  return (
    <div className={styles.dashboard}>
      {/* 经营指标 */}
      <Row gutter={[16, 16]} className={styles.statsRow}>
        <Col xs={24} sm={12} lg={8} xl={4}>
          <StatCard
            title="今日订单"
            value={overview?.todayOrders ?? 0}
            suffix="笔"
            icon={<ShoppingCartOutlined />}
            color="#1890ff"
            footer={`累计 ${overview?.totalOrders ?? 0} 笔`}
            onClick={() => navigate('/trade/order')}
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={4}>
          <StatCard
            title="今日销售额"
            value={overview?.todayRevenue ?? 0}
            precision={2}
            prefix="¥"
            icon={<DollarOutlined />}
            color="#52c41a"
            trend={overview?.revenueGrowth}
            onClick={() => navigate('/trade/payment')}
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={4}>
          <StatCard
            title="待发货订单"
            value={overview?.pendingShip ?? 0}
            suffix="单"
            icon={<CarOutlined />}
            color="#faad14"
            footer="点击前往发货"
            onClick={() => navigate('/trade/order')}
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={4}>
          <StatCard
            title="待处理退款"
            value={overview?.pendingRefund ?? 0}
            suffix="单"
            icon={<RollbackOutlined />}
            color="#ff4d4f"
            footer="点击前往审核"
            onClick={() => navigate('/trade/refund')}
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={4}>
          <StatCard
            title="在售商品"
            value={overview?.onSaleProducts ?? 0}
            suffix="款"
            icon={<AppstoreOutlined />}
            color="#722ed1"
            footer={`商品总数 ${overview?.totalProducts ?? 0}`}
            onClick={() => navigate('/product/list')}
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={4}>
          <StatCard
            title="会员总数"
            value={overview?.totalMembers ?? 0}
            suffix="人"
            icon={<TeamOutlined />}
            color="#13c2c2"
            trend={overview?.customerGrowth}
            onClick={() => navigate('/member/list')}
          />
        </Col>
      </Row>

      {/* 趋势 & 订单状态 */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card
            title="交易趋势分析"
            extra={
              <Segmented
                options={[
                  { label: '按月', value: 'month' },
                  { label: '按周', value: 'week' },
                ]}
                value={trendPeriod}
                onChange={(v) => setTrendPeriod(String(v))}
              />
            }
          >
            <EChartsWrapper option={trendOption} height={330} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="订单状态分布">
            {orderStatus.length ? (
              <EChartsWrapper option={statusOption} height={330} />
            ) : (
              <Empty description="暂无订单数据" style={{ padding: '80px 0' }} />
            )}
          </Card>
        </Col>
      </Row>

      {/* 渠道 / 待办 / 库存预警 */}
      <Row gutter={[16, 16]} className={styles.sectionRow}>
        <Col xs={24} lg={8}>
          <Card title="支付渠道分布">
            {channels.length ? (
              <EChartsWrapper option={channelOption} height={280} />
            ) : (
              <Empty description="暂无支付数据" style={{ padding: '80px 0' }} />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="运营待办" extra={<Text type="secondary" style={{ fontSize: 12 }}>点击直达处理页</Text>}>
            <div style={{ height: 280, overflowY: 'auto' }}>
              {todos.map((item) => (
                <div
                  key={item.key}
                  className={styles.listItem}
                  onClick={() => navigate(item.path)}
                >
                  <div className={styles.listInfo}>
                    <div className={styles.listTitle}>{item.title}</div>
                    <div className={styles.listDesc}>{item.desc}</div>
                  </div>
                  <Tag color={TODO_TAG_COLOR[item.type] || 'blue'} style={{ marginRight: 0 }}>
                    {item.count}
                  </Tag>
                </div>
              ))}
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="库存预警" extra={<Text type="secondary" style={{ fontSize: 12 }}>库存低于预警值</Text>}>
            <div style={{ height: 280, overflowY: 'auto' }}>
              {stockAlerts.length === 0 ? (
                <Empty description="库存充足" style={{ padding: '60px 0' }} />
              ) : (
                stockAlerts.map((item) => (
                  <div
                    key={item.id}
                    className={styles.listItem}
                    onClick={() => navigate('/product/list')}
                  >
                    <div className={styles.listInfo}>
                      <div className={styles.listTitle}>{item.name}</div>
                      <div className={styles.listDesc}>{item.categoryName}</div>
                    </div>
                    <Tag color={item.stock <= 5 ? 'red' : 'orange'} style={{ marginRight: 0 }}>
                      剩余 {item.stock}
                    </Tag>
                  </div>
                ))
              )}
            </div>
          </Card>
        </Col>
      </Row>

      {/* 最新订单 */}
      <Row gutter={[16, 16]} className={styles.sectionRow}>
        <Col xs={24}>
          <Card
            title="最新订单"
            extra={
              <a onClick={() => navigate('/trade/order')}>查看全部订单</a>
            }
          >
            <Table
              dataSource={recentOrders}
              columns={recentColumns}
              pagination={false}
              size="small"
              rowKey="id"
              scroll={{ x: 800 }}
            />
          </Card>
        </Col>
      </Row>

      {/* 排行 */}
      {ranking && (
        <Row gutter={[16, 16]} className={styles.sectionRow}>
          <Col xs={24} lg={12}>
            <Card title="热销商品排行" size="small">
              <Table
                dataSource={ranking.topProducts}
                columns={productRankCols}
                pagination={false}
                size="small"
                rowKey="name"
              />
            </Card>
          </Col>
          <Col xs={24} lg={12}>
            <Card title="高价值会员排行" size="small">
              <Table
                dataSource={ranking.topCustomers}
                columns={customerRankCols}
                pagination={false}
                size="small"
                rowKey="name"
              />
            </Card>
          </Col>
        </Row>
      )}
    </div>
  );
};

export default Dashboard;
