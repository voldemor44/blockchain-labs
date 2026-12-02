// Connexion à un pair par le service Gateway, avec l'identité d'un utilisateur d'une organisation.
// Rien n'est écrit en dur : le réseau de test est cherché à côté du dossier du lab.
import * as grpc from '@grpc/grpc-js';
import { connect, Gateway, hash, Identity, Signer, signers } from '@hyperledger/fabric-gateway';
import * as crypto from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

const FABRIC_SAMPLES = process.env.FABRIC_SAMPLES ?? path.resolve(__dirname, '..', '..', '..', 'fabric-samples');
const TN = path.join(FABRIC_SAMPLES, 'test-network');

const PAIRS: Record<string, { adresse: string; hote: string }> = {
    '1': { adresse: 'localhost:7051', hote: 'peer0.org1.example.com' },
    '2': { adresse: 'localhost:9051', hote: 'peer0.org2.example.com' },
};

async function premierFichier(dossier: string): Promise<string> {
    const fichiers = await fs.readdir(dossier);
    if (fichiers.length === 0) throw new Error(`dossier vide : ${dossier}`);
    return path.join(dossier, fichiers[0]);
}

export interface Session { client: grpc.Client; gateway: Gateway; msp: string; utilisateur: string }

// org : '1' (importateur) ou '2' (autorité) ; utilisateur : 'User1' par défaut, jamais l'administrateur
export async function ouvrirSession(org: string, utilisateur = process.env.UTILISATEUR ?? 'User1'): Promise<Session> {
    const pair = PAIRS[org];
    if (!pair) throw new Error(`organisation inconnue : ${org}`);
    const dossierOrg = path.join(TN, 'organizations', 'peerOrganizations', `org${org}.example.com`);
    const msp = path.join(dossierOrg, 'users', `${utilisateur}@org${org}.example.com`, 'msp');

    const tlsCa = await fs.readFile(path.join(dossierOrg, 'peers', `peer0.org${org}.example.com`, 'tls', 'ca.crt'));
    const client = new grpc.Client(pair.adresse, grpc.credentials.createSsl(tlsCa),
        { 'grpc.ssl_target_name_override': pair.hote });

    const identity: Identity = { mspId: `Org${org}MSP`, credentials: await fs.readFile(await premierFichier(path.join(msp, 'signcerts'))) };
    const cle = crypto.createPrivateKey(await fs.readFile(await premierFichier(path.join(msp, 'keystore'))));
    const signer: Signer = signers.newPrivateKeySigner(cle);

    const gateway = connect({
        client, identity, signer, hash: hash.sha256,
        evaluateOptions: () => ({ deadline: Date.now() + 5_000 }),
        endorseOptions: () => ({ deadline: Date.now() + 15_000 }),
        submitOptions: () => ({ deadline: Date.now() + 5_000 }),
        commitStatusOptions: () => ({ deadline: Date.now() + 60_000 }),
    });
    return { client, gateway, msp: `Org${org}MSP`, utilisateur };
}

export function fermer(s: Session): void {
    s.gateway.close();
    s.client.close();
}
