// The admin's People page API. Every route needs a signed-in admin.
import { Router } from 'express';

import { parseInput } from '../hangar/validate.js';
import {
  NewUser,
  SetDisabled,
  UserId,
  type ManagedUser,
  type OneOffPassword,
  type SampleRemoval,
} from '../../shared/users.js';
import {
  createLearner,
  listManagedUsers,
  removeSampleData,
  resetPassword,
  setDisabled,
} from '../services/userService.js';
import { auditContext, currentUser, requireAdmin, requireSession } from './guards.js';

export const usersRouter = Router();
usersRouter.use(requireSession, requireAdmin);

usersRouter.get('/', async (req, res) => {
  const body: ManagedUser[] = await listManagedUsers();
  res.json(body);
});

usersRouter.post('/', async (req, res) => {
  const input = parseInput(NewUser, req.body);
  const body: OneOffPassword = await createLearner(input.username, currentUser(res).id, auditContext(req));
  res.status(201).json(body);
});

usersRouter.delete('/sample', async (req, res) => {
  const body: SampleRemoval = { removed: await removeSampleData(currentUser(res).id, auditContext(req)) };
  res.json(body);
});

usersRouter.patch('/:id', async (req, res) => {
  const { id } = parseInput(UserId, req.params);
  const input = parseInput(SetDisabled, req.body);
  const body: ManagedUser = await setDisabled(id, input.disabled, currentUser(res).id, auditContext(req));
  res.json(body);
});

usersRouter.post('/:id/reset-password', async (req, res) => {
  const { id } = parseInput(UserId, req.params);
  const body: OneOffPassword = await resetPassword(id, currentUser(res).id, auditContext(req));
  res.json(body);
});
