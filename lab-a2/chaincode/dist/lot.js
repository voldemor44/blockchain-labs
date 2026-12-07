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
Object.defineProperty(exports, "__esModule", { value: true });
exports.Lot = void 0;
const fabric_contract_api_1 = require("fabric-contract-api");
let Lot = class Lot {
    docType = 'lot';
    id = '';
    produit = '';
    fabricant = '';
    numeroLot = '';
    peremption = ''; // AAAA-MM-JJ
    quantite = 0; // nombre d'unités, entier
    detenteur = ''; // MSP de l'organisation détentrice
    statut = 'actif'; // actif ou rappele
    empreinteCertificat = ''; // SHA-256 du certificat d'analyse
    creeLe = ''; // horodatage de la transaction de création
    motifRappel;
};
exports.Lot = Lot;
__decorate([
    (0, fabric_contract_api_1.Property)(),
    __metadata("design:type", String)
], Lot.prototype, "docType", void 0);
__decorate([
    (0, fabric_contract_api_1.Property)(),
    __metadata("design:type", String)
], Lot.prototype, "id", void 0);
__decorate([
    (0, fabric_contract_api_1.Property)(),
    __metadata("design:type", String)
], Lot.prototype, "produit", void 0);
__decorate([
    (0, fabric_contract_api_1.Property)(),
    __metadata("design:type", String)
], Lot.prototype, "fabricant", void 0);
__decorate([
    (0, fabric_contract_api_1.Property)(),
    __metadata("design:type", String)
], Lot.prototype, "numeroLot", void 0);
__decorate([
    (0, fabric_contract_api_1.Property)(),
    __metadata("design:type", String)
], Lot.prototype, "peremption", void 0);
__decorate([
    (0, fabric_contract_api_1.Property)(),
    __metadata("design:type", Number)
], Lot.prototype, "quantite", void 0);
__decorate([
    (0, fabric_contract_api_1.Property)(),
    __metadata("design:type", String)
], Lot.prototype, "detenteur", void 0);
__decorate([
    (0, fabric_contract_api_1.Property)(),
    __metadata("design:type", String)
], Lot.prototype, "statut", void 0);
__decorate([
    (0, fabric_contract_api_1.Property)(),
    __metadata("design:type", String)
], Lot.prototype, "empreinteCertificat", void 0);
__decorate([
    (0, fabric_contract_api_1.Property)(),
    __metadata("design:type", String)
], Lot.prototype, "creeLe", void 0);
__decorate([
    (0, fabric_contract_api_1.Property)(),
    __metadata("design:type", String)
], Lot.prototype, "motifRappel", void 0);
exports.Lot = Lot = __decorate([
    (0, fabric_contract_api_1.Object)()
], Lot);
//# sourceMappingURL=lot.js.map