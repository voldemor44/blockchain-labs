"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EMPREINTE = void 0;
exports.fauxContexte = fauxContexte;
// Un faux contexte en mémoire, qui imite juste ce dont le contrat a besoin.
// Il n'imite PAS le réseau : pas d'endossement, pas de MVCC, pas de politique.
const node_crypto_1 = require("node:crypto");
function fauxContexte(mspInitial, horodatage = '2026-11-14T09:00:00Z') {
    let msp = mspInitial;
    const etat = new Map();
    const historique = new Map();
    const prive = new Map();
    const evenements = [];
    const politiques = new Map();
    let transitoire = new Map();
    let compteurTx = 0;
    const stub = {
        getState: async (cle) => etat.get(cle) ?? new Uint8Array(0),
        putState: async (cle, valeur) => {
            etat.set(cle, valeur);
            const h = historique.get(cle) ?? [];
            h.push({ txId: `tx${++compteurTx}`, value: valeur, isDelete: false });
            historique.set(cle, h);
        },
        getDateTimestamp: () => new Date(horodatage),
        getMspID: () => msp,
        getTxID: () => `tx${compteurTx + 1}`,
        setEvent: (nom, charge) => {
            evenements.push({ nom, charge: Buffer.from(charge).toString('utf8') });
        },
        setStateValidationParameter: async (cle, politique) => { politiques.set(cle, politique); },
        getHistoryForKey: (cle) => {
            // Comme Fabric : du plus récent au plus ancien
            const versions = [...(historique.get(cle) ?? [])].reverse();
            return (async function* () {
                for (const v of versions) {
                    yield { txId: v.txId, value: v.value, isDelete: v.isDelete, timestamp: { seconds: 1794733200, nanos: 0 } };
                }
            })();
        },
        getTransient: () => transitoire,
        putPrivateData: async (collection, cle, valeur) => { prive.set(`${collection}/${cle}`, valeur); },
        getPrivateData: async (collection, cle) => prive.get(`${collection}/${cle}`) ?? new Uint8Array(0),
        getPrivateDataHash: async (collection, cle) => {
            const v = prive.get(`${collection}/${cle}`);
            return v ? (0, node_crypto_1.createHash)('sha256').update(v).digest() : new Uint8Array(0);
        },
    };
    const ctx = { clientIdentity: { getMSPID: () => msp }, stub };
    return {
        ctx, etat, prive, evenements, politiques,
        changerMsp: (m) => { msp = m; },
        poserTransitoire: (cle, valeur) => { transitoire = new Map([[cle, Buffer.from(valeur)]]); },
    };
}
exports.EMPREINTE = 'a'.repeat(64);
//# sourceMappingURL=fauxContexte.js.map