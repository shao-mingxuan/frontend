import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  Button,
  Tag,
  Space,
  Input,
  Select,
  Modal,
  Form,
  message,
  Popconfirm,
  Descriptions,
} from 'antd';
import { PlusOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons';
import { SearchTable } from '@/components/common';
import type { TableQueryParams, PaginatedData, EmailRecord, FileRecord } from '@/types';
import { emailApi, fileApi } from '@/services/api';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const parseRecipients = (raw: string): string[] =>
  (raw || '')
    .split(/[,;，；\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);

const EmailNotification: React.FC = () => {
  const [sendOpen, setSendOpen] = useState(false);
  const [detailVisible, setDetailVisible] = useState(false);
  const [detailRecord, setDetailRecord] = useState<EmailRecord | null>(null);
  const [fileOptions, setFileOptions] = useState<{ label: string; value: string }[]>([]);
  const [form] = Form.useForm();
  const refreshRef = useRef<(() => void) | null>(null);

  const fetchData = useCallback(
    async (params: TableQueryParams): Promise<PaginatedData<EmailRecord>> => {
      const res = await emailApi.getList(params);
      if (res.success && res.data) return res.data as PaginatedData<EmailRecord>;
      return { list: [], total: 0, current: 1, pageSize: 20 };
    },
    []
  );

  const openSend = async () => {
    form.resetFields();
    setSendOpen(true);
    try {
      const res = await fileApi.getList({ current: 1, pageSize: 100 });
      if (res.success && res.data) {
        const list = (res.data as PaginatedData<FileRecord>).list;
        setFileOptions(list.map((file) => ({ label: file.name, value: file.id })));
      }
    } catch {}
  };

  const handleSend = async () => {
    try {
      const values = await form.validateFields();
      const res = await emailApi.send({
        to: parseRecipients(values.to),
        subject: values.subject,
        content: values.content,
        attachmentIds: values.attachmentIds || [],
      });
      if (res.success) {
        const count = (res.data as { count?: number } | undefined)?.count ?? 0;
        message.success(`已模拟发送 ${count} 封邮件`);
        setSendOpen(false);
        refreshRef.current?.();
      }
    } catch {}
  };

  const handleDelete = async (record: EmailRecord) => {
    try {
      const res = await emailApi.remove(record.id);
      if (res.success) {
        message.success('已删除邮件记录');
      }
    } catch {
      message.error('删除失败');
    }
  };

  const handleBatchDelete = async (keys: React.Key[]) => {
    try {
      for (const key of keys) await emailApi.remove(String(key));
      message.success(`已批量删除 ${keys.length} 条邮件记录`);
    } catch {
      message.error('批量删除失败');
    }
  };

  const columns = useMemo(
    () => [
      { title: '主题', dataIndex: 'subject', width: 260, ellipsis: true },
      { title: '收件人', dataIndex: 'to', width: 220, ellipsis: true },
      {
        title: '附件',
        dataIndex: 'attachmentNames',
        width: 200,
        ellipsis: true,
        render: (names: string[]) => (names?.length ? names.join('、') : '-'),
      },
      {
        title: '状态',
        dataIndex: 'status',
        width: 100,
        render: (status: string) =>
          status === 'sent' ? <Tag color="green">已发送</Tag> : <Tag>{status}</Tag>,
      },
      { title: '发送人', dataIndex: 'sender', width: 100 },
      { title: '发送时间', dataIndex: 'sentAt', width: 170 },
      {
        title: '操作',
        key: 'action',
        width: 180,
        fixed: 'right' as const,
        render: (_: unknown, record: EmailRecord) => (
          <Space>
            <Button
              type="link"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => {
                setDetailRecord(record);
                setDetailVisible(true);
              }}
            >
              详情
            </Button>
            <Popconfirm title="确定删除此邮件记录?" onConfirm={() => handleDelete(record)} okText="确定" cancelText="取消">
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
    { name: 'keyword', label: '关键字', render: <Input placeholder="主题 / 收件人 / 正文" allowClear />, span: 6 },
    {
      name: 'status',
      label: '状态',
      render: (
        <Select placeholder="请选择" allowClear style={{ width: '100%' }}>
          <Select.Option value="sent">已发送</Select.Option>
        </Select>
      ),
      span: 6,
    },
  ];

  return (
    <>
      <SearchTable<EmailRecord>
        fetchData={fetchData}
        columns={columns}
        searchFields={searchFields}
        onAdd={openSend}
        onBatchDelete={handleBatchDelete}
        refreshRef={refreshRef}
        scroll={{ x: 1200 }}
      />

      {/* 发送邮件 */}
      <Modal
        title="发送邮件（模拟发送）"
        open={sendOpen}
        onOk={handleSend}
        onCancel={() => setSendOpen(false)}
        width={620}
        forceRender
      >
        <Form form={form} labelCol={{ span: 5 }} wrapperCol={{ span: 18 }}>
          <Form.Item
            name="to"
            label="收件人"
            extra="多个邮箱用逗号、分号或换行分隔"
            rules={[
              { required: true, message: '请输入收件人邮箱' },
              {
                validator: (_, value) => {
                  const list = parseRecipients(value);
                  if (!list.length) return Promise.reject(new Error('请输入收件人邮箱'));
                  const invalid = list.filter((addr) => !EMAIL_RE.test(addr));
                  if (invalid.length) {
                    return Promise.reject(new Error(`邮箱格式不正确：${invalid.join('、')}`));
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <Input.TextArea rows={2} placeholder="例如：a@example.com, b@example.com" />
          </Form.Item>
          <Form.Item name="subject" label="主题" rules={[{ required: true, message: '请输入邮件主题' }]}>
            <Input placeholder="请输入邮件主题" maxLength={100} />
          </Form.Item>
          <Form.Item name="content" label="正文" rules={[{ required: true, message: '请输入邮件正文' }]}>
            <Input.TextArea rows={4} placeholder="请输入邮件正文" />
          </Form.Item>
          <Form.Item name="attachmentIds" label="附件">
            <Select
              mode="multiple"
              allowClear
              placeholder="选择已上传的文件作为附件（可选）"
              options={fileOptions}
              optionFilterProp="label"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* 邮件详情 */}
      <Modal
        title="邮件详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        footer={null}
        width={640}
      >
        {detailRecord && (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="主题">{detailRecord.subject}</Descriptions.Item>
            <Descriptions.Item label="收件人">{detailRecord.to}</Descriptions.Item>
            <Descriptions.Item label="正文">{detailRecord.content}</Descriptions.Item>
            <Descriptions.Item label="附件">
              {detailRecord.attachmentNames?.length ? detailRecord.attachmentNames.join('、') : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="发送人">{detailRecord.sender}</Descriptions.Item>
            <Descriptions.Item label="发送时间">{detailRecord.sentAt}</Descriptions.Item>
          </Descriptions>
        )}
      </Modal>
    </>
  );
};

export default EmailNotification;
