export const SEQUENCER_ABI = [
  // View functions
  'function numJobs() external view returns (uint256)',
  'function jobAt(uint256 index) external view returns (address)',
  'function hasJob(address job) external view returns (bool)',
  'function numNetworks() external view returns (uint256)',
  'function networkAt(uint256 index) external view returns (bytes32)',
  'function hasNetwork(bytes32 network) external view returns (bool)',
  'function getMaster() external view returns (bytes32)',
  'function isMaster(bytes32 network) external view returns (bool)',
  'function totalWindowSize() external view returns (uint256)',
  'function windows(bytes32) external view returns (uint256 start, uint256 length)',
  'function wards(address) external view returns (uint256)',

  // State changing functions
  'function getNextJobs(bytes32 network) external returns (tuple(address job, bool canWork, bytes args)[])',
  'function getNextJobs(bytes32 network, uint256 startIndex, uint256 endIndexExcl) external returns (tuple(address job, bool canWork, bytes args)[])',

  // Events
  'event AddJob(address indexed job)',
  'event RemoveJob(address indexed job)',
  'event AddNetwork(bytes32 indexed network, uint256 windowSize)',
  'event RemoveNetwork(bytes32 indexed network)',
  'event Rely(address indexed usr)',
  'event Deny(address indexed usr)',
] as const;
