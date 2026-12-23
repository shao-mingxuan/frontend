import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button, Tag, Space, Input, Select, Modal, Form, InputNumber, message, Popconfirm, Drawer, Descriptions, Row, Col, Table, Alert,
} from 'antd';
import {
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  TeamOutlined,
  CrownOutlined,
  UserAddOutlined,
  DatabaseOutlined,
  RiseOutlined,
  SwapOutlined,
  PlusCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { SearchTable, StatCard } from '@/components/common';
import { usePermission } from '@/hooks';
import { memberApi, memberLevelApi } from '@/services/api';
import {
  MEMBER_LEVEL_MAP,
  MEMBER_STATUS_MAP,
  MEMBER_SOURCE_OPTIONS,
  ORDER_STATUS_MAP,
  formatMoney,
} from '@/config/business';
import type { TableQueryParams, PaginatedData, MemberRecord, MemberLevel, OrderRecord } from '@/types';
import pageStyles from '@/assets/styles/pages.module.less';

interface MemberStats {
  total: number;
  active: number;
  highLevel: number;
  newThisMonth: number;
  totalPurchase: number;
  totalPoints: number;
  levelDistribution: Array<{ code: string; name: string; color: string; count: number }>;
}

const { TextArea } = Input;

const MemberManagement: React.FC = () => {
  const navigate = useNavigate();
  const { can } = usePermission();
  const canWrite = can('member:write');
  const refreshRef = useRef<(() => void) | null>(null);

  const [stats, setStats] = useState<MemberStats | null>(null);
  const [levels, setLevels] = useState<MemberLevel[]>([]);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<MemberRecord | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MemberRecord | null>(null);
  const [form] = Form.useForm();

  const [levelOpen, setLevelOpen] = useState(false);
  const [levelTarget, setLevelTarget] = useState<MemberRecord | null>(null);
  const [levelForm] = Form.useForm();

  const [pointsOpen, setPointsOpen] = useState(false);
  const [pointsTarget, setPointsTarget] = useState<MemberRecord | null>(null);
  const [pointsForm] = Form.useForm();

  const loadStats = useCallback(async () => {
    try {
      const res = await memberApi.getStats();
      if (res.success && res.data) setStats(res.data as MemberStats);
    } catch {
      // ignore
    }
  }, []);

  const loadLevels = useCallback(async () => {
    try {
      const res = await memberLevelApi.getList();
      if (res.success && Array.isArray(res.data)) setLevels(res.data as MemberLevel[]);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadStats();
    loadLevels();
  }, [loadStats, loadLevels]);

  const refreshAll = useCallback(() => {
    loadStats();
    refreshRef.current?.();
  }, [loadStats]);

  const fetchData = useCallback(
    async (params: TableQueryParams): Promise<PaginatedData<MemberRecord>> => {
      const res = await memberApi.getList(params);
      if (res.success && res.data) return res.data as PaginatedData<MemberRecord>;
      return { list: [], total: 0, current: 1, pageSize: 20 };
    },
    []
  );

  const levelInfo = (record: MemberRecord) => {
    const code = record.memberLevel || record.level || 'normal';
    const fromApi = levels.find((lv) => lv.code === code);
    return {
      text: record.levelName || fromApi?.name || MEMBER_LEVEL_MAP[code]?.text || code,
      color: record.levelColor || fromApi?.color || MEMBER_LEVEL_MAP[code]?.color || 'default',
    };
  };

  const openDetail = async (record: MemberRecord) => {
    setDetail(record);
    setDetailOpen(true);
    try {
      const res = await memberApi.getDetail(record.id);
      if (res.success && res.data) setDetail(res.data as MemberRecord);
    } catch {
      // ignore
    }
  };

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ memberLevel: 'normal', status: 'active', source: '官网', growth: 0, points: 0, totalPurchase: 0 });
    setModalOpen(true);
  };

  const openEdit = (record: MemberRecord) => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      phone: record.phone,
      email: record.email,
      company: record.company,
      memberLevel: record.memberLevel || record.level || 'normal',
      source: record.source,
      status: record.status,
      growth: record.growth,
      points: record.points,
      totalPurchase: record.totalPurchase,
      remark: record.remark,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      if (editing) {
        const res = await memberApi.update(editing.id, values);
        if (res.success) message.success('会员信息已更新');
      } else {
        const res = await memberApi.create(values);
        if (res.success) message.success('会员新增成功');
      }
      setModalOpen(false);
      refreshAll();
    } catch {
      // validation
    }
  };

  const handleDelete = async (record: MemberRecord) => {
    try {
      const res = await memberApi.remove(record.id);
      if (res.success) {
        message.success('会员已删除');
        refreshAll();
      } else {
        message.error(res.message || '删除失败');
      }
    } catch {
      message.error('删除失败');
    }
  };

  const openLevel = (record: MemberRecord) => {
    setLevelTarget(record);
    levelForm.setFieldsValue({ levelCode: record.memberLevel || record.level || 'normal', reason: '' });
    setLevelOpen(true);
  };

  const handleLevelSubmit = async () => {
    if (!levelTarget) return;
    try {
      const values = await levelForm.validateFields();
      const res = await memberApi.changeLevel(levelTarget.id, values);
      if (res.success) {
        message.success(res.message || '会员等级已调整');
        setLevelOpen(false);
        refreshAll();
      } else {
        message.error(res.message || '调整失败');
      }
    } catch {
      // validation
    }
  };

  const openPoints = (record: MemberRecord) => {
    setPointsTarget(record);
    pointsForm.setFieldsValue({ delta: 100, reason: '' });
    setPointsOpen(true);
  };

  const handlePointsSubmit = async () => {
    if (!pointsTarget) return;
    try {
      const values = await pointsForm.validateFields();
      const res = await memberApi.adjustPoints(pointsTarget.id, values);
      if (res.success) {
        message.success(res.message || '积分已调整');
        setPointsOpen(false);
        refreshAll();
      } else {
        message.error(res.message || '调整失败');
      }
    } catch {
      // validation
    }
  };

  const columns = useMemo(
    () => [
      {
        title: '会员',
        dataIndex: 'name',
        width: 200,
        fixed: 'left' as const,
        render: (name: string, record: MemberRecord) => {
          const info = levelInfo(record);
          return (
            <div className={pageStyles.memberCell}>
              <span
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  background: info.color === 'default' ? '#bfbfbf' : info.color,
                  color: '#fff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                {name.slice(0, 1)}
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 500, cursor: 'pointer' }} onClick={() => openDetail(record)}>{name}</div>
                <div className={pageStyles.subText}>{record.phone}</div>
              </div>
            </div>
          );
        },
      },
      {
        title: '会员等级',
        dataIndex: 'memberLevel',
        width: 110,
        render: (_: unknown, record: MemberRecord) => {
          const info = levelInfo(record);
          return <Tag color={info.color}>{info.text}</Tag>;
        },
      },
      {
        title: '成长值',
        dataIndex: 'growth',
        width: 110,
        sorter: true,
        render: (v: number) => (v || 0).toLocaleString(),
      },
      {
        title: '积分',
        dataIndex: 'points',
        width: 100,
        sorter: true,
        render: (v: number) => (v || 0).toLocaleString(),
      },
      {
        title: '订单数',
        dataIndex: 'orderCount',
        width: 90,
        sorter: true,
        render: (v: number) => `${v || 0} 单`,
      },
      {
        title: '累计消费',
        dataIndex: 'totalPurchase',
        width: 130,
        sorter: true,
        render: (v: number) => <span className={pageStyles.money}>{formatMoney(v || 0)}</span>,
      },
      { title: '来源', dataIndex: 'source', width: 90 },
      {
        title: '状态',
        dataIndex: 'status',
        width: 90,
        render: (status: string) => (
          <Tag color={MEMBER_STATUS_MAP[status]?.color}>{MEMBER_STATUS_MAP[status]?.text || status}</Tag>
        ),
      },
      { title: '注册时间', dataIndex: 'createdAt', width: 120 },
      {
        title: '操作',
        key: 'action',
        width: 290,
        fixed: 'right' as const,
        render: (_: unknown, record: MemberRecord) => (
          <Space size={[2, 2]} wrap>
            <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openDetail(record)}>详情</Button>
            {canWrite && (
              <Button type="link" size="small" icon={<SwapOutlined />} onClick={() => openLevel(record)}>调级</Button>
            )}
            {canWrite && (
              <Button type="link" size="small" icon={<PlusCircleOutlined />} onClick={() => openPoints(record)}>积分</Button>
            )}
            {canWrite && (
              <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
            )}
            {canWrite && (
              <Popconfirm title="确定删除该会员？" onConfirm={() => handleDelete(record)} okText="确定" cancelText="取消">
                <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
              </Popconfirm>
            )}
          </Space>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canWrite, levels]
  );

  const searchFields = [
    { name: 'keyword', label: '关键词', render: <Input placeholder="姓名/手机/邮箱/公司" allowClear />, span: 6 },
    {
      name: 'memberLevel',
      label: '会员等级',
      span: 6,
      render: (
        <Select placeholder="全部等级" allowClear style={{ width: '100%' }}>
          {levels.map((lv) => (
            <Select.Option key={lv.code} value={lv.code}>{lv.name}</Select.Option>
          ))}
        </Select>
      ),
    },
    {
      name: 'status',
      label: '会员状态',
      span: 6,
      render: (
        <Select placeholder="全部状态" allowClear style={{ width: '100%' }}>
          {Object.entries(MEMBER_STATUS_MAP).map(([key, meta]) => (
            <Select.Option key={key} value={key}>{meta.text}</Select.Option>
          ))}
        </Select>
      ),
    },
    {
      name: 'source',
      label: '注册来源',
      span: 6,
      render: (
        <Select placeholder="全部来源" allowClear style={{ width: '100%' }}>
          {MEMBER_SOURCE_OPTIONS.map((s) => (
            <Select.Option key={s} value={s}>{s}</Select.Option>
          ))}
        </Select>
      ),
    },
  ];

  const recentOrderColumns = [
    { title: '订单号', dataIndex: 'orderNo', key: 'orderNo' },
    {
      title: '金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      render: (v: number) => <span className={pageStyles.money}>{formatMoney(v)}</span>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (v: string) => (
        <Tag color={ORDER_STATUS_MAP[v]?.color}>{ORDER_STATUS_MAP[v]?.text || v}</Tag>
      ),
    },
    { title: '下单时间', dataIndex: 'createdAt', key: 'createdAt' },
  ];

  return (
    <>
      <Row gutter={[16, 16]} className={pageStyles.statsRow}>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="会员总数" value={stats?.total ?? 0} suffix="人" icon={<TeamOutlined />} color="#1890ff" footer={`本月新增 ${stats?.newThisMonth ?? 0} 人`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="活跃会员" value={stats?.active ?? 0} suffix="人" icon={<UserAddOutlined />} color="#52c41a" footer="状态正常会员" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="高等级会员" value={stats?.highLevel ?? 0} suffix="人" icon={<CrownOutlined />} color="#faad14" footer="金卡及以上等级" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="累计消费" value={stats?.totalPurchase ?? 0} precision={0} prefix="¥" icon={<RiseOutlined />} color="#cf1322" footer="全部会员消费总额" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="累计积分" value={stats?.totalPoints ?? 0} suffix="分" icon={<DatabaseOutlined />} color="#722ed1" footer="会员积分余额" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="最高等级会员" value={stats?.levelDistribution?.[stats.levelDistribution.length - 1]?.count ?? 0} suffix="人" icon={<CrownOutlined />} color="#2b2b2b" footer={stats?.levelDistribution?.[stats.levelDistribution.length - 1]?.name || '-'} />
        </Col>
      </Row>

      <SearchTable<MemberRecord>
        fetchData={fetchData}
        columns={columns}
        searchFields={searchFields}
        onAdd={openCreate}
        showAddButton={canWrite}
        showBatchDelete={false}
        refreshRef={refreshRef}
        scroll={{ x: 1550 }}
      />

      {/* 新增/编辑会员 */}
      <Modal
        title={editing ? '编辑会员' : '新增会员'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        width={640}
        destroyOnClose
      >
        <Form form={form} labelCol={{ span: 6 }} wrapperCol={{ span: 17 }}>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="name" label="会员姓名" rules={[{ required: true, message: '请输入姓名' }]}>
                <Input placeholder="请输入姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="phone" label="手机号" rules={[{ required: true, message: '请输入手机号' }]}>
                <Input placeholder="请输入手机号" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="email" label="邮箱">
                <Input placeholder="请输入邮箱" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="company" label="公司">
                <Input placeholder="请输入公司名称" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="memberLevel" label="会员等级" rules={[{ required: true }]}>
                <Select>
                  {levels.map((lv) => (
                    <Select.Option key={lv.code} value={lv.code}>{lv.name}</Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="source" label="注册来源">
                <Select>
                  {MEMBER_SOURCE_OPTIONS.map((s) => (
                    <Select.Option key={s} value={s}>{s}</Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="growth" label="成长值">
                <InputNumber style={{ width: '100%' }} min={0} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="points" label="积分">
                <InputNumber style={{ width: '100%' }} min={0} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="totalPurchase" label="累计消费">
                <InputNumber style={{ width: '100%' }} min={0} prefix="¥" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="status" label="状态">
                <Select>
                  <Select.Option value="active">正常</Select.Option>
                  <Select.Option value="disabled">停用</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="remark" label="备注">
            <TextArea rows={2} placeholder="请输入备注" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 调整等级 */}
      <Modal
        title={`调整会员等级${levelTarget ? ` - ${levelTarget.name}` : ''}`}
        open={levelOpen}
        onOk={handleLevelSubmit}
        onCancel={() => setLevelOpen(false)}
        okText="确认调整"
        cancelText="取消"
        destroyOnClose
      >
        <Form form={levelForm} labelCol={{ span: 6 }} wrapperCol={{ span: 17 }}>
          <Form.Item label="当前等级">
            <span>{levelTarget ? levelInfo(levelTarget).text : '-'}</span>
          </Form.Item>
          <Form.Item name="levelCode" label="目标等级" rules={[{ required: true, message: '请选择目标等级' }]}>
            <Select>
              {levels.map((lv) => (
                <Select.Option key={lv.code} value={lv.code}>
                  {lv.name}（成长值≥{lv.minGrowth}，{lv.discount < 100 ? `${lv.discount / 10}折` : '无折扣'}）
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="reason" label="调整原因">
            <TextArea rows={3} placeholder="请输入调整原因" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 调整积分 */}
      <Modal
        title={`调整积分${pointsTarget ? ` - ${pointsTarget.name}` : ''}`}
        open={pointsOpen}
        onOk={handlePointsSubmit}
        onCancel={() => setPointsOpen(false)}
        okText="确认调整"
        cancelText="取消"
        destroyOnClose
      >
        <Form form={pointsForm} labelCol={{ span: 6 }} wrapperCol={{ span: 17 }}>
          <Form.Item label="当前积分">
            <span>{(pointsTarget?.points ?? 0).toLocaleString()} 分</span>
          </Form.Item>
          <Form.Item
            name="delta"
            label="变动积分"
            rules={[{ required: true, message: '请输入积分变动值' }]}
            extra="正数为增加积分，负数为扣减积分"
          >
            <InputNumber style={{ width: '100%' }} precision={0} />
          </Form.Item>
          <Form.Item name="reason" label="调整原因">
            <Input placeholder="如：活动奖励 / 人工修正" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 会员详情 */}
      <Drawer title="会员详情" open={detailOpen} onClose={() => setDetailOpen(false)} width={760}>
        {detail && (
          <>
            <div className={pageStyles.drawerHeader}>
              <div>
                <div className={pageStyles.drawerOrderNo}>{detail.name}</div>
                <div className={pageStyles.subText}>
                  {detail.phone} · 注册于 {detail.createdAt}
                </div>
              </div>
              <Space>
                <Tag color={levelInfo(detail).color}>{levelInfo(detail).text}</Tag>
                <Tag color={MEMBER_STATUS_MAP[detail.status]?.color}>
                  {MEMBER_STATUS_MAP[detail.status]?.text || detail.status}
                </Tag>
              </Space>
            </div>

            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message={`当前等级权益：${levels.find((lv) => lv.code === (detail.memberLevel || detail.level))?.benefits?.join(' / ') || '注册即享'}`}
              description={`会员折扣：${levels.find((lv) => lv.code === (detail.memberLevel || detail.level))?.discount === 100 ? '无折扣' : `${(levels.find((lv) => lv.code === (detail.memberLevel || detail.level))?.discount || 100) / 10} 折`}`}
            />

            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="会员姓名">{detail.name}</Descriptions.Item>
              <Descriptions.Item label="手机号">{detail.phone}</Descriptions.Item>
              <Descriptions.Item label="邮箱">{detail.email || '-'}</Descriptions.Item>
              <Descriptions.Item label="公司">{detail.company || '-'}</Descriptions.Item>
              <Descriptions.Item label="成长值">{(detail.growth || 0).toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="积分">{(detail.points || 0).toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="订单数">{detail.orderCount || 0} 单</Descriptions.Item>
              <Descriptions.Item label="累计消费">
                <span className={pageStyles.money}>{formatMoney(detail.totalPurchase || 0)}</span>
              </Descriptions.Item>
              <Descriptions.Item label="注册来源">{detail.source}</Descriptions.Item>
              <Descriptions.Item label="最近下单">{detail.lastOrderAt || '-'}</Descriptions.Item>
            </Descriptions>

            <div className={pageStyles.detailTitle}>最近订单</div>
            <Table<OrderRecord>
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={detail.recentOrders || []}
              columns={recentOrderColumns}
              onRow={() => ({ onClick: () => navigate('/trade/order'), style: { cursor: 'pointer' } })}
            />
          </>
        )}
      </Drawer>
    </>
  );
};

export default MemberManagement;
