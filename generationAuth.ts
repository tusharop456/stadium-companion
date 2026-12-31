import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';

// This developer-only endpoint is separate from spectator sign-in.
export const requireGenerationToken: RequestHandler = (req, res, next) => {
  const token = process.env.GENERATION_TOKEN;
  if (!token || token.trim().length < 32) {
    res.sendStatus(404);
    return;
  }
  const expected = Buffer.from('Bearer ' + token);
  const supplied = Buffer.from(req.get('authorization') || '');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    res.sendStatus(401);
    return;
  }
  next();
};
