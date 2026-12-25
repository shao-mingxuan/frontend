/**
 * 电商业务类型定义
 */

export interface TimelineEvent {
  title: string;
  time: string;
  operator?: string;
  description?: string;
  location?: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  sku: string;
  spec: string;
  price: number;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  orderNo: string;
  customerId?: string;
  customerName: string;
  memberLevel?: string;
  channel?: string;
  items?: OrderItem[];
  productAmount?: number;
  freight?: number;
  discountAmount?: number;
  totalAmount: number;
  productCount: number;
  status: string;
  payStatus?: string;
  shipStatus?: string;
  refundStatus?: string;
  refundFrom?: string;
  paymentMethod?: string;
  couponId?: string;
  couponName?: string;
  couponCode?: string;
  couponDiscount?: number;
  couponRedeemed?: boolean;
  stockDeducted?: boolean;
  benefitsApplied?: boolean;
  receiverName?: string;
  receiverPhone?: string;
  receiverAddress?: string;
  logisticsCompany?: string;
  logisticsNo?: string;
  remark?: string;
  timeline?: TimelineEvent[];
  refunds?: RefundRecord[];
  shipment?: ShipmentRecord | null;
  paidAt?: string;
  shippedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface ShipmentRecord {
  id: string;
  logisticsNo: string;
  orderId: string;
  orderNo: string;
  company: string;
  companyCode: string;
  receiverName: string;
  receiverPhone: string;
  address: string;
  status: string;
  events: TimelineEvent[];
  expectedAt: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface PaymentRecord {
  id: string;
  paymentNo: string;
  orderId: string;
  orderNo: string;
  customerName: string;
  amount: number;
  channel: string;
  channelName?: string;
  status: string;
  tradeNo: string;
  paidAt?: string;
  remark?: string;
  createdAt: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface RefundRecord {
  id: string;
  refundNo: string;
  orderId: string;
  orderNo: string;
  customerName: string;
  memberLevel?: string;
  amount: number;
  type: string;
  reason: string;
  status: string;
  evidence?: string;
  reviewedAt?: string;
  reviewer?: string;
  rejectReason?: string;
  timeline?: TimelineEvent[];
  createdAt: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface ProductRecord {
  id: string;
  name: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  brand: string;
  price: number;
  costPrice: number;
  stock: number;
  warningStock: number;
  sales: number;
  status: string;
  tags?: string[];
  description?: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface ProductCategory {
  id: string;
  name: string;
  parentId: string | null;
  sort: number;
  status: string;
  productCount?: number;
  children?: ProductCategory[];
  [key: string]: unknown;
}

export interface MemberLevel {
  id: string;
  code: string;
  name: string;
  rank: number;
  minGrowth: number;
  discount: number;
  color: string;
  benefits: string[];
  description?: string;
  status: string;
  memberCount?: number;
  createdAt?: string;
  [key: string]: unknown;
}

export interface MemberRecord {
  id: string;
  name: string;
  company?: string;
  email?: string;
  phone: string;
  level?: string;
  memberLevel?: string;
  levelName?: string;
  levelRank?: number;
  levelColor?: string;
  growth: number;
  points: number;
  orderCount: number;
  totalPurchase: number;
  source: string;
  status: string;
  remark?: string;
  lastOrderAt?: string;
  createdAt: string;
  recentOrders?: OrderRecord[];
  [key: string]: unknown;
}

export interface CouponRecord {
  id: string;
  name: string;
  code: string;
  type: string;
  threshold: number;
  amount: number;
  discount: number;
  total: number;
  used: number;
  status: string;
  startAt: string;
  endAt: string;
  description?: string;
  createdAt: string;
  [key: string]: unknown;
}

export interface PromotionRecord {
  id: string;
  name: string;
  type: string;
  status: string;
  startAt: string;
  endAt: string;
  productCount: number;
  budget: number;
  usedBudget: number;
  sales: number;
  description?: string;
  createdAt: string;
  [key: string]: unknown;
}

export interface RoleRecord {
  id: string;
  name: string;
  label: string;
  level: number;
  levelName?: string;
  dataScope: string;
  description?: string;
  userCount: number;
  status: string;
  permissions: string[];
  createdAt?: string;
  [key: string]: unknown;
}

export interface PermissionRecord {
  id: string;
  code: string;
  name: string;
  type: string;
  parentId: string | null;
  [key: string]: unknown;
}

export interface TodoItem {
  key: string;
  title: string;
  count: number;
  path: string;
  type: 'warning' | 'error' | 'processing' | string;
  desc?: string;
}

export interface FileRecord {
  id: string;
  name: string;
  ext: string;
  size: number;
  mimeType: string;
  uploader: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface EmailRecord {
  id: string;
  to: string;
  subject: string;
  content: string;
  attachmentIds: string[];
  attachmentNames: string[];
  status: string;
  sender: string;
  sentAt: string;
  createdAt: string;
  [key: string]: unknown;
}
