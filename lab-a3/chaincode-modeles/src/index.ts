import { type Contract } from 'fabric-contract-api';
import { ModeleContract } from './modeleContract';

export { ModeleContract } from './modeleContract';
export const contracts: typeof Contract[] = [ModeleContract];
