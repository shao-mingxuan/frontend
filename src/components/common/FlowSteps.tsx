import React from 'react';
import { Steps } from 'antd';
import type { StepsProps } from 'antd';
import styles from './FlowSteps.module.less';

export interface FlowStep {
  key: string;
  label: string;
  desc?: string;
}

interface FlowStepsProps {
  steps: FlowStep[];
  currentKey: string;
  /** 异常终止的步骤 key（例如已取消、已拒绝、运输异常） */
  errorKeys?: string[];
  /** 步骤下方的操作区 */
  extra?: React.ReactNode;
  extraHint?: string;
}

/**
 * 通用状态流转进度条
 * 根据当前状态 key 计算已完成 / 进行中 / 等待步骤，并支持错误终止状态
 */
const FlowSteps: React.FC<FlowStepsProps> = ({
  steps,
  currentKey,
  errorKeys = [],
  extra,
  extraHint,
}) => {
  const currentIndex = steps.findIndex((s) => s.key === currentKey);
  const hasError = errorKeys.includes(currentKey);

  const items: StepsProps['items'] = steps.map((step, index) => {
    let status: 'wait' | 'process' | 'finish' | 'error' = 'wait';
    if (hasError && step.key === currentKey) {
      status = 'error';
    } else if (currentIndex >= 0) {
      if (index < currentIndex) status = 'finish';
      else if (index === currentIndex) status = 'process';
    } else if (errorKeys.includes(step.key)) {
      status = 'error';
    }
    return {
      title: step.label,
      description: step.desc,
      status,
    };
  });

  return (
    <div className={styles.flowSteps}>
      <Steps
        items={items}
        size="small"
        className={styles.steps}
        current={hasError ? steps.findIndex((s) => s.key === currentKey) : Math.max(currentIndex, 0)}
      />
      {(extra || extraHint) && (
        <div className={styles.extra}>
          <span className={styles.extraHint}>{extraHint}</span>
          <div className={styles.extraActions}>{extra}</div>
        </div>
      )}
    </div>
  );
};

export default FlowSteps;
