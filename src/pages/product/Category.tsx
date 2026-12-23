import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Card, Button, Table, Tag, Space, Modal, Form, Input, InputNumber, Select, message, Popconfirm, Alert, Typography,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, FolderOutlined, AppstoreOutlined } from '@ant-design/icons';
import { usePermission } from '@/hooks';
import { productApi } from '@/services/api';
import type { ProductCategory } from '@/types';
import pageStyles from '@/assets/styles/pages.module.less';

const CategoryManagement: React.FC = () => {
  const { can } = usePermission();
  const canWrite = can('product:category') || can('product:write');

  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductCategory | null>(null);
  const [form] = Form.useForm();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await productApi.getCategories();
      if (res.success && Array.isArray(res.data)) setCategories(res.data as ProductCategory[]);
    } catch {
      message.error('分类加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const topCategories = useMemo(
    () => categories.filter((c) => !c.parentId).sort((a, b) => (a.sort || 0) - (b.sort || 0)),
    [categories]
  );

  const treeData = useMemo(
    () =>
      topCategories.map((parent) => {
        const children = categories
          .filter((c) => c.parentId === parent.id)
          .sort((a, b) => (a.sort || 0) - (b.sort || 0));
        const totalCount = (parent.productCount || 0) + children.reduce((sum, c) => sum + (c.productCount || 0), 0);
        return { ...parent, productCount: totalCount, children };
      }),
    [categories, topCategories]
  );

  const openCreate = (parentId?: string) => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ parentId: parentId || '', sort: 1, status: 'active' });
    setModalOpen(true);
  };

  const openEdit = (record: ProductCategory) => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      parentId: record.parentId || '',
      sort: record.sort,
      status: record.status,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const payload = { ...values, parentId: values.parentId || null };
      if (editing) {
        const res = await productApi.updateCategory(editing.id, payload);
        if (res.success) message.success('分类更新成功');
      } else {
        const res = await productApi.createCategory(payload);
        if (res.success) message.success('分类新增成功');
      }
      setModalOpen(false);
      loadData();
    } catch {
      // validation
    }
  };

  const handleDelete = async (record: ProductCategory) => {
    try {
      const res = await productApi.removeCategory(record.id);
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
      title: '分类名称',
      dataIndex: 'name',
      render: (name: string, record: ProductCategory) => (
        <Space>
          {record.parentId ? <AppstoreOutlined style={{ color: '#8c8c8c' }} /> : <FolderOutlined style={{ color: '#1677ff' }} />}
          <span style={{ fontWeight: record.parentId ? 400 : 500 }}>{name}</span>
        </Space>
      ),
    },
    {
      title: '层级',
      dataIndex: 'parentId',
      width: 110,
      render: (parentId: string | null) =>
        parentId ? <Tag color="blue">二级分类</Tag> : <Tag color="geekblue">一级分类</Tag>,
    },
    { title: '排序', dataIndex: 'sort', width: 90 },
    {
      title: '商品数量',
      dataIndex: 'productCount',
      width: 110,
      render: (count: number) => <Tag color={count > 0 ? 'cyan' : 'default'}>{count || 0} 款</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : 'default'}>{status === 'active' ? '启用' : '停用'}</Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 260,
      render: (_: unknown, record: ProductCategory) => (
        <Space size={[2, 2]}>
          {canWrite && !record.parentId && (
            <Button type="link" size="small" icon={<PlusOutlined />} onClick={() => openCreate(record.id)}>
              新增子分类
            </Button>
          )}
          {canWrite && (
            <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>
              编辑
            </Button>
          )}
          {canWrite && (
            <Popconfirm
              title="确定删除该分类？"
              description="分类下存在子分类或商品时无法删除"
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
        message="商品分类采用二级结构"
        description="一级分类用于导航与搜索筛选，二级分类用于商品归集。删除分类前需先移除其下的子分类与商品。"
        style={{ marginBottom: 16 }}
      />
      <Card
        title="商品分类树"
        extra={
          canWrite ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => openCreate()}>
              新增一级分类
            </Button>
          ) : (
            <Typography.Text type="secondary">当前账号仅有查看权限</Typography.Text>
          )
        }
      >
        <Table
          rowKey="id"
          dataSource={treeData}
          columns={columns}
          loading={loading}
          pagination={false}
          defaultExpandAllRows
          expandable={{ defaultExpandAllRows: true }}
          size="small"
        />
      </Card>

      <Modal
        title={editing ? '编辑分类' : '新增分类'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        width={520}
        destroyOnClose
      >
        <Form form={form} labelCol={{ span: 6 }} wrapperCol={{ span: 17 }}>
          <Form.Item name="name" label="分类名称" rules={[{ required: true, message: '请输入分类名称' }]}>
            <Input placeholder="请输入分类名称" />
          </Form.Item>
          <Form.Item name="parentId" label="上级分类">
            <Select placeholder="留空为一级分类" allowClear>
              <Select.Option value="">无（一级分类）</Select.Option>
              {topCategories
                .filter((c) => !editing || c.id !== editing.id)
                .map((cat) => (
                  <Select.Option key={cat.id} value={cat.id}>{cat.name}</Select.Option>
                ))}
            </Select>
          </Form.Item>
          <Form.Item name="sort" label="排序" rules={[{ required: true, message: '请输入排序值' }]}>
            <InputNumber style={{ width: '100%' }} min={0} precision={0} />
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

export default CategoryManagement;
