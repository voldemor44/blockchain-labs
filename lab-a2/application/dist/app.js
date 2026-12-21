"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
// Application cliente du Lab A2 — usage :
//   node dist/app.js scenario [ID]        création, transfert, rappel, tentative interdite
//   node dist/app.js ecouter              écoute des événements LotRappele (Ctrl+C pour arrêter)
//   node dist/app.js lire ID              état et historique d'un lot
//   node dist/app.js prix ID MONTANT      défi : prix d'achat dans la collection privée
const fabric_gateway_1 = require("@hyperledger/fabric-gateway");
const crypto = __importStar(require("node:crypto"));
const node_fs_1 = require("node:fs");
const path = __importStar(require("node:path"));
const connexion_1 = require("./connexion");
const CANAL = process.env.CANAL ?? 'sante';
const CHAINCODE = process.env.CHAINCODE ?? 'lots';
const decodeur = new TextDecoder();
function contrat(g) {
    return g.getNetwork(CANAL).getContract(CHAINCODE);
}
// Affiche proprement l'erreur renvoyée par les pairs endosseurs
function expliquer(e) {
    if (e instanceof fabric_gateway_1.EndorseError) {
        return e.details.map((d) => `${d.mspId} (${d.address}) : ${d.message}`).join(' | ') || e.message;
    }
    return e instanceof Error ? e.message : String(e);
}
// Lecture : un seul pair, rien n'est inscrit
async function lireLot(c, id) {
    return JSON.parse(decodeur.decode(await c.evaluateTransaction('LireLot', id)));
}
// Écriture : on attend le statut final, et on réessaie en cas de conflit de versions
async function soumettre(c, fonction, ...args) {
    const MAX_REESSAIS = 3;
    for (let reessai = 0;; reessai++) {
        const soumission = await c.submitAsync(fonction, { arguments: args }); // rend la main dès l'envoi
        const statut = await soumission.getStatus(); // attend l'inscription dans un bloc
        if (statut.successful) {
            return `${statut.transactionId.slice(0, 16)}… bloc ${statut.blockNumber}`;
        }
        if (statut.code === fabric_gateway_1.StatusCode.MVCC_READ_CONFLICT && reessai < MAX_REESSAIS) {
            await new Promise((r) => setTimeout(r, 200 * 2 ** reessai)); // 200, 400, 800 ms
            continue;
        }
        const nom = Object.entries(fabric_gateway_1.StatusCode).find(([, v]) => v === statut.code)?.[0];
        throw new Error(`transaction ${statut.transactionId.slice(0, 16)}… invalidée : ${nom}`);
    }
}
async function empreinteCertificat(id) {
    const fichier = path.resolve(__dirname, '..', '..', 'certificats', `${id}.pdf`);
    try {
        return crypto.createHash('sha256').update(await node_fs_1.promises.readFile(fichier)).digest('hex');
    }
    catch {
        return crypto.createHash('sha256').update(`certificat fictif ${id}`).digest('hex');
    }
}
async function scenario(id) {
    const importateur = await (0, connexion_1.ouvrirSession)('1');
    const autorite = await (0, connexion_1.ouvrirSession)('2');
    try {
        const ci = contrat(importateur.gateway);
        const ca = contrat(autorite.gateway);
        console.log(`1. ${importateur.utilisateur}@${importateur.msp} crée ${id}`);
        console.log(`   inscrit : ${await soumettre(ci, 'CreerLot', id, 'Artemether-lumefantrine 20/120 mg', 'Fabricant Y', 'B1907', '2028-01-31', '600', await empreinteCertificat(id))}`);
        console.log(`   état lu : détenteur ${(await lireLot(ci, id)).detenteur}`);
        console.log(`2. l'importateur transfère ${id} à la centrale d'achat (CentraleMSP)`);
        console.log(`   inscrit : ${await soumettre(ci, 'TransfererLot', id, 'CentraleMSP')}`);
        console.log(`3. ${autorite.utilisateur}@${autorite.msp} rappelle ${id}`);
        console.log(`   inscrit : ${await soumettre(ca, 'RappelerLot', id, 'falsification suspectée')}`);
        console.log(`   état lu : statut ${(await lireLot(ca, id)).statut}`);
        console.log(`4. l'importateur tente à son tour de rappeler ${id} : doit être refusé`);
        try {
            await soumettre(ci, 'RappelerLot', id, 'essai');
            console.log('   ANORMAL : le rappel a été accepté');
        }
        catch (e) {
            console.log(`   refusé, comme attendu → ${expliquer(e)}`);
        }
    }
    finally {
        (0, connexion_1.fermer)(importateur);
        (0, connexion_1.fermer)(autorite);
    }
}
// Événements : reprise au bon endroit après un redémarrage, grâce au point de reprise
async function ecouter() {
    const s = await (0, connexion_1.ouvrirSession)(process.env.ORG ?? '2'); // l'autorité par défaut
    try {
        const pointDeReprise = await fabric_gateway_1.checkpointers.file(path.resolve(__dirname, '..', 'reprise-rappels.json'));
        const evenements = await s.gateway.getNetwork(CANAL).getChaincodeEvents(CHAINCODE, {
            checkpoint: pointDeReprise,
            startBlock: BigInt(0),
        });
        process.once('SIGINT', () => evenements.close()); // Ctrl+C : termine la boucle proprement
        console.log(`écoute des événements de lots sur ${CANAL} (Ctrl+C pour arrêter)…`);
        for await (const ev of evenements) {
            if (ev.eventName === 'LotRappele') {
                const r = JSON.parse(decodeur.decode(ev.payload));
                console.log(`[bloc ${ev.blockNumber}] RAPPEL du lot ${r.id} — motif : ${r.motif} — ${r.date}`);
            }
            await pointDeReprise.checkpointChaincodeEvent(ev); // mémoriser où l'on en est
        }
    }
    finally {
        (0, connexion_1.fermer)(s);
    }
}
async function lire(id) {
    const s = await (0, connexion_1.ouvrirSession)(process.env.ORG ?? '1');
    try {
        const c = contrat(s.gateway);
        console.log(JSON.stringify(await lireLot(c, id), null, 2));
        const historique = JSON.parse(decodeur.decode(await c.evaluateTransaction('HistoriqueLot', id)));
        console.log('historique (du plus récent au plus ancien) :');
        for (const v of historique) {
            console.log(`  ${v.date}  ${v.transaction.slice(0, 12)}…  détenteur ${v.valeur?.detenteur}  statut ${v.valeur?.statut}`);
        }
    }
    finally {
        (0, connexion_1.fermer)(s);
    }
}
// Défi : la donnée privée voyage dans le champ transitoire, endossée par l'importateur seul
async function prix(id, montant) {
    const importateur = await (0, connexion_1.ouvrirSession)('1');
    const autorite = await (0, connexion_1.ouvrirSession)('2');
    try {
        const ci = contrat(importateur.gateway);
        const ca = contrat(autorite.gateway);
        const sel = crypto.randomBytes(16).toString('hex'); // 128 bits, gardé par l'importateur
        await ci.submit('EnregistrerPrix', {
            arguments: [id], // jamais le prix en argument
            transientData: { prix: JSON.stringify({ prix: Number(montant), sel }) },
            endorsingOrganizations: ['Org1MSP'],
        });
        console.log('prix enregistré dans la collection privée prixImportateur');
        console.log(`importateur lit : ${decodeur.decode(await ci.evaluateTransaction('LirePrix', id))}`);
        console.log(`autorité lit l'empreinte : ${decodeur.decode(await ca.evaluateTransaction('EmpreintePrix', id))}`);
        try {
            await ca.evaluateTransaction('LirePrix', id);
            console.log('ANORMAL : l\'autorité a pu lire le prix');
        }
        catch (e) {
            console.log(`autorité lit le prix : refusé → ${expliquer(e)}`);
        }
    }
    finally {
        (0, connexion_1.fermer)(importateur);
        (0, connexion_1.fermer)(autorite);
    }
}
async function main() {
    const [commande, a, b] = process.argv.slice(2);
    const id = a ?? `LOT-2026-${String(Date.now() % 10000).padStart(4, '0')}`;
    switch (commande) {
        case 'scenario': return scenario(id);
        case 'ecouter': return ecouter();
        case 'lire': return lire(id);
        case 'prix':
            if (!a || !b)
                throw new Error('usage : prix ID MONTANT');
            return prix(a, b);
        default:
            console.log('commandes : scenario [ID] | ecouter | lire ID | prix ID MONTANT');
    }
}
main().catch((e) => { console.error(`ERREUR : ${expliquer(e)}`); process.exitCode = 1; });
