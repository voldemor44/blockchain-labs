import { Object, Property } from 'fabric-contract-api';

@Object()
export class Lot {
    @Property() public docType: string = 'lot';
    @Property() public id: string = '';
    @Property() public produit: string = '';
    @Property() public fabricant: string = '';
    @Property() public numeroLot: string = '';
    @Property() public peremption: string = '';          // AAAA-MM-JJ
    @Property() public quantite: number = 0;              // nombre d'unités, entier
    @Property() public detenteur: string = '';            // MSP de l'organisation détentrice
    @Property() public statut: string = 'actif';          // actif ou rappele
    @Property() public empreinteCertificat: string = '';  // SHA-256 du certificat d'analyse
    @Property() public creeLe: string = '';               // horodatage de la transaction de création
    @Property() public motifRappel?: string;
}
