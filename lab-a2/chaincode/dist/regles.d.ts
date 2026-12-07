import { Context } from 'fabric-contract-api';
export declare const IMPORTATEUR = "Org1MSP";
export declare const AUTORITE = "Org2MSP";
export declare const COLLECTION_PRIX = "prixImportateur";
export declare function exigerOrganisation(ctx: Context, msp: string): void;
export declare function validerLot(id: string, peremption: string, quantite: number, empreinte: string): void;
export declare function validerMsp(msp: string): void;
