import { Context, Contract, Info, Returns, Transaction } from 'fabric-contract-api';
import { KeyEndorsementPolicy } from 'fabric-shim';
import stringify from 'json-stringify-deterministic';
import sortKeysRecursive from 'sort-keys-recursive';
import { Lot } from './lot';
import { AUTORITE, COLLECTION_PRIX, IMPORTATEUR, exigerOrganisation, validerLot, validerMsp } from './regles';

function octets(objet: object): Buffer {
    return Buffer.from(stringify(sortKeysRecursive(objet)));
}

@Info({ title: 'LotContract', description: 'Traçabilité des lots de produits de santé' })
export class LotContract extends Contract {

    // ------------------------------------------------------------------ socle
    @Transaction()
    public async CreerLot(ctx: Context, id: string, produit: string, fabricant: string,
        numeroLot: string, peremption: string, quantite: number,
        empreinteCertificat: string): Promise<void> {
            
        exigerOrganisation(ctx, IMPORTATEUR); 
        validerLot(id, peremption, quantite, empreinteCertificat); 
        if (await this.LotExiste(ctx, id)) {
          throw new Error(`le lot ${id} existe déjà`);
        }

        const lot = {
          id,
          produit,
          fabricant,
          numeroLot,
          peremption,
          quantite,
          detenteur: ctx.clientIdentity.getMSPID(),
          statut: "actif",
          empreinteCertificat: empreinteCertificat,
          creeLe: ctx.stub.getDateTimestamp().toISOString(),
        };
        

        await ctx.stub.putState(id, octets(lot));
    }

    @Transaction(false)
    @Returns('string')
    public async LireLot(ctx: Context, id: string): Promise<string> {
        const donnees = await ctx.stub.getState(id);
        if (donnees.length === 0) {
            throw new Error(`le lot ${id} n'existe pas`);
        }
        return Buffer.from(donnees).toString('utf8');
    }

    @Transaction()
    public async TransfererLot(ctx: Context, id: string, nouveauDetenteur: string): Promise<void> {
        validerMsp(nouveauDetenteur);
        const lot = JSON.parse(await this.LireLot(ctx, id)) as Lot;

        if (lot.detenteur !== ctx.clientIdentity.getMSPID()) {
          throw new Error(
            `accès refusé : seul le détenteur ${lot.detenteur} peut transférer le lot`,
          );
        }

        if (lot.statut === "rappele") {
          throw new Error(`le lot ${id} est rappelé : transfert interdit`);
        }

        lot.detenteur = nouveauDetenteur;
        await ctx.stub.putState(id, octets(lot));
    }

    @Transaction()
    public async RappelerLot(ctx: Context, id: string, motif: string): Promise<void> {
        exigerOrganisation(ctx, AUTORITE);
        if (!motif || motif.length > 200) {
          throw new Error("motif absent ou de plus de 200 caractères");
        }

        const lot = JSON.parse(await this.LireLot(ctx, id)) as Lot;
        if (lot.statut === "rappele") {
          throw new Error(`le lot ${id} est déjà rappelé`);
        }

        lot.statut = "rappele";
        lot.motifRappel = motif;
        await ctx.stub.putState(id, octets(lot));

        const politique = new KeyEndorsementPolicy(); // politique par clé
        politique.addOrgs("PEER", AUTORITE);
        await ctx.stub.setStateValidationParameter(id, politique.getPolicy());

        ctx.stub.setEvent(
          "LotRappele",
          octets({
            id,
            motif,
            date: ctx.stub.getDateTimestamp().toISOString(),
          }),
        );

    }

    @Transaction(false)
    @Returns('boolean')
    public async LotExiste(ctx: Context, id: string): Promise<boolean> {
        const donnees = await ctx.stub.getState(id);
        return donnees.length > 0;
    }

    // ---------------------------------------------------------- approfondissement
    @Transaction(false)
    @Returns('string')
    public async HistoriqueLot(ctx: Context, id: string): Promise<string> {
        // À COMPLÉTER (voir la fiche du lab)
        throw new Error('HistoriqueLot : à compléter');
    }

    // --------------------------------------------------------------------- défi
    @Transaction()
    public async EnregistrerPrix(ctx: Context, id: string): Promise<void> {
        // À COMPLÉTER (voir la fiche du lab)
        throw new Error('EnregistrerPrix : à compléter');
    }

    @Transaction(false)
    @Returns('string')
    public async LirePrix(ctx: Context, id: string): Promise<string> {
        // À COMPLÉTER (voir la fiche du lab)
        throw new Error('LirePrix : à compléter');
    }

    @Transaction(false)
    @Returns('string')
    public async EmpreintePrix(ctx: Context, id: string): Promise<string> {
        // À COMPLÉTER (voir la fiche du lab)
        throw new Error('EmpreintePrix : à compléter');
    }
}
