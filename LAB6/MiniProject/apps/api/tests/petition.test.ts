import { petitionSchema, signPetitionResponseSchema } from '@s3t/contracts';
import request from 'supertest';
import { expect, it, vi } from 'vitest';

import { PetitionModel, PetitionSignatureModel, toDto } from '../src/models.ts';
import { PETITION_ID } from '../src/routes/petition.ts';
import { bearer, createTestApp, useDatabase } from './helpers.ts';

useDatabase();
const app = createTestApp();
const sign = (user?: string) => request(app).post('/api/v2/petition/sign').set(user ? bearer(user) : {});
const createPetition = () =>
  PetitionModel.create({ _id: PETITION_ID, title: 'Demo petition', description: 'Demo', goal: 100, isDemo: true });
const stored = async () => toDto(petitionSchema, await PetitionModel.findById(PETITION_ID).orFail().lean());

it('requires a signed-in user', async () => {
  await createPetition();
  expect((await sign()).status).toBe(401);
  expect((await stored()).count).toBe(0);
});

it('counts 40 simultaneous signers exactly once each', async () => {
  await createPetition();
  const responses = await Promise.all(Array.from({ length: 40 }, (_, index) => sign(`user${index}`)));
  expect(responses.every(({ status }) => status === 200)).toBe(true);
  expect(await stored()).toMatchObject({ count: 40, version: 41 });
});

it('counts repeated and simultaneous requests of one account once', async () => {
  await createPetition();
  const responses = await Promise.all(Array.from({ length: 10 }, () => sign('alice')));
  const results = responses.map((res) => signPetitionResponseSchema.parse(res.body));
  expect(results.filter(({ alreadySigned }) => !alreadySigned)).toHaveLength(1);
  expect(results.every(({ petition }) => petition.count === 1)).toBe(true);
  expect((await stored()).count).toBe(1);
});

it('keeps no signature when the count cannot be raised', async () => {
  expect((await sign('alice')).status).toBe(404);
  expect(await PetitionSignatureModel.countDocuments()).toBe(0);

  await createPetition();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(PetitionModel, 'findByIdAndUpdate').mockImplementationOnce(() => {
    throw new Error('disk full');
  });
  expect((await sign('alice')).status).toBe(500);
  expect(await PetitionSignatureModel.countDocuments()).toBe(0);
  expect((await sign('alice')).body).toMatchObject({ alreadySigned: false, petition: { count: 1 } });
});
