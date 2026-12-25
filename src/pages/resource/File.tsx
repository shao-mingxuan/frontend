import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  Button,
  Tag,
  Space,
  Input,
  Modal,
  Form,
  message,
  Popconfirm,
  Upload,
  InputNumber,
  Radio,
} from 'antd';
import type { UploadProps } from 'antd';
import {
  UploadOutlined,
  EditOutlined,
  DeleteOutlined,
  DownloadOutlined,
  FontSizeOutlined,
} from '@ant-design/icons';
import { SearchTable } from '@/components/common';
import type { TableQueryParams, PaginatedData, FileRecord } from '@/types';
import { fileApi } from '@/services/api';

const formatSize = (size: number) => {
  if (!size) return '0 B';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(2)} MB`;
};

const FileManagement: React.FC = () => {
  const [selectedKeys, setSelectedKeys] = useState<React.Key[]>([]);
  const [uploading, setUploading] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renamingRecord, setRenamingRecord] = useState<FileRecord | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [renameForm] = Form.useForm();
  const [batchForm] = Form.useForm();
  const batchMode = Form.useWatch('mode', batchForm);
  const refreshRef = useRef<(() => void) | null>(null);
  const clearSelectionRef = useRef<(() => void) | null>(null);

  const fetchData = useCallback(
    async (params: TableQueryParams): Promise<PaginatedData<FileRecord>> => {
      const res = await fileApi.getList(params);
      if (res.success && res.data) return res.data as PaginatedData<FileRecord>;
      return { list: [], total: 0, current: 1, pageSize: 20 };
    },
    []
  );

  const uploadFiles = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);
    try {
      const res = await fileApi.upload(files);
      if (res.success) {
        const count = (res.data as FileRecord[] | undefined)?.length ?? files.length;
        message.success(`成功上传 ${count} 个文件`);
        refreshRef.current?.();
      }
    } catch {
      message.error('上传失败');
    } finally {
      setUploading(false);
    }
  };

  // 多选文件时只在最后一个文件触发一次批量上传
  const beforeUpload: UploadProps['beforeUpload'] = (file, fileList) => {
    if (file === fileList[fileList.length - 1]) {
      uploadFiles(fileList as unknown as File[]);
    }
    return false;
  };

  const openRename = (record: FileRecord) => {
    setRenamingRecord(record);
    renameForm.setFieldsValue({ name: record.name });
    setRenameOpen(true);
  };

  const submitRename = async () => {
    try {
      const values = await renameForm.validateFields();
      if (!renamingRecord) return;
      const res = await fileApi.rename(renamingRecord.id, values.name);
      if (res.success) {
        message.success('重命名成功');
        setRenameOpen(false);
        refreshRef.current?.();
      }
    } catch {}
  };

  const openBatchRename = () => {
    batchForm.setFieldsValue({ mode: 'prefix', prefix: 'file_', start: 1, padding: 2, search: '', replace: '' });
    setBatchOpen(true);
  };

  const submitBatchRename = async () => {
    if (selectedKeys.length === 0) {
      message.warning('请先选择要重命名的文件');
      return;
    }
    try {
      const values = await batchForm.validateFields();
      const res = await fileApi.batchRename({
        ids: selectedKeys.map(String),
        mode: values.mode,
        prefix: values.prefix,
        start: values.start,
        padding: values.padding,
        search: values.search,
        replace: values.replace,
      });
      if (res.success) {
        const count = (res.data as { count?: number } | undefined)?.count ?? 0;
        message.success(`已重命名 ${count} 个文件`);
        setBatchOpen(false);
        clearSelectionRef.current?.();
        refreshRef.current?.();
      }
    } catch {}
  };

  const handleDownload = async (record: FileRecord) => {
    try {
      const blob = await fileApi.download(record.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = record.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      message.error('下载失败');
    }
  };

  const handleDelete = async (record: FileRecord) => {
    try {
      const res = await fileApi.remove(record.id);
      if (res.success) {
        message.success(`已删除文件：${record.name}`);
        clearSelectionRef.current?.();
        refreshRef.current?.();
      }
    } catch {
      message.error('删除失败');
    }
  };

  const columns = useMemo(
    () => [
      { title: '文件名', dataIndex: 'name', width: 280, ellipsis: true },
      {
        title: '类型',
        dataIndex: 'ext',
        width: 90,
        render: (ext: string) => (ext ? <Tag color="blue">{ext}</Tag> : '-'),
      },
      { title: '大小', dataIndex: 'size', width: 110, render: (size: number) => formatSize(size) },
      { title: '上传人', dataIndex: 'uploader', width: 110 },
      { title: '上传时间', dataIndex: 'createdAt', width: 170 },
      { title: '更新时间', dataIndex: 'updatedAt', width: 170 },
      {
        title: '操作',
        key: 'action',
        width: 240,
        fixed: 'right' as const,
        render: (_: unknown, record: FileRecord) => (
          <Space>
            <Button type="link" size="small" icon={<DownloadOutlined />} onClick={() => handleDownload(record)}>
              下载
            </Button>
            <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openRename(record)}>
              重命名
            </Button>
            <Popconfirm title="确定删除此文件?" onConfirm={() => handleDelete(record)} okText="确定" cancelText="取消">
              <Button type="link" size="small" danger icon={<DeleteOutlined />}>
                删除
              </Button>
            </Popconfirm>
          </Space>
        ),
      },
    ],
    []
  );

  const searchFields = [
    { name: 'name', label: '文件名', render: <Input placeholder="请输入文件名" allowClear />, span: 6 },
    { name: 'ext', label: '类型', render: <Input placeholder="如 txt / pdf" allowClear />, span: 6 },
  ];

  const toolbarExtra = (
    <>
      <Upload multiple showUploadList={false} beforeUpload={beforeUpload}>
        <Button type="primary" icon={<UploadOutlined />} loading={uploading}>
          上传文件
        </Button>
      </Upload>
      <Button
        icon={<FontSizeOutlined />}
        disabled={selectedKeys.length === 0}
        onClick={openBatchRename}
      >
        批量重命名{selectedKeys.length > 0 ? ` (${selectedKeys.length})` : ''}
      </Button>
    </>
  );

  return (
    <>
      <SearchTable<FileRecord>
        fetchData={fetchData}
        columns={columns}
        searchFields={searchFields}
        showAddButton={false}
        showBatchDelete={false}
        onSelectionChange={setSelectedKeys}
        toolbarExtra={toolbarExtra}
        refreshRef={refreshRef}
        clearSelectionRef={clearSelectionRef}
        scroll={{ x: 1300 }}
      />

      {/* 单文件重命名 */}
      <Modal
        title="重命名文件"
        open={renameOpen}
        onOk={submitRename}
        onCancel={() => setRenameOpen(false)}
        forceRender
      >
        <Form form={renameForm} layout="vertical">
          <Form.Item
            name="name"
            label="新文件名"
            rules={[{ required: true, message: '请输入新的文件名' }]}
            extra="不填写扩展名时自动沿用原扩展名"
          >
            <Input placeholder="请输入新的文件名" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 批量重命名 */}
      <Modal
        title={`批量重命名（已选 ${selectedKeys.length} 个文件）`}
        open={batchOpen}
        onOk={submitBatchRename}
        onCancel={() => setBatchOpen(false)}
        forceRender
      >
        <Form form={batchForm} layout="vertical">
          <Form.Item name="mode" label="重命名方式">
            <Radio.Group>
              <Radio value="prefix">前缀 + 序号</Radio>
              <Radio value="replace">查找替换</Radio>
            </Radio.Group>
          </Form.Item>

          {batchMode === 'replace' ? (
            <>
              <Form.Item
                name="search"
                label="查找内容"
                rules={[{ required: true, message: '请输入要查找的内容' }]}
              >
                <Input placeholder="原文件名中包含的文本" />
              </Form.Item>
              <Form.Item name="replace" label="替换为" extra="留空表示删除查找内容">
                <Input placeholder="替换后的文本" />
              </Form.Item>
            </>
          ) : (
            <>
              <Form.Item
                name="prefix"
                label="文件名前缀"
                rules={[{ required: true, message: '请输入文件名前缀' }]}
              >
                <Input placeholder="例如：report_" />
              </Form.Item>
              <Space size="large">
                <Form.Item name="start" label="起始序号">
                  <InputNumber min={0} />
                </Form.Item>
                <Form.Item name="padding" label="补零位数">
                  <InputNumber min={1} max={6} />
                </Form.Item>
              </Space>
              <div style={{ color: '#888', fontSize: 12 }}>
                示例：report_01.pdf、report_02.pdf（保留原扩展名）
              </div>
            </>
          )}
        </Form>
      </Modal>
    </>
  );
};

export default FileManagement;
