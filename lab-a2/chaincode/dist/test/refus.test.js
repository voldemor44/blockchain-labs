"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// Tests du SOCLE, fournis avec le squelette. Ils doivent tous passer.
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const lotContract_1 = require("../lotContract");
const fauxContexte_1 = require("./fauxContexte");
const c = new lotContract_1.LotContract();
(0, node_test_1.test)('refus — l\'autorité ne crée pas de lot', async () => {
    const f = (0, fauxContexte_1.fauxContexte)('Org2MSP');
    await strict_1.default.rejects(c.CreerLot(f.ctx, 'LOT-2026-0011', 'p', 'f', 'n', '2028-06-30', 10, fauxContexte_1.EMPREINTE), /accès refusé/);
});
(0, node_test_1.test)('refus — l\'importateur ne rappelle pas', async () => {
    const f = (0, fauxContexte_1.fauxContexte)('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0012', 'p', 'f', 'n', '2028-06-30', 10, fauxContexte_1.EMPREINTE);
    await strict_1.default.rejects(c.RappelerLot(f.ctx, 'LOT-2026-0012', 'essai'), /accès refusé/);
});
(0, node_test_1.test)('refus — un lot rappelé ne se transfère plus', async () => {
    const f = (0, fauxContexte_1.fauxContexte)('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0010', 'p', 'f', 'n', '2028-06-30', 10, fauxContexte_1.EMPREINTE);
    f.changerMsp('Org2MSP');
    await c.RappelerLot(f.ctx, 'LOT-2026-0010', 'contrôle');
    f.changerMsp('Org1MSP');
    await strict_1.default.rejects(c.TransfererLot(f.ctx, 'LOT-2026-0010', 'Org3MSP'), /rappelé/);
});
(0, node_test_1.test)('refus — un non-détenteur ne transfère pas', async () => {
    const f = (0, fauxContexte_1.fauxContexte)('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0013', 'p', 'f', 'n', '2028-06-30', 10, fauxContexte_1.EMPREINTE);
    f.changerMsp('Org2MSP');
    await strict_1.default.rejects(c.TransfererLot(f.ctx, 'LOT-2026-0013', 'Org3MSP'), /seul le détenteur/);
});
(0, node_test_1.test)('refus — une quantité nulle, négative ou décimale', async () => {
    const f = (0, fauxContexte_1.fauxContexte)('Org1MSP');
    for (const q of [0, -5, 1.5]) {
        await strict_1.default.rejects(c.CreerLot(f.ctx, 'LOT-2026-0014', 'p', 'f', 'n', '2028-06-30', q, fauxContexte_1.EMPREINTE), /quantité invalide/);
    }
});
(0, node_test_1.test)('refus — une empreinte mal formée', async () => {
    const f = (0, fauxContexte_1.fauxContexte)('Org1MSP');
    await strict_1.default.rejects(c.CreerLot(f.ctx, 'LOT-2026-0015', 'p', 'f', 'n', '2028-06-30', 10, 'abc'), /empreinte invalide/);
});
//# sourceMappingURL=refus.test.js.map