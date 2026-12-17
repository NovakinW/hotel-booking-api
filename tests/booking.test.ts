import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = 'http://localhost:3000';

async function api(path: string, opts: { method?: string; token?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.token) headers['Authorization'] = `Bearer ${opts.token}`;
  const res = await fetch(BASE + path, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}

function isoDate(offsetDays: number): string {
  const ms = Date.UTC(2030, 0, 1) + offsetDays * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

const email = `test-${Date.now()}@test.com`;
const password = 'secret123';
const start = Math.floor(Math.random() * 20000);
const dates = { room_id: 1, check_in: isoDate(start), check_out: isoDate(start + 3) };

let token = '';
let bookingId = 0;

test('подготовка: регистрация и вход', async () => {
  const reg = await api('/register', { method: 'POST', body: { email, password } });
  assert.equal(reg.status, 201);
  const login = await api('/login', { method: 'POST', body: { email, password } });
  assert.equal(login.status, 200);
  token = login.data.token;
});

test('две одновременные брони на те же даты: одна проходит, вторая получает 409', async () => {
  const [a, b] = await Promise.all([
    api('/bookings', { method: 'POST', token, body: dates }),
    api('/bookings', { method: 'POST', token, body: dates }),
  ]);
  const statuses = [a.status, b.status].sort();
  assert.deepEqual(statuses, [201, 409]);
  bookingId = (a.status === 201 ? a : b).data.id;
});

test('после отмены те же даты можно забронировать снова', async () => {
  const cancel = await api(`/bookings/${bookingId}/cancel`, { method: 'PATCH', token });
  assert.equal(cancel.status, 200);
  assert.equal(cancel.data.status, 'cancelled');

  const again = await api('/bookings', { method: 'POST', token, body: dates });
  assert.equal(again.status, 201);
});

test('без токена бронь создать нельзя', async () => {
  const res = await api('/bookings', { method: 'POST', body: dates });
  assert.equal(res.status, 401);
});
