import React, { useCallback, useEffect, useState } from 'react';
import { Card, Tabs, Form, Input, InputNumber, Switch, Button, message, Spin, Row, Col } from 'antd';
import {
  SettingOutlined,
  BellOutlined,
  SafetyOutlined,
  ShopOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { usePermission } from '@/hooks';
import { settingsApi } from '@/services/api';
import styles from './index.module.less';

const SystemSettings: React.FC = () => {
  const { can } = usePermission();
  const canWrite = can('system:config');
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await settingsApi.get();
      if (res.success && res.data) form.setFieldsValue(res.data);
    } catch {
      message.error('系统设置加载失败');
    } finally {
      setLoading(false);
    }
  }, [form]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const res = await settingsApi.update(values);
      if (res.success) message.success(res.message || '系统设置已保存');
    } catch {
      // validation
    } finally {
      setSaving(false);
    }
  };

  const items = [
    {
      key: 'basic',
      label: (
        <span><SettingOutlined /> 基本设置</span>
      ),
      children: (
        <Row gutter={24}>
          <Col xs={24} lg={12}>
            <Form.Item name="siteName" label="站点名称" rules={[{ required: true, message: '请输入站点名称' }]}>
              <Input placeholder="请输入站点名称" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="servicePhone" label="客服热线">
              <Input placeholder="请输入客服热线" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="defaultPageSize" label="默认分页条数">
              <InputNumber style={{ width: '100%' }} min={10} max={100} precision={0} addonAfter="条/页" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="maintenanceMode" label="维护模式" valuePropName="checked" extra="开启后前台仅展示维护提示">
              <Switch checkedChildren="开启" unCheckedChildren="关闭" />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
    {
      key: 'trade',
      label: (
        <span><ShopOutlined /> 交易设置</span>
      ),
      children: (
        <Row gutter={24}>
          <Col xs={24} lg={12}>
            <Form.Item name="autoConfirmDays" label="自动确认收货" extra="发货后多少天自动确认收货">
              <InputNumber style={{ width: '100%' }} min={1} max={30} precision={0} addonAfter="天" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="refundDeadlineDays" label="售后退款时限" extra="确认收货后多少天内可申请退款">
              <InputNumber style={{ width: '100%' }} min={1} max={30} precision={0} addonAfter="天" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="orderTimeoutMinutes" label="订单支付超时" extra="未支付订单自动取消时间">
              <InputNumber style={{ width: '100%' }} min={5} max={120} precision={0} addonAfter="分钟" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="freeShippingThreshold" label="满额包邮门槛">
              <InputNumber style={{ width: '100%' }} min={0} precision={2} prefix="¥" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="defaultWarningStock" label="默认库存预警值">
              <InputNumber style={{ width: '100%' }} min={0} precision={0} addonAfter="件" />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
    {
      key: 'notification',
      label: (
        <span><BellOutlined /> 通知设置</span>
      ),
      children: (
        <Row gutter={24}>
          <Col xs={24} lg={12}>
            <Form.Item name="notifyNewOrder" label="新订单通知" valuePropName="checked">
              <Switch checkedChildren="开启" unCheckedChildren="关闭" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="notifyRefund" label="退款申请通知" valuePropName="checked">
              <Switch checkedChildren="开启" unCheckedChildren="关闭" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="notifyLowStock" label="库存预警通知" valuePropName="checked">
              <Switch checkedChildren="开启" unCheckedChildren="关闭" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="dailyReport" label="每日销售报表" valuePropName="checked">
              <Switch checkedChildren="开启" unCheckedChildren="关闭" />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
    {
      key: 'security',
      label: (
        <span><SafetyOutlined /> 安全设置</span>
      ),
      children: (
        <Row gutter={24}>
          <Col xs={24} lg={12}>
            <Form.Item name="passwordMinLength" label="密码最小长度">
              <InputNumber style={{ width: '100%' }} min={6} max={20} precision={0} addonAfter="位" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="loginFailLimit" label="登录失败锁定次数">
              <InputNumber style={{ width: '100%' }} min={3} max={10} precision={0} addonAfter="次" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="sessionTimeoutHours" label="会话超时时间">
              <InputNumber style={{ width: '100%' }} min={1} max={24} precision={0} addonAfter="小时" />
            </Form.Item>
          </Col>
          <Col xs={24} lg={12}>
            <Form.Item name="twoFactorAuth" label="两步验证" valuePropName="checked" extra="管理员登录需要二次验证">
              <Switch checkedChildren="开启" unCheckedChildren="关闭" />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
  ];

  return (
    <div className={styles.systemSettings}>
      <Card
        title="系统设置"
        extra={
          canWrite ? (
            <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
              保存设置
            </Button>
          ) : null
        }
      >
        <Spin spinning={loading}>
          <Form form={form} labelCol={{ span: 8 }} wrapperCol={{ span: 15 }} initialValues={{}}>
            <Tabs items={items} tabPosition="left" />
          </Form>
        </Spin>
      </Card>
    </div>
  );
};

export default SystemSettings;
