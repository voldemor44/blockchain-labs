import { Context, Contract } from 'fabric-contract-api';
export declare class LotContract extends Contract {
    CreerLot(ctx: Context, id: string, produit: string, fabricant: string, numeroLot: string, peremption: string, quantite: number, empreinteCertificat: string): Promise<void>;
    LireLot(ctx: Context, id: string): Promise<string>;
    TransfererLot(ctx: Context, id: string, nouveauDetenteur: string): Promise<void>;
    RappelerLot(ctx: Context, id: string, motif: string): Promise<void>;
    LotExiste(ctx: Context, id: string): Promise<boolean>;
    HistoriqueLot(ctx: Context, id: string): Promise<string>;
    EnregistrerPrix(ctx: Context, id: string): Promise<void>;
    LirePrix(ctx: Context, id: string): Promise<string>;
    EmpreintePrix(ctx: Context, id: string): Promise<string>;
}
