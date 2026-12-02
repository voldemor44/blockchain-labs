import { type Contract } from 'fabric-contract-api';
import { LotContract } from './lotContract';

export { LotContract } from './lotContract';
export const contracts: typeof Contract[] = [LotContract];
