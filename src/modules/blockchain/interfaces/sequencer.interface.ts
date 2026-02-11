export interface WorkableJob {
  job: string;
  canWork: boolean;
  args: string;
}

export interface Window {
  start: bigint;
  length: bigint;
}

export interface ISequencer {
  numJobs(): Promise<bigint>;
  jobAt(index: number): Promise<string>;
  hasJob(job: string): Promise<boolean>;
  numNetworks(): Promise<bigint>;
  networkAt(index: number): Promise<string>;
  hasNetwork(network: string): Promise<boolean>;
  getMaster(): Promise<string>;
  isMaster(network: string): Promise<boolean>;
  totalWindowSize(): Promise<bigint>;
  windows(network: string): Promise<Window>;
  getNextJobs(network: string): Promise<WorkableJob[]>;
  getNextJobs(
    network: string,
    startIndex: number,
    endIndexExcl: number,
  ): Promise<WorkableJob[]>;
}
