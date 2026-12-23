import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Card, Button, Table, Tag, Space, Input, Modal, Form, Select, Tree, Switch, message, Popconfirm, Row, Col, Alert, Typography,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SafetyOutlined, TeamOutlined, LockOutlined, AppstoreOutlined } from '@ant-design/icons';
import type { DataNode } from 'antd/es/tree';
import { StatCard } from '@/components/common';
import { roleApi, permissionApi } from '@/services/api';
import { DATA_SCOPE_MAP, ROLE_LEVEL_COLOR, PERMISSION_GROUP_LABELS } from '@/config/business';
import type { RoleRecord, PermissionRecord } from '@/types';
import pageStyles from '@/assets/styles/pages.module.less';
import styles from './Role.module.less';

const { TextArea } = Input;

const LEVEL_OPTIONS = [
  { value: 1, label: 'L1 决策层（超级管理员）' },
  { value: 2, label: 'L2 管理层（主管 / 审计）' },
  { value: 3, label: 'L3 执行层（运营编辑）' },
  { value: 4, label: 'L4 服务层（客服 / 查看者）' },
  { value: 5, label: 'L5 外部协作者' },
];

const RoleManagement: React.FC = () => {
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [permissions, setPermissions] = useState<PermissionRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RoleRecord | null>(null);
  const [form] = Form.useForm();

  const [permOpen, setPermOpen] = useState(false);
  const [permTarget, setPermTarget] = useState<RoleRecord | null>(null);
  const [checkedCodes, setCheckedCodes] = useState<string[]>([]);

  const loadRoles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await roleApi.getList();
      if (res.success && res.data) {
        const data = res.data as unknown;
        const list = Array.isArray(data)
          ? (data as RoleRecord[])
          : ((data as { list?: RoleRecord[] }).list || []);
        setRoles([...list].sort((a, b) => (a.level || 99) - (b.level || 99)));
      }
    } catch {
      message.error('角色加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPermissions = useCallback(async () => {
    try {
      const res = await permissionApi.getList();
      if (res.success && Array.isArray(res.data)) setPermissions(res.data as PermissionRecord[]);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadRoles();
    loadPermissions();
  }, [loadRoles, loadPermissions]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ level: 3, dataScope: 'department', status: 'active' });
    setModalOpen(true);
  };

  const openEdit = (record: RoleRecord) => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      label: record.label,
      level: record.level || 3,
      dataScope: record.dataScope || 'department',
      status: record.status || 'active',
      description: record.description,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      if (editing) {
        const res = await roleApi.update(editing.id, values);
        if (res.success) message.success('角色更新成功');
      } else {
        const res = await roleApi.create(values);
        if (res.success) message.success('角色新增成功');
      }
      setModalOpen(false);
      loadRoles();
    } catch {
      // validation
    }
  };

  const handleDelete = async (record: RoleRecord) => {
    try {
      const res = await roleApi.remove(record.id);
      if (res.success) {
        message.success('角色已删除');
        loadRoles();
      } else {
        message.error(res.message || '删除失败');
      }
    } catch {
      message.error('删除失败');
    }
  };

  const handleStatusChange = async (record: RoleRecord, checked: boolean) => {
    try {
      const res = await roleApi.update(record.id, { status: checked ? 'active' : 'disabled' });
      if (res.success) {
        message.success(checked ? '角色已启用' : '角色已停用');
        loadRoles();
      }
    } catch {
      message.error('操作失败');
    }
  };

  const openPermissions = (record: RoleRecord) => {
    setPermTarget(record);
    setCheckedCodes(record.permissions || []);
    setPermOpen(true);
  };

  const handlePermissionSave = async () => {
    if (!permTarget) return;
    try {
      const res = await roleApi.update(permTarget.id, { permissions: checkedCodes });
      if (res.success) {
        message.success(`已更新「${permTarget.label}」的权限配置`);
        setPermOpen(false);
        loadRoles();
      } else {
        message.error(res.message || '保存失败');
      }
    } catch {
      message.error('保存失败');
    }
  };

  const treeData: DataNode[] = useMemo(() => {
    const groups: Record<string, PermissionRecord[]> = {};
    permissions.forEach((perm) => {
      const group = perm.code.split(':')[0];
      if (!groups[group]) groups[group] = [];
      groups[group].push(perm);
    });
    return Object.entries(groups).map(([group, perms]) => ({
      title: `${PERMISSION_GROUP_LABELS[group] || group}（${perms.length}）`,
      key: `group:${group}`,
      selectable: false,
      children: perms.map((perm) => ({
        title: `${perm.name}  [${perm.code}]`,
        key: perm.code,
      })),
    }));
  }, [permissions]);

  const levelCount = useMemo(() => new Set(roles.map((r) => r.level || 1)).size, [roles]);

  const columns = useMemo(
    () => [
      {
        title: '角色等级',
        dataIndex: 'level',
        width: 150,
        render: (level: number, record: RoleRecord) => (
          <Tag color={ROLE_LEVEL_COLOR[level] || 'default'}>
            {record.levelName || `L${level} 级`}
          </Tag>
        ),
      },
      {
        title: '角色名称',
        dataIndex: 'label',
        width: 170,
        render: (label: string, record: RoleRecord) => (
          <div>
            <div style={{ fontWeight: 500 }}>{label}</div>
            <div className={pageStyles.subText}>{record.name}</div>
          </div>
        ),
      },
      {
        title: '数据范围',
        dataIndex: 'dataScope',
        width: 130,
        render: (scope: string) => (
          <Tag color={DATA_SCOPE_MAP[scope]?.color}>{DATA_SCOPE_MAP[scope]?.text || scope || '-'}</Tag>
        ),
      },
      {
        title: '权限项',
        key: 'permissions',
        width: 110,
        render: (_: unknown, record: RoleRecord) => (
          <a onClick={() => openPermissions(record)}>{(record.permissions || []).length} 项</a>
        ),
      },
      { title: '用户数', dataIndex: 'userCount', width: 90, render: (v: number) => `${v || 0} 人` },
      {
        title: '状态',
        dataIndex: 'status',
        width: 90,
        render: (status: string, record: RoleRecord) => (
          <Switch
            size="small"
            checked={status === 'active'}
            checkedChildren="启用"
            unCheckedChildren="停用"
            onChange={(checked) => handleStatusChange(record, checked)}
          />
        ),
      },
      {
        title: '描述',
        dataIndex: 'description',
        ellipsis: true,
        width: 240,
      },
      {
        title: '操作',
        key: 'action',
        width: 220,
        fixed: 'right' as const,
        render: (_: unknown, record: RoleRecord) => (
          <Space size={[2, 2]}>
            <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
            <Button type="link" size="small" icon={<LockOutlined />} onClick={() => openPermissions(record)}>权限分配</Button>
            {record.name !== 'admin' && (
              <Popconfirm
                title="确定删除该角色？"
                description="角色下存在用户时无法删除"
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
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  return (
    <div className={styles.role}>
      <Alert
        type="info"
        showIcon
        icon={<SafetyOutlined />}
        message="角色分级与数据权限"
        description="角色按 L1–L5 分级，每个角色可独立配置功能权限与数据范围。权限变更将在用户重新登录后生效。"
        style={{ marginBottom: 16 }}
      />

      <Row gutter={[16, 16]} className={pageStyles.statsRow}>
        <Col xs={24} sm={12} xl={6}>
          <StatCard title="角色总数" value={roles.length} suffix="个" icon={<SafetyOutlined />} color="#1890ff" />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <StatCard title="启用角色" value={roles.filter((r) => r.status === 'active').length} suffix="个" icon={<AppstoreOutlined />} color="#52c41a" />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <StatCard title="权限项总数" value={permissions.length} suffix="项" icon={<LockOutlined />} color="#722ed1" />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <StatCard title="角色层级" value={levelCount} suffix="层" icon={<TeamOutlined />} color="#13c2c2" footer="L1 决策层 — L4 服务层" />
        </Col>
      </Row>

      <Card
        title="角色列表"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新增角色
          </Button>
        }
      >
        <Table<RoleRecord>
          rowKey="id"
          loading={loading}
          dataSource={roles}
          columns={columns}
          pagination={false}
          scroll={{ x: 1250 }}
          size="small"
        />
      </Card>

      {/* 新增/编辑角色 */}
      <Modal
        title={editing ? '编辑角色' : '新增角色'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        width={560}
        destroyOnClose
      >
        <Form form={form} labelCol={{ span: 6 }} wrapperCol={{ span: 17 }}>
          <Form.Item name="name" label="角色标识" rules={[{ required: true, message: '请输入角色标识' }]}>
            <Input placeholder="如: ops_manager" disabled={!!editing} />
          </Form.Item>
          <Form.Item name="label" label="角色名称" rules={[{ required: true, message: '请输入角色名称' }]}>
            <Input placeholder="如: 运营主管" />
          </Form.Item>
          <Form.Item name="level" label="角色等级" rules={[{ required: true, message: '请选择角色等级' }]}>
            <Select options={LEVEL_OPTIONS} />
          </Form.Item>
          <Form.Item name="dataScope" label="数据范围" rules={[{ required: true }]}>
            <Select>
              {Object.entries(DATA_SCOPE_MAP).map(([key, meta]) => (
                <Select.Option key={key} value={key}>{meta.text}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="status" label="状态">
            <Select>
              <Select.Option value="active">启用</Select.Option>
              <Select.Option value="disabled">停用</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item name="description" label="角色描述">
            <TextArea rows={3} placeholder="请输入角色描述" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 权限分配 */}
      <Modal
        title={`权限分配${permTarget ? ` - ${permTarget.label}（${permTarget.levelName || ''}）` : ''}`}
        open={permOpen}
        onOk={handlePermissionSave}
        onCancel={() => setPermOpen(false)}
        okText="保存权限"
        cancelText="取消"
        width={620}
      >
        <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
          已选择 {checkedCodes.length} / {permissions.length} 项权限，勾选父级可一键选中该模块全部权限。
        </Typography.Paragraph>
        <div style={{ maxHeight: 460, overflowY: 'auto', border: '1px solid #f0f0f0', borderRadius: 6, padding: 12 }}>
          <Tree
            checkable
            defaultExpandAll
            treeData={treeData}
            checkedKeys={checkedCodes}
            onCheck={(keys) => {
              const arr = Array.isArray(keys) ? keys : keys.checked;
              setCheckedCodes(
                arr
                  .map((k) => String(k))
                  .filter((k) => !k.startsWith('group:') && permissions.some((p) => p.code === k))
              );
            }}
          />
        </div>
      </Modal>
    </div>
  );
};

export default RoleManagement;
