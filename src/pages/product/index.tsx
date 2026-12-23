import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button, Tag, Space, Input, Select, Modal, Form, InputNumber, message, Popconfirm, Drawer, Descriptions, Row, Col, Typography,
} from 'antd';
import {
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  ShoppingOutlined,
  CheckCircleOutlined,
  StopOutlined,
  WarningOutlined,
  DatabaseOutlined,
  RiseOutlined,
} from '@ant-design/icons';
import { SearchTable, StatCard } from '@/components/common';
import { usePermission } from '@/hooks';
import { productApi } from '@/services/api';
import { PRODUCT_STATUS_MAP, formatMoney } from '@/config/business';
import type { TableQueryParams, PaginatedData, ProductRecord, ProductCategory } from '@/types';
import pageStyles from '@/assets/styles/pages.module.less';

interface ProductStats {
  total: number;
  onSale: number;
  offShelf: number;
  draft: number;
  lowStock: number;
  totalStock: number;
  stockValue: number;
  totalSales: number;
  categories: number;
}

const { TextArea } = Input;

const ProductManagement: React.FC = () => {
  const { can } = usePermission();
  const canWrite = can('product:write');
  const refreshRef = useRef<(() => void) | null>(null);

  const [stats, setStats] = useState<ProductStats | null>(null);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRecord | null>(null);
  const [form] = Form.useForm();

  const [stockOpen, setStockOpen] = useState(false);
  const [stockTarget, setStockTarget] = useState<ProductRecord | null>(null);
  const [stockForm] = Form.useForm();

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<ProductRecord | null>(null);

  const loadStats = useCallback(async () => {
    try {
      const res = await productApi.getStats();
      if (res.success && res.data) setStats(res.data as ProductStats);
    } catch {
      // ignore
    }
  }, []);

  const loadCategories = useCallback(async () => {
    try {
      const res = await productApi.getCategories();
      if (res.success && Array.isArray(res.data)) setCategories(res.data as ProductCategory[]);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadStats();
    loadCategories();
  }, [loadStats, loadCategories]);

  const refreshAll = useCallback(() => {
    loadStats();
    refreshRef.current?.();
  }, [loadStats]);

  const fetchData = useCallback(
    async (params: TableQueryParams): Promise<PaginatedData<ProductRecord>> => {
      const res = await productApi.getList(params);
      if (res.success && res.data) return res.data as PaginatedData<ProductRecord>;
      return { list: [], total: 0, current: 1, pageSize: 20 };
    },
    []
  );

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ status: 'draft', stock: 0, warningStock: 20, tags: [] });
    setModalOpen(true);
  };

  const openEdit = (record: ProductRecord) => {
    setEditing(record);
    form.setFieldsValue({ ...record, tags: record.tags || [] });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      if (editing) {
        const res = await productApi.update(editing.id, values);
        if (res.success) message.success('商品更新成功');
      } else {
        const res = await productApi.create(values);
        if (res.success) message.success('商品新增成功');
      }
      setModalOpen(false);
      refreshAll();
    } catch {
      // validation
    }
  };

  const handleTransition = async (record: ProductRecord) => {
    const action = record.status === 'on_sale' ? 'off_shelf' : 'on_sale';
    try {
      const res = await productApi.transition(record.id, action);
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

  const handleDelete = async (record: ProductRecord) => {
    try {
      const res = await productApi.remove(record.id);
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

  const openStock = (record: ProductRecord) => {
    setStockTarget(record);
    stockForm.setFieldsValue({ stock: record.stock });
    setStockOpen(true);
  };

  const handleStockSubmit = async () => {
    if (!stockTarget) return;
    try {
      const values = await stockForm.validateFields();
      const res = await productApi.adjustStock(stockTarget.id, { stock: values.stock });
      if (res.success) {
        message.success(res.message || '库存已更新');
        setStockOpen(false);
        refreshAll();
      } else {
        message.error(res.message || '更新失败');
      }
    } catch {
      // validation
    }
  };

  const openDetail = (record: ProductRecord) => {
    setDetail(record);
    setDetailOpen(true);
  };

  const leafCategories = useMemo(() => categories.filter((c) => c.parentId), [categories]);
  const parentCategories = useMemo(() => categories.filter((c) => !c.parentId), [categories]);

  const columns = useMemo(
    () => [
      {
        title: '商品信息',
        dataIndex: 'name',
        width: 260,
        fixed: 'left' as const,
        render: (name: string, record: ProductRecord) => (
          <div className={pageStyles.productCell}>
            <span className={pageStyles.productThumb}><ShoppingOutlined /></span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 500, cursor: 'pointer' }} onClick={() => openDetail(record)}>
                {name}
              </div>
              <div className={pageStyles.subText}>{record.sku}</div>
            </div>
          </div>
        ),
      },
      { title: '分类', dataIndex: 'categoryName', width: 170 },
      { title: '品牌', dataIndex: 'brand', width: 90 },
      {
        title: '售价',
        dataIndex: 'price',
        width: 110,
        render: (v: number) => <span className={pageStyles.money}>{formatMoney(v)}</span>,
      },
      {
        title: '成本价',
        dataIndex: 'costPrice',
        width: 110,
        render: (v: number) => formatMoney(v),
      },
      {
        title: '库存',
        dataIndex: 'stock',
        width: 100,
        render: (stock: number, record: ProductRecord) =>
          stock <= (record.warningStock || 20) ? (
            <Tag color={stock <= 5 ? 'red' : 'orange'}>
              {stock} · 预警
            </Tag>
          ) : (
            stock
          ),
      },
      { title: '销量', dataIndex: 'sales', width: 90 },
      {
        title: '状态',
        dataIndex: 'status',
        width: 90,
        render: (status: string) => (
          <Tag color={PRODUCT_STATUS_MAP[status]?.color}>{PRODUCT_STATUS_MAP[status]?.text || status}</Tag>
        ),
      },
      { title: '创建时间', dataIndex: 'createdAt', width: 160 },
      {
        title: '操作',
        key: 'action',
        width: 250,
        fixed: 'right' as const,
        render: (_: unknown, record: ProductRecord) => (
          <Space size={[2, 2]} wrap>
            <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openDetail(record)}>详情</Button>
            {canWrite && (
              <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
            )}
            {canWrite && (
              <Popconfirm
                title={record.status === 'on_sale' ? '确定下架该商品？' : '确定上架该商品？'}
                onConfirm={() => handleTransition(record)}
                okText="确定"
                cancelText="取消"
              >
                <Button type="link" size="small">
                  {record.status === 'on_sale' ? '下架' : '上架'}
                </Button>
              </Popconfirm>
            )}
            {canWrite && (
              <Button type="link" size="small" onClick={() => openStock(record)}>库存</Button>
            )}
            {canWrite && (
              <Popconfirm title="确定删除该商品？" onConfirm={() => handleDelete(record)} okText="确定" cancelText="取消">
                <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
              </Popconfirm>
            )}
          </Space>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canWrite, leafCategories]
  );

  const searchFields = [
    { name: 'name', label: '商品名称', render: <Input placeholder="请输入商品名称" allowClear />, span: 6 },
    {
      name: 'categoryId',
      label: '商品分类',
      span: 6,
      render: (
        <Select placeholder="全部分类" allowClear style={{ width: '100%' }}>
          {parentCategories.map((parent) => (
            <Select.Option key={parent.id} value={parent.id}>{parent.name}</Select.Option>
          ))}
        </Select>
      ),
    },
    { name: 'brand', label: '品牌', render: <Input placeholder="请输入品牌" allowClear />, span: 6 },
    {
      name: 'status',
      label: '商品状态',
      span: 6,
      render: (
        <Select placeholder="全部状态" allowClear style={{ width: '100%' }}>
          {Object.entries(PRODUCT_STATUS_MAP).map(([key, meta]) => (
            <Select.Option key={key} value={key}>{meta.text}</Select.Option>
          ))}
        </Select>
      ),
    },
  ];

  const onSaleRate = stats && stats.total > 0 ? Math.round((stats.onSale / stats.total) * 100) : 0;

  return (
    <>
      <Row gutter={[16, 16]} className={pageStyles.statsRow}>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="商品总数" value={stats?.total ?? 0} suffix="款" icon={<ShoppingOutlined />} color="#1890ff" footer={`${stats?.categories ?? 0} 个一级分类`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="在售商品" value={stats?.onSale ?? 0} suffix="款" icon={<CheckCircleOutlined />} color="#52c41a" footer={`在售占比 ${onSaleRate}%`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="已下架 / 草稿" value={(stats?.offShelf ?? 0) + (stats?.draft ?? 0)} suffix="款" icon={<StopOutlined />} color="#8c8c8c" footer={`下架 ${stats?.offShelf ?? 0} · 草稿 ${stats?.draft ?? 0}`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="库存预警" value={stats?.lowStock ?? 0} suffix="款" icon={<WarningOutlined />} color="#ff4d4f" footer="库存低于预警值" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="库存总量" value={stats?.totalStock ?? 0} suffix="件" icon={<DatabaseOutlined />} color="#13c2c2" footer={`库存货值 ${formatMoney(stats?.stockValue ?? 0, 0)}`} />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="累计销量" value={stats?.totalSales ?? 0} suffix="件" icon={<RiseOutlined />} color="#722ed1" footer="全部商品累计" />
        </Col>
      </Row>

      <SearchTable<ProductRecord>
        fetchData={fetchData}
        columns={columns}
        searchFields={searchFields}
        onAdd={openCreate}
        showAddButton={canWrite}
        showBatchDelete={false}
        refreshRef={refreshRef}
        scroll={{ x: 1500 }}
      />

      {/* 新增/编辑商品 */}
      <Modal
        title={editing ? '编辑商品' : '新增商品'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        width={680}
        destroyOnClose
      >
        <Form form={form} labelCol={{ span: 6 }} wrapperCol={{ span: 17 }}>
          <Form.Item name="name" label="商品名称" rules={[{ required: true, message: '请输入商品名称' }]}>
            <Input placeholder="请输入商品名称" />
          </Form.Item>
          <Form.Item name="sku" label="商品 SKU">
            <Input placeholder="留空将自动生成" />
          </Form.Item>
          <Form.Item name="categoryId" label="商品分类" rules={[{ required: true, message: '请选择商品分类' }]}>
            <Select placeholder="请选择商品分类">
              {leafCategories.map((cat) => (
                <Select.Option key={cat.id} value={cat.id}>{cat.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="brand" label="品牌">
            <Input placeholder="请输入品牌" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="price" label="售价" rules={[{ required: true, message: '请输入售价' }]}>
                <InputNumber style={{ width: '100%' }} min={0} precision={2} prefix="¥" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="costPrice" label="成本价">
                <InputNumber style={{ width: '100%' }} min={0} precision={2} prefix="¥" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="stock" label="库存" rules={[{ required: true, message: '请输入库存' }]}>
                <InputNumber style={{ width: '100%' }} min={0} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="warningStock" label="预警库存">
                <InputNumber style={{ width: '100%' }} min={0} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="status" label="商品状态" rules={[{ required: true }]}>
            <Select>
              {Object.entries(PRODUCT_STATUS_MAP).map(([key, meta]) => (
                <Select.Option key={key} value={key}>{meta.text}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="tags" label="商品标签">
            <Select mode="tags" placeholder="输入后回车添加标签" tokenSeparators={[',']} />
          </Form.Item>
          <Form.Item name="description" label="商品描述">
            <TextArea rows={3} placeholder="请输入商品描述" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 库存调整 */}
      <Modal
        title={`库存调整${stockTarget ? ` - ${stockTarget.name}` : ''}`}
        open={stockOpen}
        onOk={handleStockSubmit}
        onCancel={() => setStockOpen(false)}
        okText="确认调整"
        cancelText="取消"
        destroyOnClose
      >
        <Form form={stockForm} labelCol={{ span: 6 }} wrapperCol={{ span: 16 }}>
          <Form.Item label="当前库存">
            <span>{stockTarget?.stock ?? 0} 件（预警值 {stockTarget?.warningStock ?? 20}）</span>
          </Form.Item>
          <Form.Item name="stock" label="调整后库存" rules={[{ required: true, message: '请输入库存数量' }]}>
            <InputNumber style={{ width: '100%' }} min={0} precision={0} addonAfter="件" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 商品详情 */}
      <Drawer title="商品详情" open={detailOpen} onClose={() => setDetailOpen(false)} width={680}>
        {detail && (
          <>
            <div className={pageStyles.drawerHeader}>
              <div>
                <div className={pageStyles.drawerOrderNo}>{detail.name}</div>
                <div className={pageStyles.subText}>{detail.sku}</div>
              </div>
              <Tag color={PRODUCT_STATUS_MAP[detail.status]?.color}>
                {PRODUCT_STATUS_MAP[detail.status]?.text || detail.status}
              </Tag>
            </div>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="商品分类">{detail.categoryName}</Descriptions.Item>
              <Descriptions.Item label="品牌">{detail.brand || '-'}</Descriptions.Item>
              <Descriptions.Item label="售价">
                <span className={pageStyles.money}>{formatMoney(detail.price)}</span>
              </Descriptions.Item>
              <Descriptions.Item label="成本价">{formatMoney(detail.costPrice)}</Descriptions.Item>
              <Descriptions.Item label="当前库存">
                {detail.stock} 件（预警值 {detail.warningStock}）
              </Descriptions.Item>
              <Descriptions.Item label="累计销量">{detail.sales} 件</Descriptions.Item>
              <Descriptions.Item label="创建时间">{detail.createdAt}</Descriptions.Item>
              <Descriptions.Item label="更新时间">{detail.updatedAt}</Descriptions.Item>
              <Descriptions.Item label="商品标签" span={2}>
                {(detail.tags || []).length > 0
                  ? (detail.tags || []).map((tag) => <Tag key={tag} color="blue">{tag}</Tag>)
                  : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="商品描述" span={2}>{detail.description || '-'}</Descriptions.Item>
            </Descriptions>
            <Typography.Paragraph type="secondary" style={{ marginTop: 16, fontSize: 12 }}>
              毛利估算：{formatMoney(detail.price - detail.costPrice)} / 件
            </Typography.Paragraph>
          </>
        )}
      </Drawer>
    </>
  );
};

export default ProductManagement;
