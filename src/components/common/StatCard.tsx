import React from 'react';
import { Card } from 'antd';
import { ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons';
import styles from './StatCard.module.less';

export interface StatCardProps {
  title: string;
  value: number | string;
  precision?: number;
  prefix?: string;
  suffix?: string;
  icon?: React.ReactNode;
  color?: string;
  trend?: number;
  footer?: React.ReactNode;
  onClick?: () => void;
  loading?: boolean;
}

/** 通用指标统计卡片 */
const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  precision,
  prefix,
  suffix,
  icon,
  color = '#1890ff',
  trend,
  footer,
  onClick,
  loading,
}) => {
  const displayValue =
    typeof value === 'number' && precision !== undefined
      ? value.toLocaleString('zh-CN', { minimumFractionDigits: precision, maximumFractionDigits: precision })
      : typeof value === 'number'
        ? value.toLocaleString('zh-CN')
        : value;

  return (
    <Card
      className={styles.statCard}
      hoverable={!!onClick}
      onClick={onClick}
      loading={loading}
      style={onClick ? { cursor: 'pointer' } : undefined}
    >
      <div className={styles.cardInner}>
        <div className={styles.content}>
          <div className={styles.title}>{title}</div>
          <div className={styles.valueRow}>
            {prefix && <span className={styles.unit}>{prefix}</span>}
            <span className={styles.value}>{displayValue}</span>
            {suffix && <span className={styles.unit}>{suffix}</span>}
          </div>
          {(footer || trend !== undefined) && (
            <div className={styles.footer}>
              {trend !== undefined && trend !== 0 && (
                <span className={trend > 0 ? styles.trendUp : styles.trendDown}>
                  {trend > 0 ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
                  {Math.abs(trend)}%
                </span>
              )}
              {footer}
            </div>
          )}
        </div>
        {icon && (
          <div
            className={styles.iconBox}
            style={{ background: `${color}14`, color }}
          >
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
};

export default StatCard;
