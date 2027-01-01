// Only the loopback Firestore emulator and a synthetic demo project are used.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  connectFirestoreEmulator, doc, getFirestore, getDoc, setDoc, updateDoc,
  deleteDoc, runTransaction, terminate,
} from 'firebase/firestore';

const apps = [];
function client(uid, claims = {}) {
  const app = initializeApp({projectId: 'demo-arena'}, 'test-' + apps.length);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8787,
    uid ? {mockUserToken: {sub: uid, ...claims}} : {});
  apps.push([app, db]);
  return db;
}
after(async () => {
  for (const [app, db] of apps) {
    await terminate(db);
    await deleteApp(app);
  }
});

const owner = client('owner');
const other = client('other');
const guest = client();
const editor = client('editor', {matchEditor: true});
const denied = promise => assert.rejects(promise, {code: 'permission-denied'});
const order = id => ({
  id, userId: 'owner', items: [{name: 'Soup', quantity: 1}],
  timestamp: 1000, status: 'confirmed',
});
const cancel = {status: 'cancelled', locked: true};

test('public match reads, editor-only writes', async () => {
  await setDoc(doc(editor, 'matches/game'), {time: 12});
  assert.equal((await getDoc(doc(guest, 'matches/game'))).data().time, 12);
  await denied(setDoc(doc(guest, 'matches/game'), {time: 13}));
  await denied(updateDoc(doc(owner, 'matches/game'), {time: 13}));
  await denied(deleteDoc(doc(other, 'matches/game')));
});

test('order owner and identity are immutable', async () => {
  const ref = doc(owner, 'orders/a');
  await denied(setDoc(doc(other, 'orders/a'), order('a')));
  await denied(setDoc(ref, {...order('a'), status: 'delivered'}));
  await setDoc(ref, order('a'));
  await denied(getDoc(doc(other, 'orders/a')));
  await denied(getDoc(doc(guest, 'orders/a')));
  await denied(updateDoc(doc(other, 'orders/a'), cancel));
  await denied(updateDoc(ref, {userId: 'other'}));
  await denied(updateDoc(ref, {id: 'b'}));
  await denied(updateDoc(ref, {status: 'cancelled'}));
  await denied(updateDoc(ref, {status: 'delivered'}));
  await updateDoc(ref, {items: [{name:'Tea',quantity:1}]});
  await updateDoc(ref, cancel);
  await denied(updateDoc(ref, {locked:false, status:'confirmed'}));
  await denied(updateDoc(ref, {items: []}));
  await denied(deleteDoc(ref));
});

test('normal progress permits a rating only after delivery', async () => {
  const ref = doc(owner, 'orders/b');
  await setDoc(ref, order('b'));
  await denied(updateDoc(ref, {rating: 3}));
  for (const status of ['preparing','delivering','delivered']) {
    await updateDoc(ref, {status});
  }
  await denied(updateDoc(ref, cancel));
  await denied(updateDoc(ref, {rating: 6}));
  await updateDoc(ref, {rating: 4});
});

test('a stale timer cannot advance a cancelled order', async () => {
  const ref = doc(owner, 'orders/c');
  await setDoc(ref, order('c'));
  const stale = (await getDoc(ref)).data();
  await runTransaction(owner, async tx => {
    const current = await tx.get(ref);
    assert.equal(current.data().status, 'confirmed');
    tx.update(ref, cancel);
  });
  assert.equal(stale.status,'confirmed');
  await denied(updateDoc(ref, {status:'preparing'}));
  assert.deepEqual((await getDoc(ref)).data(), {...order('c'), ...cancel});
});
