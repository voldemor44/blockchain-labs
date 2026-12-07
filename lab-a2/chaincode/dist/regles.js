"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COLLECTION_PRIX = exports.AUTORITE = exports.IMPORTATEUR = void 0;
exports.exigerOrganisation = exigerOrganisation;
exports.validerLot = validerLot;
exports.validerMsp = validerMsp;
exports.IMPORTATEUR = 'Org1MSP';
exports.AUTORITE = 'Org2MSP';
exports.COLLECTION_PRIX = 'prixImportateur';
function exigerOrganisation(ctx, msp) {
    const appelant = ctx.clientIdentity.getMSPID();
    if (appelant !== msp) {
        throw new Error(`accès refusé : ${appelant} n'est pas ${msp}`);
    }
}
function validerLot(id, peremption, quantite, empreinte) {
    if (!/^LOT-[A-Z0-9-]{4,40}$/.test(id))
        throw new Error(`identifiant invalide : ${id}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(peremption))
        throw new Error(`date invalide : ${peremption}`);
    if (!Number.isInteger(quantite) || quantite <= 0)
        throw new Error(`quantité invalide : ${quantite}`);
    if (!/^[0-9a-f]{64}$/.test(empreinte))
        throw new Error('empreinte invalide : 64 caractères hexadécimaux attendus');
}
function validerMsp(msp) {
    if (!/^[A-Za-z0-9]+MSP$/.test(msp))
        throw new Error(`identifiant MSP invalide : ${msp}`);
}
//# sourceMappingURL=regles.js.map