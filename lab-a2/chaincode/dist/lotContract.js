"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LotContract = void 0;
const fabric_contract_api_1 = require("fabric-contract-api");
const fabric_shim_1 = require("fabric-shim");
const json_stringify_deterministic_1 = __importDefault(require("json-stringify-deterministic"));
const sort_keys_recursive_1 = __importDefault(require("sort-keys-recursive"));
const regles_1 = require("./regles");
function octets(objet) {
    return Buffer.from((0, json_stringify_deterministic_1.default)((0, sort_keys_recursive_1.default)(objet)));
}
let LotContract = class LotContract extends fabric_contract_api_1.Contract {
    // ------------------------------------------------------------------ socle
    async CreerLot(ctx, id, produit, fabricant, numeroLot, peremption, quantite, empreinteCertificat) {
        (0, regles_1.exigerOrganisation)(ctx, regles_1.IMPORTATEUR);
        (0, regles_1.validerLot)(id, peremption, quantite, empreinteCertificat);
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
    async LireLot(ctx, id) {
        const donnees = await ctx.stub.getState(id);
        if (donnees.length === 0) {
            throw new Error(`le lot ${id} n'existe pas`);
        }
        return Buffer.from(donnees).toString('utf8');
    }
    async TransfererLot(ctx, id, nouveauDetenteur) {
        (0, regles_1.validerMsp)(nouveauDetenteur);
        const lot = JSON.parse(await this.LireLot(ctx, id));
        if (lot.detenteur !== ctx.clientIdentity.getMSPID()) {
            throw new Error(`accès refusé : seul le détenteur ${lot.detenteur} peut transférer le lot`);
        }
        if (lot.statut === "rappele") {
            throw new Error(`le lot ${id} est rappelé : transfert interdit`);
        }
        lot.detenteur = nouveauDetenteur;
        await ctx.stub.putState(id, octets(lot));
    }
    async RappelerLot(ctx, id, motif) {
        (0, regles_1.exigerOrganisation)(ctx, regles_1.AUTORITE);
        if (!motif || motif.length > 200) {
            throw new Error("motif absent ou de plus de 200 caractères");
        }
        const lot = JSON.parse(await this.LireLot(ctx, id));
        if (lot.statut === "rappele") {
            throw new Error(`le lot ${id} est déjà rappelé`);
        }
        lot.statut = "rappele";
        lot.motifRappel = motif;
        await ctx.stub.putState(id, octets(lot));
        const politique = new fabric_shim_1.KeyEndorsementPolicy(); // politique par clé
        politique.addOrgs("PEER", regles_1.AUTORITE);
        await ctx.stub.setStateValidationParameter(id, politique.getPolicy());
        ctx.stub.setEvent("LotRappele", octets({
            id,
            motif,
            date: ctx.stub.getDateTimestamp().toISOString(),
        }));
    }
    async LotExiste(ctx, id) {
        const donnees = await ctx.stub.getState(id);
        return donnees.length > 0;
    }
    // ---------------------------------------------------------- approfondissement
    async HistoriqueLot(ctx, id) {
        const versions = [];
        for await (const modif of ctx.stub.getHistoryForKey(id)) {
            versions.push({
                transaction: modif.txId,
                date: new Date(Number(modif.timestamp.seconds.toString()) * 1000).toISOString(),
                supprime: modif.isDelete,
                valeur: modif.value && modif.value.length > 0
                    ? JSON.parse(Buffer.from(modif.value).toString('utf8'))
                    : null,
            });
        }
        return JSON.stringify(versions); // plus récente en premier : l'ordre est conservé
    }
    // --------------------------------------------------------------------- défi
    async EnregistrerPrix(ctx, id) {
        (0, regles_1.exigerOrganisation)(ctx, regles_1.IMPORTATEUR); // 1. qui appelle ?
        if (ctx.clientIdentity.getMSPID() !== ctx.stub.getMspID()) {
            throw new Error("la transaction doit être soumise à un pair de votre organisation");
        }
        const transitoire = ctx.stub.getTransient().get("prix"); // 2. entrées valides ?
        if (!transitoire) {
            throw new Error("champ transitoire « prix » absent");
        }
        let donnees;
        try {
            donnees = JSON.parse(Buffer.from(transitoire).toString("utf8"));
        }
        catch {
            throw new Error("champ transitoire « prix » : JSON invalide");
        }
        const { prix, sel } = donnees;
        if (typeof prix !== "number" || !Number.isInteger(prix) || prix <= 0) {
            throw new Error("prix invalide : entier positif attendu");
        }
        if (typeof sel !== "string" || !/^[0-9a-fA-F]{32,}$/.test(sel)) {
            throw new Error("sel invalide : au moins 32 caractères hexadécimaux attendus");
        }
        if (!(await this.LotExiste(ctx, id))) {
            // 3. état cohérent ?
            throw new Error(`le lot ${id} n'existe pas`);
        }
        await ctx.stub.putPrivateData(regles_1.COLLECTION_PRIX, id, octets({ id, prix, sel }));
    }
    async LirePrix(ctx, id) {
        (0, regles_1.exigerOrganisation)(ctx, regles_1.IMPORTATEUR);
        const donnees = await ctx.stub.getPrivateData(regles_1.COLLECTION_PRIX, id);
        if (!donnees || donnees.length === 0) {
            throw new Error(`aucun prix enregistré pour le lot ${id}`);
        }
        return Buffer.from(donnees).toString("utf8");
    }
    async EmpreintePrix(ctx, id) {
        const empreinte = await ctx.stub.getPrivateDataHash(regles_1.COLLECTION_PRIX, id);
        if (!empreinte || empreinte.length === 0) {
            throw new Error(`aucun prix enregistré pour le lot ${id}`);
        }
        return Buffer.from(empreinte).toString("hex");
    }
};
exports.LotContract = LotContract;
__decorate([
    (0, fabric_contract_api_1.Transaction)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [fabric_contract_api_1.Context, String, String, String, String, String, Number, String]),
    __metadata("design:returntype", Promise)
], LotContract.prototype, "CreerLot", null);
__decorate([
    (0, fabric_contract_api_1.Transaction)(false),
    (0, fabric_contract_api_1.Returns)('string'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [fabric_contract_api_1.Context, String]),
    __metadata("design:returntype", Promise)
], LotContract.prototype, "LireLot", null);
__decorate([
    (0, fabric_contract_api_1.Transaction)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [fabric_contract_api_1.Context, String, String]),
    __metadata("design:returntype", Promise)
], LotContract.prototype, "TransfererLot", null);
__decorate([
    (0, fabric_contract_api_1.Transaction)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [fabric_contract_api_1.Context, String, String]),
    __metadata("design:returntype", Promise)
], LotContract.prototype, "RappelerLot", null);
__decorate([
    (0, fabric_contract_api_1.Transaction)(false),
    (0, fabric_contract_api_1.Returns)('boolean'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [fabric_contract_api_1.Context, String]),
    __metadata("design:returntype", Promise)
], LotContract.prototype, "LotExiste", null);
__decorate([
    (0, fabric_contract_api_1.Transaction)(false),
    (0, fabric_contract_api_1.Returns)('string'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [fabric_contract_api_1.Context, String]),
    __metadata("design:returntype", Promise)
], LotContract.prototype, "HistoriqueLot", null);
__decorate([
    (0, fabric_contract_api_1.Transaction)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [fabric_contract_api_1.Context, String]),
    __metadata("design:returntype", Promise)
], LotContract.prototype, "EnregistrerPrix", null);
__decorate([
    (0, fabric_contract_api_1.Transaction)(false),
    (0, fabric_contract_api_1.Returns)('string'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [fabric_contract_api_1.Context, String]),
    __metadata("design:returntype", Promise)
], LotContract.prototype, "LirePrix", null);
__decorate([
    (0, fabric_contract_api_1.Transaction)(false),
    (0, fabric_contract_api_1.Returns)('string'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [fabric_contract_api_1.Context, String]),
    __metadata("design:returntype", Promise)
], LotContract.prototype, "EmpreintePrix", null);
exports.LotContract = LotContract = __decorate([
    (0, fabric_contract_api_1.Info)({ title: 'LotContract', description: 'Traçabilité des lots de produits de santé' })
], LotContract);
//# sourceMappingURL=lotContract.js.map