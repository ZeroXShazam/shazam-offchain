export const BlockchainErrors = {
  // Provider errors
  PROVIDER_NOT_INITIALIZED: 'Provider not initialized',
  PROVIDER_CONNECTION_FAILED: 'Failed to connect to provider',
  PROVIDER_TIMEOUT: 'Provider request timed out',

  // RPC errors
  RPC_REQUEST_FAILED: 'RPC request failed',
  RPC_BATCH_FAILED: 'Batch request failed',
  RPC_RATE_LIMIT: 'RPC rate limit exceeded',
  RPC_INVALID_RESPONSE: 'Invalid RPC response received',

  // Contract errors
  CONTRACT_NOT_INITIALIZED: 'Contract not initialized',
  SEQUENCER_ADDRESS_NOT_CONFIGURED: 'Sequencer address not configured',
  CONTRACT_CALL_FAILED: 'Contract call failed',
  INVALID_CONTRACT_ADDRESS: 'Invalid contract address',

  // Network errors
  NETWORK_NOT_SUPPORTED: 'Network not supported',
  NETWORK_CONNECTION_FAILED: 'Network connection failed',
  NETWORK_SYNC_ERROR: 'Network synchronization error',

  // Job errors
  JOB_NOT_FOUND: 'Job not found',
  JOB_PROCESSING_FAILED: 'Job processing failed',
  JOB_VALIDATION_FAILED: 'Job validation failed',
} as const;
