import { Router, type Request, type Response } from 'express';
import type {
  BookingRecord,
  HealthLogEntry,
  PetProfile,
  PetReminder,
} from '../../src/types/petCare.ts';
import { requireAuthenticatedAccount } from '../httpHelpers.ts';
import { isAllowedRequestOrigin } from '../oauthHelpers.ts';
import {
  addHealthLogForAccount,
  addReminderForAccount,
  cancelAllBookingsForAccount,
  cancelBookingForAccount,
  createBookingForAccount,
  createPetForAccount,
  deletePetForAccount,
  toggleReminderForAccount,
} from '../petCareStore.ts';

export const petsAndBookingsRouter = Router();

petsAndBookingsRouter.post('/api/pets', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const acc = requireAuthenticatedAccount(req, res);
  if (!acc) return;
  const body = req.body as { pet?: PetProfile };
  if (!body?.pet || typeof body.pet !== 'object' || !body.pet.name) {
    res.status(400).json({ error: 'INVALID_PET' });
    return;
  }
  const pets = createPetForAccount(acc.uid, body.pet);
  res.status(201).json({ pets });
});

petsAndBookingsRouter.delete('/api/pets/:petId', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const acc = requireAuthenticatedAccount(req, res);
  if (!acc) return;
  const pets = deletePetForAccount(acc.uid, String(req.params['petId'] || ''));
  res.json({ pets });
});

petsAndBookingsRouter.post('/api/pets/:petId/logs', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const acc = requireAuthenticatedAccount(req, res);
  if (!acc) return;
  const body = req.body as { log?: HealthLogEntry };
  if (!body?.log || typeof body.log !== 'object') {
    res.status(400).json({ error: 'INVALID_LOG' });
    return;
  }
  try {
    const pets = addHealthLogForAccount(acc.uid, String(req.params['petId'] || ''), body.log);
    res.status(201).json({ pets });
  } catch {
    res.status(404).json({ error: 'PET_NOT_FOUND' });
  }
});

petsAndBookingsRouter.post('/api/pets/:petId/reminders', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const acc = requireAuthenticatedAccount(req, res);
  if (!acc) return;
  const body = req.body as { reminder?: PetReminder };
  if (!body?.reminder || typeof body.reminder !== 'object') {
    res.status(400).json({ error: 'INVALID_REMINDER' });
    return;
  }
  try {
    const pets = addReminderForAccount(
      acc.uid,
      String(req.params['petId'] || ''),
      body.reminder,
    );
    res.status(201).json({ pets });
  } catch {
    res.status(404).json({ error: 'PET_NOT_FOUND' });
  }
});

petsAndBookingsRouter.patch('/api/pets/:petId/reminders/:reminderId', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const acc = requireAuthenticatedAccount(req, res);
  if (!acc) return;
  const body = req.body as { status?: PetReminder['status'] };
  const status =
    body?.status === 'completed' || body?.status === 'upcoming_soon'
      ? body.status
      : 'on_schedule';
  try {
    const pets = toggleReminderForAccount(
      acc.uid,
      String(req.params['petId'] || ''),
      String(req.params['reminderId'] || ''),
      status,
    );
    res.json({ pets });
  } catch {
    res.status(404).json({ error: 'PET_NOT_FOUND' });
  }
});

petsAndBookingsRouter.post('/api/bookings', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const acc = requireAuthenticatedAccount(req, res);
  if (!acc) return;
  const body = req.body as { booking?: BookingRecord };
  if (!body?.booking || typeof body.booking !== 'object' || !body.booking.id) {
    res.status(400).json({ error: 'INVALID_BOOKING' });
    return;
  }
  const bookings = createBookingForAccount(acc.uid, body.booking);
  res.status(201).json({ bookings });
});

petsAndBookingsRouter.post('/api/bookings/cancel-all', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const acc = requireAuthenticatedAccount(req, res);
  if (!acc) return;
  const body = req.body as { bookingIds?: unknown };
  const ids = Array.isArray(body?.bookingIds)
    ? body.bookingIds.map((v) => String(v))
    : [];
  const bookings = cancelAllBookingsForAccount(acc.uid, ids);
  res.json({ bookings });
});

petsAndBookingsRouter.post('/api/bookings/:bookingId/cancel', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const acc = requireAuthenticatedAccount(req, res);
  if (!acc) return;
  const bookings = cancelBookingForAccount(acc.uid, String(req.params['bookingId'] || ''));
  res.json({ bookings });
});
