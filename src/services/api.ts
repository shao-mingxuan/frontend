import request from './request';
import { APP_CONFIG } from '@/config';
import type {
  LoginParams,
  LoginResult,
  UserInfo,
  OrderRecord,
  PaginatedData,
  ShipmentRecord,
  PaymentRecord,
  RefundRecord,
  ProductRecord,
  ProductCategory,
  MemberLevel,
  MemberRecord,
  CouponRecord,
  PromotionRecord,
  RoleRecord,
  TodoItem,
  ResourceAnalyticsData,
  ResourceAnalyticsDays,
} from '@/types';

/**
 * 认证相关 API
 */
export const authApi = {
  /** 登录 */
  login(params: LoginParams) {
    return request.post<LoginResult>('/auth/login', params);
  },

  /** 登出 */
  logout() {
    return request.post('/auth/logout');
  },

  /** 获取当前用户信息 */
  getUserInfo() {
    return request.get<UserInfo>('/auth/user-info');
  },

  /** 刷新 Token */
  refreshToken(refreshToken: string) {
    return request.post<{ token: string; refreshToken: string }>('/auth/refresh', { refreshToken });
  },
};

/**
 * 用户管理 API
 */
export const userApi = {
  /** 获取用户列表 */
  getList(params?: Record<string, unknown>) {
    return request.get('/users', { params });
  },

  /** 获取用户详情 */
  getDetail(id: string) {
    return request.get(`/users/${id}`);
  },

  /** 创建用户 */
  create(data: Record<string, unknown>) {
    return request.post('/users', data);
  },

  /** 更新用户 */
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/users/${id}`, data);
  },

  /** 删除用户 */
  remove(id: string) {
    return request.delete(`/users/${id}`);
  },
};

/**
 * 角色管理 API
 */
export const roleApi = {
  /** 获取角色列表 */
  getList(params?: Record<string, unknown>) {
    return request.get('/system/roles', { params });
  },

  /** 创建角色 */
  create(data: Record<string, unknown>) {
    return request.post('/system/roles', data);
  },

  /** 更新角色 */
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/system/roles/${id}`, data);
  },

  /** 删除角色 */
  remove(id: string) {
    return request.delete(`/system/roles/${id}`);
  },
};

/**
 * 权限管理 API
 */
export const permissionApi = {
  /** 获取权限列表 */
  getList() {
    return request.get('/system/permissions');
  },

  /** 创建权限 */
  create(data: Record<string, unknown>) {
    return request.post('/system/permissions', data);
  },

  /** 更新权限 */
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/system/permissions/${id}`, data);
  },

  /** 删除权限 */
  remove(id: string) {
    return request.delete(`/system/permissions/${id}`);
  },
};

/**
 * 字典管理 API
 */
export const dictApi = {
  /** 获取字典列表 */
  getList(params?: Record<string, unknown>) {
    return request.get('/system/dicts', { params });
  },

  /** 获取字典详情（按 code） */
  getDetail(code: string) {
    return request.get(`/system/dicts/${code}`);
  },

  /** 创建字典 */
  create(data: Record<string, unknown>) {
    return request.post('/system/dicts', data);
  },

  /** 更新字典 */
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/system/dicts/${id}`, data);
  },

  /** 删除字典 */
  remove(id: string) {
    return request.delete(`/system/dicts/${id}`);
  },
};

/**
 * 部门管理 API
 */
export const deptApi = {
  /** 获取部门树 */
  getTree() {
    return request.get('/system/departments');
  },

  /** 获取部门列表（平铺） */
  getList() {
    return request.get('/system/departments/list');
  },

  /** 创建部门 */
  create(data: Record<string, unknown>) {
    return request.post('/system/departments', data);
  },

  /** 更新部门 */
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/system/departments/${id}`, data);
  },

  /** 删除部门 */
  remove(id: string) {
    return request.delete(`/system/departments/${id}`);
  },
};

/**
 * 菜单管理 API
 */
export const menuApi = {
  /** 获取菜单树 */
  getTree() {
    return request.get('/system/menus');
  },

  /** 获取菜单列表（平铺） */
  getList() {
    return request.get('/system/menus/list');
  },

  /** 创建菜单 */
  create(data: Record<string, unknown>) {
    return request.post('/system/menus', data);
  },

  /** 更新菜单 */
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/system/menus/${id}`, data);
  },

  /** 删除菜单 */
  remove(id: string) {
    return request.delete(`/system/menus/${id}`);
  },
};

/**
 * Dashboard API
 */
export const dashboardApi = {
  /** 获取概览数据 */
  getOverview() {
    return request.get('/dashboard/overview');
  },

  /** 获取趋势数据 */
  getTrends(params?: Record<string, unknown>) {
    return request.get('/dashboard/trends', { params });
  },

  /** 获取饼图数据 */
  getPie() {
    return request.get('/dashboard/pie');
  },

  /** 获取排行数据 */
  getRanking() {
    return request.get('/dashboard/ranking');
  },

  /** 获取运营待办 */
  getTodos() {
    return request.get<TodoItem[]>('/dashboard/todos');
  },

  /** 订单状态分布 */
  getOrderStatus() {
    return request.get('/dashboard/order-status');
  },

  /** 支付渠道分布 */
  getPaymentChannels() {
    return request.get('/dashboard/payment-channels');
  },

  /** 最新订单 */
  getRecentOrders() {
    return request.get<Partial<OrderRecord>[]>('/dashboard/recent-orders');
  },

  /** 库存预警 */
  getStockAlerts() {
    return request.get('/dashboard/stock-alerts');
  },
};

/**
 * 订单管理 API
 */
export const orderApi = {
  /** 获取订单列表 */
  getList(params?: Record<string, unknown>) {
    return request.get<PaginatedData<OrderRecord>>('/orders', { params });
  },

  /** 订单统计 */
  getStats() {
    return request.get('/orders/stats');
  },

  /** 获取订单详情 */
  getDetail(id: string) {
    return request.get<OrderRecord>(`/orders/${id}`);
  },

  /** 创建订单 */
  create(data: Record<string, unknown>) {
    return request.post('/orders', data);
  },

  /** 更新订单 */
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/orders/${id}`, data);
  },

  /** 删除订单 */
  remove(id: string) {
    return request.delete(`/orders/${id}`);
  },

  /** 订单状态流转 */
  transition(id: string, data: { action: string; [key: string]: unknown }) {
    return request.post<OrderRecord>(`/orders/${id}/transition`, data);
  },
};

/**
 * 商品管理 API
 */
export const productApi = {
  getList(params?: Record<string, unknown>) {
    return request.get<PaginatedData<ProductRecord>>('/products', { params });
  },
  getStats() {
    return request.get('/products/stats');
  },
  getDetail(id: string) {
    return request.get<ProductRecord>(`/products/${id}`);
  },
  create(data: Record<string, unknown>) {
    return request.post('/products', data);
  },
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/products/${id}`, data);
  },
  remove(id: string) {
    return request.delete(`/products/${id}`);
  },
  transition(id: string, action: 'on_sale' | 'off_shelf') {
    return request.post<ProductRecord>(`/products/${id}/transition`, { action });
  },
  adjustStock(id: string, data: { stock?: number; delta?: number }) {
    return request.post<ProductRecord>(`/products/${id}/stock`, data);
  },
  getCategories() {
    return request.get<ProductCategory[]>('/products/categories');
  },
  createCategory(data: Record<string, unknown>) {
    return request.post('/products/categories', data);
  },
  updateCategory(id: string, data: Record<string, unknown>) {
    return request.put(`/products/categories/${id}`, data);
  },
  removeCategory(id: string) {
    return request.delete(`/products/categories/${id}`);
  },
};

/**
 * 物流管理 API
 */
export const logisticsApi = {
  getList(params?: Record<string, unknown>) {
    return request.get<PaginatedData<ShipmentRecord>>('/logistics', { params });
  },
  getStats() {
    return request.get('/logistics/stats');
  },
  getDetail(id: string) {
    return request.get<ShipmentRecord>(`/logistics/${id}`);
  },
  getCompanies() {
    return request.get<Array<{ name: string; code: string }>>('/logistics/companies');
  },
  transition(id: string, data: { action: string; location?: string; remark?: string }) {
    return request.post<ShipmentRecord>(`/logistics/${id}/transition`, data);
  },
  create(data: Record<string, unknown>) {
    return request.post('/logistics', data);
  },
};

/**
 * 支付管理 API
 */
export const paymentApi = {
  getList(params?: Record<string, unknown>) {
    return request.get<PaginatedData<PaymentRecord>>('/payments', { params });
  },
  getStats() {
    return request.get('/payments/stats');
  },
  getDetail(id: string) {
    return request.get<PaymentRecord>(`/payments/${id}`);
  },
  transition(id: string, data: { action: string; remark?: string }) {
    return request.post<PaymentRecord>(`/payments/${id}/transition`, data);
  },
};

/**
 * 退款售后 API
 */
export const refundApi = {
  getList(params?: Record<string, unknown>) {
    return request.get<PaginatedData<RefundRecord>>('/refunds', { params });
  },
  getStats() {
    return request.get('/refunds/stats');
  },
  getDetail(id: string) {
    return request.get<RefundRecord>(`/refunds/${id}`);
  },
  create(data: Record<string, unknown>) {
    return request.post('/refunds', data);
  },
  transition(id: string, data: { action: string; rejectReason?: string; remark?: string }) {
    return request.post<RefundRecord>(`/refunds/${id}/transition`, data);
  },
};

/**
 * 会员管理 API
 */
export const memberApi = {
  getList(params?: Record<string, unknown>) {
    return request.get<PaginatedData<MemberRecord>>('/members', { params });
  },
  getStats() {
    return request.get('/members/stats');
  },
  getDetail(id: string) {
    return request.get<MemberRecord>(`/members/${id}`);
  },
  create(data: Record<string, unknown>) {
    return request.post('/members', data);
  },
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/members/${id}`, data);
  },
  remove(id: string) {
    return request.delete(`/members/${id}`);
  },
  changeLevel(id: string, data: { levelCode: string; reason?: string }) {
    return request.post<MemberRecord>(`/members/${id}/level`, data);
  },
  adjustPoints(id: string, data: { delta: number; reason?: string }) {
    return request.post<MemberRecord>(`/members/${id}/points`, data);
  },
};

/**
 * 会员等级 API
 */
export const memberLevelApi = {
  getList() {
    return request.get<MemberLevel[]>('/member-levels');
  },
  create(data: Record<string, unknown>) {
    return request.post('/member-levels', data);
  },
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/member-levels/${id}`, data);
  },
  remove(id: string) {
    return request.delete(`/member-levels/${id}`);
  },
};

/**
 * 优惠券 API
 */
export const couponApi = {
  getList(params?: Record<string, unknown>) {
    return request.get<PaginatedData<CouponRecord>>('/coupons', { params });
  },
  getStats() {
    return request.get('/coupons/stats');
  },
  create(data: Record<string, unknown>) {
    return request.post('/coupons', data);
  },
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/coupons/${id}`, data);
  },
  remove(id: string) {
    return request.delete(`/coupons/${id}`);
  },
  transition(id: string, action: string) {
    return request.post<CouponRecord>(`/coupons/${id}/transition`, { action });
  },
};

/**
 * 营销活动 API
 */
export const promotionApi = {
  getList(params?: Record<string, unknown>) {
    return request.get<PaginatedData<PromotionRecord>>('/promotions', { params });
  },
  getStats() {
    return request.get('/promotions/stats');
  },
  create(data: Record<string, unknown>) {
    return request.post('/promotions', data);
  },
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/promotions/${id}`, data);
  },
  remove(id: string) {
    return request.delete(`/promotions/${id}`);
  },
  transition(id: string, action: string) {
    return request.post<PromotionRecord>(`/promotions/${id}/transition`, { action });
  },
};

/**
 * 内容(文章)管理 API
 */
export const articleApi = {
  /** 获取文章列表 */
  getList(params?: Record<string, unknown>) {
    return request.get('/articles', { params });
  },

  /** 获取文章详情 */
  getDetail(id: string) {
    return request.get(`/articles/${id}`);
  },

  /** 创建文章 */
  create(data: Record<string, unknown>) {
    return request.post('/articles', data);
  },

  /** 更新文章 */
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/articles/${id}`, data);
  },

  /** 删除文章 */
  remove(id: string) {
    return request.delete(`/articles/${id}`);
  },
};

/**
 * 客户管理 API
 */
export const customerApi = {
  /** 获取客户列表 */
  getList(params?: Record<string, unknown>) {
    return request.get('/customers', { params });
  },

  /** 获取客户详情 */
  getDetail(id: string) {
    return request.get(`/customers/${id}`);
  },

  /** 创建客户 */
  create(data: Record<string, unknown>) {
    return request.post('/customers', data);
  },

  /** 更新客户 */
  update(id: string, data: Record<string, unknown>) {
    return request.put(`/customers/${id}`, data);
  },

  /** 删除客户 */
  remove(id: string) {
    return request.delete(`/customers/${id}`);
  },
};

/**
 * 系统设置 API
 */
export const settingsApi = {
  get() {
    return request.get<Record<string, unknown>>('/settings');
  },
  update(data: Record<string, unknown>) {
    return request.put<Record<string, unknown>>('/settings', data);
  },
};

/**
 * 日志 API
 */
export const logApi = {
  /** 获取操作日志 */
  getOperationLogs(params?: Record<string, unknown>) {
    return request.get('/logs/operation', { params });
  },

  /** 清空操作日志 */
  clearOperationLogs() {
    return request.delete('/logs/operation');
  },

  /** 获取登录日志 */
  getLoginLogs(params?: Record<string, unknown>) {
    return request.get('/logs/login', { params });
  },

  /** 清空登录日志 */
  clearLoginLogs() {
    return request.delete('/logs/login');
  },
};

/** 资源分析 API：文件和模拟邮件记录的只读聚合。 */
export const resourceAnalyticsApi = {
  get(days: ResourceAnalyticsDays, signal?: AbortSignal) {
    return request.get<ResourceAnalyticsData>('/resource-analytics', { params: { days }, signal });
  },
};

/**
 * 文件管理 API
 */
export const fileApi = {
  /** 获取文件列表 */
  getList(params?: Record<string, unknown>) {
    return request.get('/files', { params });
  },

  /** 上传文件（支持多文件） */
  upload(files: File[]) {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    return request.post('/files/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  /** 重命名单个文件 */
  rename(id: string, name: string) {
    return request.put(`/files/${id}/rename`, { name });
  },

  /** 批量重命名（prefix 前缀编号 / replace 查找替换） */
  batchRename(data: {
    ids: string[];
    mode: 'prefix' | 'replace';
    prefix?: string;
    start?: number;
    padding?: number;
    search?: string;
    replace?: string;
  }) {
    return request.post('/files/batch-rename', data);
  },

  /** 删除文件 */
  remove(id: string) {
    return request.delete(`/files/${id}`);
  },

  /** 下载文件内容 */
  async download(id: string): Promise<Blob> {
    const token = localStorage.getItem(APP_CONFIG.TOKEN_KEY);
    const res = await fetch(`${APP_CONFIG.API_BASE_URL}/files/${id}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('下载失败');
    return res.blob();
  },
};

/**
 * 邮件通知 API（模拟发送）
 */
export const emailApi = {
  /** 获取邮件记录列表 */
  getList(params?: Record<string, unknown>) {
    return request.get('/emails', { params });
  },

  /** 发送邮件（支持多个收件人） */
  send(data: {
    to: string[];
    subject: string;
    content: string;
    attachmentIds?: string[];
  }) {
    return request.post('/emails/send', data);
  },

  /** 删除邮件记录 */
  remove(id: string) {
    return request.delete(`/emails/${id}`);
  },
};
