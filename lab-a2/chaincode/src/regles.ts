// Fonctions d'aide du contrat : contrôle d'accès et validation des entrées.
import { Context } from 'fabric-contract-api';

export const IMPORTATEUR = 'Org1MSP';
export const AUTORITE = 'Org2MSP';
export const COLLECTION_PRIX = 'prixImportateur';

export function exigerOrganisation(ctx: Context, msp: string): void {
    const appelant = ctx.clientIdentity.getMSPID();
    if (appelant !== msp) {
        throw new Error(`accès refusé : ${appelant} n'est pas ${msp}`);
    }
}

export function validerLot(id: string, peremption: string, quantite: number, empreinte: string): void {
    if (!/^LOT-[A-Z0-9-]{4,40}$/.test(id)) throw new Error(`identifiant invalide : ${id}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(peremption)) throw new Error(`date invalide : ${peremption}`);
    if (!Number.isInteger(quantite) || quantite <= 0) throw new Error(`quantité invalide : ${quantite}`);
    if (!/^[0-9a-f]{64}$/.test(empreinte)) throw new Error('empreinte invalide : 64 caractères hexadécimaux attendus');
}

export function validerMsp(msp: string): void {
    if (!/^[A-Za-z0-9]+MSP$/.test(msp)) throw new Error(`identifiant MSP invalide : ${msp}`);
}
