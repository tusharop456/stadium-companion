import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Firestore } from 'firebase/firestore';
import { changeOrder, nextFields } from './orders';
import { requireGenerationToken } from '../../generationAuth';

const transact = vi.hoisted(() => vi.fn());
vi.mock('firebase/firestore', () => ({doc: () => 'order', runTransaction: transact}));
const current = { id: 'one', userId: 'owner', status: 'confirmed' as const, items: [], timestamp: 1 };
const cancel = { status: 'cancelled' as const };
describe('order transitions', () => {
  it('rejects cross-user writes, skipped stages and late cancellations', () => {
    expect(nextFields(current, 'other', cancel)).toBeNull();
    expect(nextFields(current, 'owner', {status:'delivered'})).toBeNull();
    expect(nextFields({...current, status:'delivering'}, 'owner', cancel)).toBeNull();
    expect(nextFields({...current, status:'preparing'}, 'owner', cancel)).toEqual({...cancel, locked:true});
  });

  it('rechecks ownership and status when a concurrent cancellation forces a retry', async () => {
    const committed = vi.fn();
    const discarded = vi.fn();
    transact.mockImplementationOnce(async (_, callback) => {
      const attempt = (data: object, update: typeof committed) =>
        callback({get: async () => ({exists: () => true, data: () => data}), update});
      await attempt(current, discarded);
      return attempt({...current, ...cancel, locked:true}, committed);
    });
    expect(await changeOrder({} as Firestore, 'owner', 'one', {status:'preparing'})).toBe(false);
    expect(discarded).toHaveBeenCalledWith('order', {status:'preparing'});
    expect(committed).not.toHaveBeenCalled();
  });
});

describe('generation is opt-in', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('denies missing configuration, missing credentials and a different bearer', () => {
    const secret = 'x'.repeat(40);
    const next = vi.fn();
    const sendStatus = vi.fn();
    const call = (value?: string) =>
      requireGenerationToken({get: () => value} as any, {sendStatus} as any, next);
    vi.stubEnv('GENERATION_TOKEN', '');
    call();
    expect(sendStatus).toHaveBeenCalledWith(404);
    vi.stubEnv('GENERATION_TOKEN', secret);
    call();
    call('Bearer ' + 'y'.repeat(40));
    expect(sendStatus).toHaveBeenLastCalledWith(401);
    expect(next).not.toHaveBeenCalled();
    call('Bearer ' + secret);
    expect(next).toHaveBeenCalledOnce();
  });
});
