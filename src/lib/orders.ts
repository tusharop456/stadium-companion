import { doc, runTransaction, type Firestore } from 'firebase/firestore';
import type { Order } from '../types';

export type Change =
  | { status: 'preparing' | 'delivering' | 'delivered' | 'cancelled' }
  | { items: Order['items'] }
  | { rating: number };

export function nextFields(order: Order & {userId: string}, uid: string, change: Change) {
  if (!uid || order.userId !== uid || order.locked || order.status === 'cancelled') return null;
  if ('rating' in change) {
    return order.status === 'delivered' && Number.isInteger(change.rating)
      && change.rating >= 1 && change.rating <= 5 ? { rating: change.rating } : null;
  }
  if ('items' in change) {
    return order.status === 'confirmed' && change.items.length ? { items: change.items } : null;
  }
  if (change.status === 'cancelled') {
    return ['confirmed', 'preparing'].includes(order.status)
      ? { status: change.status, locked: true } : null;
  }
  const required = { preparing: 'confirmed', delivering: 'preparing', delivered: 'delivering' };
  return required[change.status] === order.status ? { status: change.status } : null;
}

// Firestore may retry this callback. Keep timers and notifications outside it.
export function changeOrder(db: Firestore, uid: string, id: string, change: Change) {
  const ref = doc(db, 'orders', id);
  return runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists()) return false;
    const patch = nextFields(snapshot.data() as Order & {userId: string}, uid, change);
    if (!patch) return false;
    tx.update(ref, patch);
    return true;
  });
}
