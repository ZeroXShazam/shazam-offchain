import { ethers } from 'ethers';

export interface ProviderConfig {
  url: string;
  timeout?: number;
  retryCount?: number;
  retryDelay?: number;
  batchSize?: number;
  network?: string;
}

export interface RpcRequest {
  method: string;
  params: any[];
  id?: number;
  jsonrpc?: string;
}

export interface RpcResponse<T = any> {
  id: number;
  jsonrpc: string;
  result?: T;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
}

export interface ProviderStatus {
  connected: boolean;
  blockNumber: number;
  network: ethers.Network;
  syncStatus?: {
    syncing: boolean;
    currentBlock: number;
    highestBlock: number;
  };
}

export interface BatchRequestConfig {
  maxBatchSize?: number;
  delayBetweenBatches?: number;
  timeout?: number;
}

export type RpcBatchRequest = {
  request: RpcRequest;
  retryCount?: number;
}[];

export interface RpcError extends Error {
  code?: number;
  data?: any;
  request?: RpcRequest;
}
