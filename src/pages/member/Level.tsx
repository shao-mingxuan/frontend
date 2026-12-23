import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Card, Button, Table, Tag, Space, Modal, Form, Input, InputNumber, Select, message, Popconfirm, Row, Col, Alert, Typography,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, CrownOutlined, TeamOutlined, PercentageOutlined, StarOutlined } from '@ant-design/icons';
import { StatCard } from '@/components/common';
import { usePermission } from '@/hooks';
import { memberLevelApi } from '@/services/api';
import type { MemberLevel } from '@/types';
import pageStyles from '@/assets/styles/pages.module.less';

const { TextArea } = Input;

const COLOR_OPTIONS = [
  { value: '#8c8c8c', label: '经典灰（普通）' },
  { value: '#8fa3b0', label: '银灰（银卡）' },
  { value: '#d4a017', label: '鎏金（金卡）' },
  { value: '#5b8ff9', label: '星蓝（铂金）' },
  { value: '#722ed1', label: '魅紫（钻石）' },
  { value: '#2b2b2b', label: '曜黑（黑金）' },
  { value: '#cf1322', label: '中国红' },
];

const MemberLevelManagement: React.FC = () => {
  const { can } = usePermission();
  const canWrite = can('member:level') || can('member:write');

  const [levels, setLevels] = useState<MemberLevel[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MemberLevel | null>(null);
  const [form] = Form.useForm();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memberLevelApi.getList();
      if (res.success && Array.isArray(res.data)) setLevels(res.data as MemberLevel[]);
    } catch {
      message.error('会员等级加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sortedLevels = useMemo(() => [...levels].sort((a, b) => a.rank - b.rank), [levels]);

  const totalMembers = useMemo(
    () => levels.reduce((sum, lv) => sum + (lv.memberCount || 0), 0),
    [levels]
  );

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      rank: sortedLevels.length + 1,
      minGrowth: 0,
      discount: 100,
      color: '#1890ff',
      benefits: [],
      status: 'active',
    });
    setModalOpen(true);
  };

  const openEdit = (record: MemberLevel) => {
    setEditing(record);
    form.setFieldsValue({ ...record, benefits: record.benefits || [] });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      if (editing) {
        const res = await memberLevelApi.update(editing.id, values);
        if (res.success) message.success('等级更新成功');
      } else {
        const res = await memberLevelApi.create(values);
        if (res.success) message.success('等级新增成功');
      }
      setModalOpen(false);
      loadData();
    } catch {
      // validation
    }
  };

  const handleDelete = async (record: MemberLevel) => {
    try {
      const res = await memberLevelApi.remove(record.id);
      if (res.success) {
        message.success('删除成功');
        loadData();
      } else {
        message.error(res.message || '删除失败');
      }
    } catch {
      message.error('删除失败');
    }
  };

  const columns = [
    {
      title: '等级',
      dataIndex: 'rank',
      width: 90,
      render: (rank: number) => <Tag color="geekblue">L{rank}</Tag>,
    },
    {
      title: '等级名称',
      dataIndex: 'name',
      width: 150,
      render: (name: string, record: MemberLevel) => (
        <Space>
          <CrownOutlined style={{ color: record.color }} />
          <span style={{ color: record.color, fontWeight: 600 }}>{name}</span>
          <span className={pageStyles.subText}>({record.code})</span>
        </Space>
      ),
    },
    {
      title: '所需成长值',
      dataIndex: 'minGrowth',
      width: 130,
      render: (v: number) => (v || 0).toLocaleString(),
    },
    {
      title: '会员折扣',
      dataIndex: 'discount',
      width: 110,
      render: (discount: number) =>
        discount < 100 ? <Tag color="red">{(discount / 10).toFixed(1).replace(/\.0$/, '')} 折</Tag> : <Tag>无折扣</Tag>,
    },
    {
      title: '等级权益',
      dataIndex: 'benefits',
      render: (benefits: string[]) => (
        <Space size={[4, 4]} wrap>
          {(benefits || []).length ? benefits.map((b) => <Tag key={b} color="blue">{b}</Tag>) : '-'}
        </Space>
      ),
    },
    {
      title: '会员数',
      dataIndex: 'memberCount',
      width: 100,
      render: (v: number) => `${v || 0} 人`,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 80,
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : 'default'}>{status === 'active' ? '启用' : '停用'}</Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 170,
      fixed: 'right' as const,
      render: (_: unknown, record: MemberLevel) => (
        <Space size={[2, 2]}>
          {canWrite && (
            <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
          )}
          {canWrite && (
            <Popconfirm
              title="确定删除该等级？"
              description="等级下仍有会员时无法删除"
              onConfirm={() => handleDelete(record)}
              okText="确定"
              cancelText="取消"
            >
              <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Alert
        type="info"
        showIcon
        message="会员等级体系"
        description="会员等级按成长值门槛划分，等级越高享受的折扣与权益越丰富。可在会员列表中手动调整会员等级。"
        style={{ marginBottom: 16 }}
      />

      <Row gutter={[16, 16]} className={pageStyles.statsRow}>
        <Col xs={24} sm={12} xl={6}>
          <StatCard title="等级数量" value={levels.length} suffix="级" icon={<StarOutlined />} color="#1890ff" />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <StatCard title="覆盖会员" value={totalMembers} suffix="人" icon={<TeamOutlined />} color="#13c2c2" />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <StatCard
            title="最高等级"
            value={sortedLevels[sortedLevels.length - 1]?.name || '-'}
            icon={<CrownOutlined />}
            color={sortedLevels[sortedLevels.length - 1]?.color || '#faad14'}
            footer={`成长值门槛 ${(sortedLevels[sortedLevels.length - 1]?.minGrowth || 0).toLocaleString()}`}
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <StatCard
            title="最高会员折扣"
            value={Math.min(...sortedLevels.map((lv) => lv.discount || 100), 100)}
            suffix="%"
            icon={<PercentageOutlined />}
            color="#cf1322"
            footer="折扣率越低优惠越大"
          />
        </Col>
      </Row>

      {/* 等级阶梯 */}
      <Row gutter={[16, 16]} className={pageStyles.statsRow}>
        {sortedLevels.map((lv) => (
          <Col xs={24} sm={12} lg={8} xl={4} key={lv.id}>
            <Card
              size="small"
              hoverable
              style={{ borderTop: `3px solid ${lv.color}`, height: '100%' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ color: lv.color, fontWeight: 600, fontSize: 15 }}>
                  <CrownOutlined /> {lv.name}
                </span>
                <Tag color="geekblue">L{lv.rank}</Tag>
              </div>
              <div className={pageStyles.subText} style={{ marginBottom: 6 }}>
                成长值 ≥ {lv.minGrowth.toLocaleString()}
              </div>
              <div style={{ marginBottom: 8 }}>
                {lv.discount < 100 ? (
                  <Tag color="red">会员 {(lv.discount / 10).toFixed(1).replace(/\.0$/, '')} 折</Tag>
                ) : (
                  <Tag>无折扣</Tag>
                )}
                <Tag color="cyan">{(lv.memberCount || 0).toLocaleString()} 人</Tag>
              </div>
              <div>
                {(lv.benefits || []).slice(0, 3).map((b) => (
                  <Tag key={b} style={{ marginBottom: 4 }}>{b}</Tag>
                ))}
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Card
        title="等级配置"
        extra={
          canWrite ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新增等级</Button>
          ) : (
            <Typography.Text type="secondary">当前账号仅有查看权限</Typography.Text>
          )
        }
      >
        <Table
          rowKey="id"
          dataSource={sortedLevels}
          columns={columns}
          loading={loading}
          pagination={false}
          scroll={{ x: 1150 }}
          size="small"
        />
      </Card>

      <Modal
        title={editing ? '编辑会员等级' : '新增会员等级'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        width={600}
        destroyOnClose
      >
        <Form form={form} labelCol={{ span: 6 }} wrapperCol={{ span: 17 }}>
          <Form.Item
            name="code"
            label="等级编码"
            rules={[{ required: true, message: '请输入等级编码' }]}
          >
            <Input placeholder="如 normal / silver / gold" disabled={!!editing} />
          </Form.Item>
          <Form.Item name="name" label="等级名称" rules={[{ required: true, message: '请输入等级名称' }]}>
            <Input placeholder="如 金卡会员" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="rank" label="等级序号" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} min={1} precision={0} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="minGrowth" label="成长值门槛" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} min={0} precision={0} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="discount"
                label="会员折扣"
                rules={[{ required: true }]}
                extra="填 100 表示无折扣，95 表示 95 折"
              >
                <InputNumber style={{ width: '100%' }} min={50} max={100} precision={0} addonAfter="%" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="color" label="主题色" rules={[{ required: true }]}>
                <Select>
                  {COLOR_OPTIONS.map((c) => (
                    <Select.Option key={c.value} value={c.value}>{c.label}</Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="benefits" label="等级权益">
            <Select mode="tags" placeholder="输入权益后回车添加" tokenSeparators={[',']} />
          </Form.Item>
          <Form.Item name="description" label="等级说明">
            <TextArea rows={2} placeholder="请输入等级说明" />
          </Form.Item>
          <Form.Item name="status" label="状态">
            <Select>
              <Select.Option value="active">启用</Select.Option>
              <Select.Option value="disabled">停用</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default MemberLevelManagement;
