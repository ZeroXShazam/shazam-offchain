export interface BlockData {
  number: number;
  hash: string;
  timestamp: number;
  transactions: string[];
}

export interface BlockRange {
  fromBlock: number;
  toBlock: number;
}
