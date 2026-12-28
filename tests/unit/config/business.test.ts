import { describe, expect, it } from 'vitest';
import {
  COUPON_TYPE_MAP,
  MEMBER_LEVEL_MAP,
  ORDER_STATUS_MAP,
  PAYMENT_METHOD_MAP,
  formatMoney,
} from '@/config/business';

describe('formatMoney', () => {
  it('格式化为人民币：带千分位与两位小数', () => {
    expect(formatMoney(0)).toBe('¥0.00');
    expect(formatMoney(1234.5)).toBe('¥1,234.50');
    expect(formatMoney('1234.567')).toBe('¥1,234.57');
    expect(formatMoney(undefined)).toBe('¥0.00');
  });

  it('支持自定义小数位数', () => {
    expect(formatMoney(1234.56, 0)).toBe('¥1,235');
  });
});

describe('业务状态字典', () => {
  it('包含关键状态文案与颜色', () => {
    expect(ORDER_STATUS_MAP.refunding).toEqual({ color: 'orange', text: '退款中' });
    expect(PAYMENT_METHOD_MAP.wechat).toMatchObject({ color: 'green', text: '微信支付' });
    expect(COUPON_TYPE_MAP.full_reduction.text).toBe('满减券');
    expect(MEMBER_LEVEL_MAP.diamond.text).toBe('钻石会员');
  });
});
