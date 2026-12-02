// Chaincode « modeles » du Lab A3 — FOURNI aux étudiants (ils ne l'écrivent pas).
// Un enregistrement par couple (nom, version) : empreinte du manifeste, signature, clé publique, statut.
import { Context, Contract, Info, Returns, Transaction } from 'fabric-contract-api';
import stringify from 'json-stringify-deterministic';
import sortKeysRecursive from 'sort-keys-recursive';

interface Enregistrement {
    docType: 'modele';
    nom: string;
    version: string;
    empreinteManifeste: string;   // SHA-256 des octets canoniques du manifeste
    signature: string;            // Ed25519, hexadécimal (128 caractères)
    clePublique: string;          // Ed25519 brute, hexadécimal (64 caractères)
    responsable: string;
    statut: 'actif' | 'retire';
    enregistrePar: string;        // MSP de l'organisation qui a enregistré
    enregistreLe: string;
    motifRetrait?: string;
}

const hex = (n: number) => new RegExp(`^[0-9a-f]{${n}}$`);

@Info({ title: 'ModeleContract', description: 'Registre de provenance des modèles d\'IA' })
export class ModeleContract extends Contract {

    private cle(ctx: Context, nom: string, version: string): string {
        return ctx.stub.createCompositeKey('modele', [nom, version]);
    }

    @Transaction()
    public async EnregistrerModele(ctx: Context, nom: string, version: string, empreinteManifeste: string,
        signature: string, clePublique: string, responsable: string): Promise<void> {
        if (!/^[a-z0-9-]{3,40}$/.test(nom)) throw new Error(`nom invalide : ${nom}`);
        if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`version invalide : ${version}`);
        if (!hex(64).test(empreinteManifeste)) throw new Error('empreinte du manifeste invalide');
        if (!hex(128).test(signature)) throw new Error('signature invalide');
        if (!hex(64).test(clePublique)) throw new Error('clé publique invalide');
        const cle = this.cle(ctx, nom, version);
        if ((await ctx.stub.getState(cle)).length > 0) throw new Error(`${nom} ${version} est déjà enregistré`);
        const e: Enregistrement = {
            docType: 'modele', nom, version, empreinteManifeste, signature, clePublique, responsable,
            statut: 'actif', enregistrePar: ctx.clientIdentity.getMSPID(),
            enregistreLe: ctx.stub.getDateTimestamp().toISOString(),
        };
        await ctx.stub.putState(cle, Buffer.from(stringify(sortKeysRecursive(e))));
        ctx.stub.setEvent('ModeleEnregistre', Buffer.from(stringify({ nom, version })));
    }

    @Transaction(false)
    @Returns('string')
    public async LireModele(ctx: Context, nom: string, version: string): Promise<string> {
        const d = await ctx.stub.getState(this.cle(ctx, nom, version));
        if (d.length === 0) throw new Error(`${nom} ${version} n'est pas enregistré`);
        return Buffer.from(d).toString('utf8');
    }

    @Transaction()
    public async RetirerModele(ctx: Context, nom: string, version: string, motif: string): Promise<void> {
        const e = JSON.parse(await this.LireModele(ctx, nom, version)) as Enregistrement;
        const appelant = ctx.clientIdentity.getMSPID();
        if (appelant !== e.enregistrePar && appelant !== 'Org2MSP') {
            throw new Error(`accès refusé : seul ${e.enregistrePar} ou l'autorité peut retirer ce modèle`);
        }
        if (e.statut === 'retire') throw new Error(`${nom} ${version} est déjà retiré`);
        e.statut = 'retire';
        e.motifRetrait = motif;
        await ctx.stub.putState(this.cle(ctx, nom, version), Buffer.from(stringify(sortKeysRecursive(e))));
        ctx.stub.setEvent('ModeleRetire', Buffer.from(stringify({ nom, version, motif })));
    }

    @Transaction(false)
    @Returns('string')
    public async VersionsModele(ctx: Context, nom: string): Promise<string> {
        const resultat = [];
        for await (const { value } of ctx.stub.getStateByPartialCompositeKey('modele', [nom])) {
            const e = JSON.parse(Buffer.from(value).toString('utf8')) as Enregistrement;
            resultat.push({ version: e.version, statut: e.statut, enregistreLe: e.enregistreLe });
        }
        return JSON.stringify(resultat);
    }
}
