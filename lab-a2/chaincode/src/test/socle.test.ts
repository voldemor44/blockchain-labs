// Tests du SOCLE, fournis avec le squelette. Ils doivent tous passer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LotContract } from '../lotContract';
import { EMPREINTE, fauxContexte } from './fauxContexte';

const c = new LotContract();

test('socle 1 — l\'importateur crée un lot, qui se relit', async () => {
    const f = fauxContexte('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0001', 'Amoxicilline 500 mg', 'Fabricant X', 'A2611', '2028-06-30', 1200, EMPREINTE);
    const lot = JSON.parse(await c.LireLot(f.ctx, 'LOT-2026-0001'));
    assert.equal(lot.detenteur, 'Org1MSP');
    assert.equal(lot.statut, 'actif');
    assert.equal(lot.quantite, 1200);
    assert.equal(lot.creeLe, '2026-11-14T09:00:00.000Z');
});

test('socle 2 — un lot ne se crée pas deux fois', async () => {
    const f = fauxContexte('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0002', 'p', 'f', 'n', '2028-06-30', 10, EMPREINTE);
    await assert.rejects(c.CreerLot(f.ctx, 'LOT-2026-0002', 'p', 'f', 'n', '2028-06-30', 10, EMPREINTE), /existe déjà/);
});

test('socle 3 — lire un lot inexistant lève une erreur', async () => {
    const f = fauxContexte('Org2MSP');
    await assert.rejects(c.LireLot(f.ctx, 'LOT-2026-9999'), /n'existe pas/);
});

test('socle 4 — le détenteur transfère le lot', async () => {
    const f = fauxContexte('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0003', 'p', 'f', 'n', '2028-06-30', 10, EMPREINTE);
    await c.TransfererLot(f.ctx, 'LOT-2026-0003', 'Org3MSP');
    assert.equal(JSON.parse(await c.LireLot(f.ctx, 'LOT-2026-0003')).detenteur, 'Org3MSP');
});

test('socle 5 — l\'autorité rappelle un lot et émet l\'événement LotRappele', async () => {
    const f = fauxContexte('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0004', 'p', 'f', 'n', '2028-06-30', 10, EMPREINTE);
    f.changerMsp('Org2MSP');
    await c.RappelerLot(f.ctx, 'LOT-2026-0004', 'falsification suspectée');
    const lot = JSON.parse(await c.LireLot(f.ctx, 'LOT-2026-0004'));
    assert.equal(lot.statut, 'rappele');
    assert.equal(lot.motifRappel, 'falsification suspectée');
    assert.equal(f.evenements.length, 1);
    assert.equal(f.evenements[0].nom, 'LotRappele');
});

test('socle 6 — la sérialisation trie les clés (déterminisme)', async () => {
    const f = fauxContexte('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0005', 'p', 'f', 'n', '2028-06-30', 10, EMPREINTE);
    const texte = Buffer.from(f.etat.get('LOT-2026-0005')!).toString('utf8');
    const cles = Object.keys(JSON.parse(texte));
    assert.deepEqual(cles, [...cles].sort());
});
