export type ResourceAnalyticsDays = 7 | 30 | 90;

/** 服务端按记录 createdAt 统计，邮件仅为模拟发送记录。 */
export interface ResourceAnalyticsData {
  days: ResourceAnalyticsDays;
  generatedAt: string;
  summary: {
    fileCount: number;
    totalBytes: number;
    emailCount: number;
    recipientCount: number;
    attachmentReferences: number;
  };
  daily: Array<{ date: string; fileCount: number; totalBytes: number; emailCount: number }>;
  fileTypes: Array<{ name: string; count: number; totalBytes: number }>;
  topRecipients: Array<{ name: string; count: number }>;
  quality: {
    missingFiles: number;
    missingAttachments: number;
    invalidFileDates: number;
    invalidEmailDates: number;
  };
  notes: string[];
}
