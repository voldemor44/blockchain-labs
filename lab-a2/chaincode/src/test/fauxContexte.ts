// Un faux contexte en mémoire, qui imite juste ce dont le contrat a besoin.
// Il n'imite PAS le réseau : pas d'endossement, pas de MVCC, pas de politique.
import { createHash } from 'node:crypto';
import { Context } from 'fabric-contract-api';

export interface FauxContexte {
    ctx: Context;
    etat: Map<string, Uint8Array>;
    prive: Map<string, Uint8Array>;
    evenements: { nom: string; charge: string }[];
    politiques: Map<string, Uint8Array>;
    changerMsp(msp: string): void;
    poserTransitoire(cle: string, valeur: string): void;
}

export function fauxContexte(mspInitial: string, horodatage = '2026-11-14T09:00:00Z'): FauxContexte {
    let msp = mspInitial;
    const etat = new Map<string, Uint8Array>();
    const historique = new Map<string, { txId: string; value: Uint8Array; isDelete: boolean }[]>();
    const prive = new Map<string, Uint8Array>();
    const evenements: { nom: string; charge: string }[] = [];
    const politiques = new Map<string, Uint8Array>();
    let transitoire = new Map<string, Uint8Array>();
    let compteurTx = 0;
    const stub = {
        getState: async (cle: string) => etat.get(cle) ?? new Uint8Array(0),
        putState: async (cle: string, valeur: Uint8Array) => {
            etat.set(cle, valeur);
            const h = historique.get(cle) ?? [];
            h.push({ txId: `tx${++compteurTx}`, value: valeur, isDelete: false });
            historique.set(cle, h);
        },
        getDateTimestamp: () => new Date(horodatage),
        getMspID: () => msp,
        getTxID: () => `tx${compteurTx + 1}`,
        setEvent: (nom: string, charge: Uint8Array) => {
            evenements.push({ nom, charge: Buffer.from(charge).toString('utf8') });
        },
        setStateValidationParameter: async (cle: string, politique: Uint8Array) => { politiques.set(cle, politique); },
        getHistoryForKey: (cle: string) => {
            // Comme Fabric : du plus récent au plus ancien
            const versions = [...(historique.get(cle) ?? [])].reverse();
            return (async function* () {
                for (const v of versions) {
                    yield { txId: v.txId, value: v.value, isDelete: v.isDelete, timestamp: { seconds: 1794733200, nanos: 0 } };
                }
            })();
        },
        getTransient: () => transitoire,
        putPrivateData: async (collection: string, cle: string, valeur: Uint8Array) => { prive.set(`${collection}/${cle}`, valeur); },
        getPrivateData: async (collection: string, cle: string) => prive.get(`${collection}/${cle}`) ?? new Uint8Array(0),
        getPrivateDataHash: async (collection: string, cle: string) => {
            const v = prive.get(`${collection}/${cle}`);
            return v ? createHash('sha256').update(v).digest() : new Uint8Array(0);
        },
    };
    const ctx = { clientIdentity: { getMSPID: () => msp }, stub } as unknown as Context;
    return {
        ctx, etat, prive, evenements, politiques,
        changerMsp: (m: string) => { msp = m; },
        poserTransitoire: (cle: string, valeur: string) => { transitoire = new Map([[cle, Buffer.from(valeur)]]); },
    };
}

export const EMPREINTE = 'a'.repeat(64);
