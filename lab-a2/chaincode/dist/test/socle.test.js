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
(0, node_test_1.test)('socle 1 — l\'importateur crée un lot, qui se relit', async () => {
    const f = (0, fauxContexte_1.fauxContexte)('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0001', 'Amoxicilline 500 mg', 'Fabricant X', 'A2611', '2028-06-30', 1200, fauxContexte_1.EMPREINTE);
    const lot = JSON.parse(await c.LireLot(f.ctx, 'LOT-2026-0001'));
    strict_1.default.equal(lot.detenteur, 'Org1MSP');
    strict_1.default.equal(lot.statut, 'actif');
    strict_1.default.equal(lot.quantite, 1200);
    strict_1.default.equal(lot.creeLe, '2026-11-14T09:00:00.000Z');
});
(0, node_test_1.test)('socle 2 — un lot ne se crée pas deux fois', async () => {
    const f = (0, fauxContexte_1.fauxContexte)('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0002', 'p', 'f', 'n', '2028-06-30', 10, fauxContexte_1.EMPREINTE);
    await strict_1.default.rejects(c.CreerLot(f.ctx, 'LOT-2026-0002', 'p', 'f', 'n', '2028-06-30', 10, fauxContexte_1.EMPREINTE), /existe déjà/);
});
(0, node_test_1.test)('socle 3 — lire un lot inexistant lève une erreur', async () => {
    const f = (0, fauxContexte_1.fauxContexte)('Org2MSP');
    await strict_1.default.rejects(c.LireLot(f.ctx, 'LOT-2026-9999'), /n'existe pas/);
});
(0, node_test_1.test)('socle 4 — le détenteur transfère le lot', async () => {
    const f = (0, fauxContexte_1.fauxContexte)('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0003', 'p', 'f', 'n', '2028-06-30', 10, fauxContexte_1.EMPREINTE);
    await c.TransfererLot(f.ctx, 'LOT-2026-0003', 'Org3MSP');
    strict_1.default.equal(JSON.parse(await c.LireLot(f.ctx, 'LOT-2026-0003')).detenteur, 'Org3MSP');
});
(0, node_test_1.test)('socle 5 — l\'autorité rappelle un lot et émet l\'événement LotRappele', async () => {
    const f = (0, fauxContexte_1.fauxContexte)('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0004', 'p', 'f', 'n', '2028-06-30', 10, fauxContexte_1.EMPREINTE);
    f.changerMsp('Org2MSP');
    await c.RappelerLot(f.ctx, 'LOT-2026-0004', 'falsification suspectée');
    const lot = JSON.parse(await c.LireLot(f.ctx, 'LOT-2026-0004'));
    strict_1.default.equal(lot.statut, 'rappele');
    strict_1.default.equal(lot.motifRappel, 'falsification suspectée');
    strict_1.default.equal(f.evenements.length, 1);
    strict_1.default.equal(f.evenements[0].nom, 'LotRappele');
});
(0, node_test_1.test)('socle 6 — la sérialisation trie les clés (déterminisme)', async () => {
    const f = (0, fauxContexte_1.fauxContexte)('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0005', 'p', 'f', 'n', '2028-06-30', 10, fauxContexte_1.EMPREINTE);
    const texte = Buffer.from(f.etat.get('LOT-2026-0005')).toString('utf8');
    const cles = Object.keys(JSON.parse(texte));
    strict_1.default.deepEqual(cles, [...cles].sort());
});
//# sourceMappingURL=socle.test.js.map