import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db/repository.js';
import { AuthedRequest, requireAuth, signToken } from '../middleware/auth.js';

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().max(20).optional(),
  password: z.string().min(6).max(100),
  preferredLanguage: z.enum(['hi', 'gu', 'en']).optional(),
  villageOrTown: z.string().max(100).optional(),
  district: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

authRouter.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.parse(req.body);
    const existing = await db.users.findByEmail(parsed.email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    const passwordHash = await bcrypt.hash(parsed.password, 10);
    const user = await db.users.create({
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone || null,
      passwordHash,
      preferredLanguage: parsed.preferredLanguage || 'hi',
      voiceEnabled: true,
      villageOrTown: parsed.villageOrTown || null,
      district: parsed.district || null,
      state: parsed.state || null,
    });
    const token = signToken({ userId: user.id, email: user.email, name: user.name });
    const { passwordHash: _, ...safeUser } = user;
    return res.status(201).json({ token, user: safeUser });
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const user = await db.users.findByEmail(parsed.email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const valid = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const token = signToken({ userId: user.id, email: user.email, name: user.name });
    const { passwordHash: _, ...safeUser } = user;
    return res.json({ token, user: safeUser });
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  return res.json({ ok: true });
});

authRouter.get('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await db.users.findById(req.user!.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const { passwordHash: _, ...safeUser } = user;
    return res.json({ user: safeUser });
  } catch (err) {
    return next(err);
  }
});

authRouter.patch('/preferences', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(100).optional(),
      preferredLanguage: z.enum(['hi', 'gu', 'en']).optional(),
      voiceEnabled: z.boolean().optional(),
      villageOrTown: z.string().max(100).optional(),
      district: z.string().max(100).optional(),
      state: z.string().max(100).optional(),
    });
    const parsed = schema.parse(req.body);
    const updated = await db.users.update(req.user!.userId, parsed);
    if (!updated) return res.status(404).json({ error: 'User not found.' });
    const { passwordHash: _, ...safeUser } = updated;
    return res.json({ user: safeUser });
  } catch (err) {
    return next(err);
  }
});

authRouter.delete('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    await db.users.deleteAllUserData(req.user!.userId);
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});
