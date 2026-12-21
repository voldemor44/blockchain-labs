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
exports.ouvrirSession = ouvrirSession;
exports.fermer = fermer;
// Connexion à un pair par le service Gateway, avec l'identité d'un utilisateur d'une organisation.
// Rien n'est écrit en dur : le réseau de test est cherché à côté du dossier du lab.
const grpc = __importStar(require("@grpc/grpc-js"));
const fabric_gateway_1 = require("@hyperledger/fabric-gateway");
const crypto = __importStar(require("node:crypto"));
const node_fs_1 = require("node:fs");
const path = __importStar(require("node:path"));
const FABRIC_SAMPLES = process.env.FABRIC_SAMPLES ?? path.resolve(__dirname, '..', '..', '..', 'fabric-samples');
const TN = path.join(FABRIC_SAMPLES, 'test-network');
const PAIRS = {
    '1': { adresse: 'localhost:7051', hote: 'peer0.org1.example.com' },
    '2': { adresse: 'localhost:9051', hote: 'peer0.org2.example.com' },
};
async function premierFichier(dossier) {
    const fichiers = await node_fs_1.promises.readdir(dossier);
    if (fichiers.length === 0)
        throw new Error(`dossier vide : ${dossier}`);
    return path.join(dossier, fichiers[0]);
}
// org : '1' (importateur) ou '2' (autorité) ; utilisateur : 'User1' par défaut, jamais l'administrateur
async function ouvrirSession(org, utilisateur = process.env.UTILISATEUR ?? 'User1') {
    const pair = PAIRS[org];
    if (!pair)
        throw new Error(`organisation inconnue : ${org}`);
    const dossierOrg = path.join(TN, 'organizations', 'peerOrganizations', `org${org}.example.com`);
    const msp = path.join(dossierOrg, 'users', `${utilisateur}@org${org}.example.com`, 'msp');
    const tlsCa = await node_fs_1.promises.readFile(path.join(dossierOrg, 'peers', `peer0.org${org}.example.com`, 'tls', 'ca.crt'));
    const client = new grpc.Client(pair.adresse, grpc.credentials.createSsl(tlsCa), { 'grpc.ssl_target_name_override': pair.hote });
    const identity = { mspId: `Org${org}MSP`, credentials: await node_fs_1.promises.readFile(await premierFichier(path.join(msp, 'signcerts'))) };
    const cle = crypto.createPrivateKey(await node_fs_1.promises.readFile(await premierFichier(path.join(msp, 'keystore'))));
    const signer = fabric_gateway_1.signers.newPrivateKeySigner(cle);
    const gateway = (0, fabric_gateway_1.connect)({
        client, identity, signer, hash: fabric_gateway_1.hash.sha256,
        evaluateOptions: () => ({ deadline: Date.now() + 5_000 }),
        endorseOptions: () => ({ deadline: Date.now() + 15_000 }),
        submitOptions: () => ({ deadline: Date.now() + 5_000 }),
        commitStatusOptions: () => ({ deadline: Date.now() + 60_000 }),
    });
    return { client, gateway, msp: `Org${org}MSP`, utilisateur };
}
function fermer(s) {
    s.gateway.close();
    s.client.close();
}
