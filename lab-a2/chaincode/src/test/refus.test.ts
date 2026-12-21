// Tests du SOCLE, fournis avec le squelette. Ils doivent tous passer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LotContract } from '../lotContract';
import { EMPREINTE, fauxContexte } from './fauxContexte';

const c = new LotContract();

test('refus — l\'autorité ne crée pas de lot', async () => {
    const f = fauxContexte('Org2MSP');
    await assert.rejects(c.CreerLot(f.ctx, 'LOT-2026-0011', 'p', 'f', 'n', '2028-06-30', 10, EMPREINTE), /accès refusé/);
});

test('refus — l\'importateur ne rappelle pas', async () => {
    const f = fauxContexte('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0012', 'p', 'f', 'n', '2028-06-30', 10, EMPREINTE);
    await assert.rejects(c.RappelerLot(f.ctx, 'LOT-2026-0012', 'essai'), /accès refusé/);
});

test('refus — un lot rappelé ne se transfère plus', async () => {
    const f = fauxContexte('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0010', 'p', 'f', 'n', '2028-06-30', 10, EMPREINTE);
    f.changerMsp('Org2MSP');
    await c.RappelerLot(f.ctx, 'LOT-2026-0010', 'contrôle');
    f.changerMsp('Org1MSP');
    await assert.rejects(c.TransfererLot(f.ctx, 'LOT-2026-0010', 'Org3MSP'), /rappelé/);
});

test('refus — un non-détenteur ne transfère pas', async () => {
    const f = fauxContexte('Org1MSP');
    await c.CreerLot(f.ctx, 'LOT-2026-0013', 'p', 'f', 'n', '2028-06-30', 10, EMPREINTE);
    f.changerMsp('Org2MSP');
    await assert.rejects(c.TransfererLot(f.ctx, 'LOT-2026-0013', 'Org3MSP'), /seul le détenteur/);
});

test('refus — une quantité nulle, négative ou décimale', async () => {
    const f = fauxContexte('Org1MSP');
    for (const q of [0, -5, 1.5]) {
        await assert.rejects(c.CreerLot(f.ctx, 'LOT-2026-0014', 'p', 'f', 'n', '2028-06-30', q, EMPREINTE), /quantité invalide/);
    }
});

test('refus — une empreinte mal formée', async () => {
    const f = fauxContexte('Org1MSP');
    await assert.rejects(c.CreerLot(f.ctx, 'LOT-2026-0015', 'p', 'f', 'n', '2028-06-30', 10, 'abc'), /empreinte invalide/);
});