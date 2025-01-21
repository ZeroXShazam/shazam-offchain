export enum JobStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export interface Job {
  id: string;
  status: JobStatus;
  blockNumber: number;
  transactionHash?: string;
  createdAt: Date;
  updatedAt: Date;
  error?: string;
  metadata?: Record<string, any>;
}
