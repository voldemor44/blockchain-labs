import { Context } from 'fabric-contract-api';
export interface FauxContexte {
    ctx: Context;
    etat: Map<string, Uint8Array>;
    prive: Map<string, Uint8Array>;
    evenements: {
        nom: string;
        charge: string;
    }[];
    politiques: Map<string, Uint8Array>;
    changerMsp(msp: string): void;
    poserTransitoire(cle: string, valeur: string): void;
}
export declare function fauxContexte(mspInitial: string, horodatage?: string): FauxContexte;
export declare const EMPREINTE: string;
