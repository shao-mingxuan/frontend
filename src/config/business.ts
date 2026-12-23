/**
 * 电商业务状态字典与流转配置
 */

export interface StatusMeta {
  color: string;
  text: string;
}

export const ORDER_STATUS_MAP: Record<string, StatusMeta> = {
  pending: { color: 'default', text: '待付款' },
  paid: { color: 'blue', text: '待发货' },
  shipped: { color: 'cyan', text: '已发货' },
  completed: { color: 'green', text: '已完成' },
  cancelled: { color: 'red', text: '已取消' },
  refunding: { color: 'orange', text: '退款中' },
  refunded: { color: 'purple', text: '已退款' },
};

export const PAYMENT_METHOD_MAP: Record<string, StatusMeta & { color: string }> = {
  wechat: { color: 'green', text: '微信支付' },
  alipay: { color: 'blue', text: '支付宝' },
  unionpay: { color: 'orange', text: '银联支付' },
  balance: { color: 'purple', text: '余额支付' },
};

export const ORDER_CHANNEL_OPTIONS = ['小程序', 'APP', '网页', 'H5'];

export const SHIPMENT_STATUS_MAP: Record<string, StatusMeta> = {
  pending_pickup: { color: 'default', text: '待揽收' },
  picked_up: { color: 'blue', text: '已揽收' },
  in_transit: { color: 'processing', text: '运输中' },
  delivering: { color: 'cyan', text: '派送中' },
  signed: { color: 'green', text: '已签收' },
  exception: { color: 'red', text: '运输异常' },
};

export const SHIPMENT_FLOW = [
  { key: 'pending_pickup', label: '待揽收', desc: '等待快递上门揽件' },
  { key: 'picked_up', label: '已揽收', desc: '快递员已揽件' },
  { key: 'in_transit', label: '运输中', desc: '干线运输中' },
  { key: 'delivering', label: '派送中', desc: '派送员正在派送' },
  { key: 'signed', label: '已签收', desc: '买家已签收' },
];

export const PAYMENT_STATUS_MAP: Record<string, StatusMeta> = {
  pending: { color: 'orange', text: '待支付' },
  success: { color: 'green', text: '支付成功' },
  failed: { color: 'red', text: '支付失败' },
  closed: { color: 'default', text: '已关闭' },
  refunded: { color: 'purple', text: '已退款' },
};

export const REFUND_STATUS_MAP: Record<string, StatusMeta> = {
  pending_review: { color: 'orange', text: '待审核' },
  refunding: { color: 'processing', text: '退款中' },
  refunded: { color: 'green', text: '已退款' },
  rejected: { color: 'red', text: '已拒绝' },
  cancelled: { color: 'default', text: '已撤销' },
};

export const REFUND_TYPE_MAP: Record<string, StatusMeta> = {
  refund_only: { color: 'blue', text: '仅退款' },
  return_refund: { color: 'purple', text: '退货退款' },
};

export const REFUND_FLOW = [
  { key: 'pending_review', label: '提交申请', desc: '等待平台审核' },
  { key: 'refunding', label: '平台审核通过', desc: '等待财务打款' },
  { key: 'refunded', label: '退款完成', desc: '款项已原路退回' },
];

export const PRODUCT_STATUS_MAP: Record<string, StatusMeta> = {
  on_sale: { color: 'green', text: '在售' },
  off_shelf: { color: 'default', text: '已下架' },
  draft: { color: 'orange', text: '草稿' },
};

export const COUPON_TYPE_MAP: Record<string, StatusMeta> = {
  full_reduction: { color: 'red', text: '满减券' },
  discount: { color: 'blue', text: '折扣券' },
  free_shipping: { color: 'green', text: '免邮券' },
};

export const COUPON_STATUS_MAP: Record<string, StatusMeta> = {
  draft: { color: 'default', text: '草稿' },
  active: { color: 'green', text: '进行中' },
  paused: { color: 'orange', text: '已暂停' },
  ended: { color: 'default', text: '已结束' },
};

export const PROMOTION_TYPE_MAP: Record<string, string> = {
  seckill: '限时秒杀',
  group_buy: '拼团活动',
  full_reduction: '满减活动',
  new_user: '新人专享',
};

export const PROMOTION_STATUS_MAP: Record<string, StatusMeta> = {
  draft: { color: 'default', text: '未开始' },
  active: { color: 'green', text: '进行中' },
  paused: { color: 'orange', text: '已暂停' },
  ended: { color: 'default', text: '已结束' },
};

export const DATA_SCOPE_MAP: Record<string, StatusMeta> = {
  all: { color: 'red', text: '全部数据' },
  department: { color: 'blue', text: '本部门及下级' },
  self: { color: 'default', text: '仅本人数据' },
  custom: { color: 'purple', text: '自定义范围' },
};

export const ROLE_LEVEL_COLOR: Record<number, string> = {
  1: 'red',
  2: 'orange',
  3: 'blue',
  4: 'cyan',
  5: 'default',
};

export const MEMBER_LEVEL_MAP: Record<string, { color: string; text: string }> = {
  normal: { color: 'default', text: '普通会员' },
  silver: { color: '#8fa3b0', text: '银卡会员' },
  gold: { color: '#d4a017', text: '金卡会员' },
  platinum: { color: '#5b8ff9', text: '铂金会员' },
  diamond: { color: '#722ed1', text: '钻石会员' },
  blackgold: { color: '#2b2b2b', text: '黑金会员' },
};

export const MEMBER_STATUS_MAP: Record<string, StatusMeta> = {
  active: { color: 'green', text: '正常' },
  disabled: { color: 'default', text: '已停用' },
};

export const MEMBER_SOURCE_OPTIONS = ['官网', '推荐', '广告', '社交媒体', '线下', '小程序'];

export const EXPRESS_COMPANIES = ['顺丰速运', '京东物流', '中通快递', '圆通速递', '韵达快递'];

export const PERMISSION_GROUP_LABELS: Record<string, string> = {
  dashboard: '工作台',
  product: '商品中心',
  order: '订单管理',
  logistics: '物流管理',
  payment: '支付管理',
  refund: '退款售后',
  member: '会员中心',
  customer: '客户管理',
  marketing: '营销中心',
  coupon: '优惠券',
  promotion: '营销活动',
  content: '内容管理',
  user: '用户管理',
  role: '角色管理',
  permission: '权限管理',
  menu: '菜单管理',
  dept: '部门管理',
  dict: '字典管理',
  log: '日志管理',
  system: '系统配置',
  admin: '超级管理',
};

/** 金额格式化 */
export const formatMoney = (value?: number | string, digits = 2): string => {
  const num = Number(value || 0);
  return `¥${num.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
};
