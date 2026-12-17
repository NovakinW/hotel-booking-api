import Fastify from 'fastify';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me';

const pool = new pg.Pool({
  connectionString: 'postgres://hotel:hotel_dev@localhost:5432/hotel',
});

const app = Fastify({ logger: true });

// достаёт номер пользователя из токена в заголовке Authorization
function getUserId(request: any): number | null {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET) as { userId: number };
    return payload.userId;
  } catch {
    return null;
  }
}

app.get('/health', async () => {
  const { rows } = await pool.query('SELECT now() AS time');
  return { status: 'ok', dbTime: rows[0].time };
});

// ОТЕЛИ
app.get('/hotels', async () => {
  const { rows } = await pool.query('SELECT * FROM hotels');
  return rows;
});

app.get('/hotels/:id', async (request, reply) => {
  const { id } = request.params as { id: string };
  const { rows } = await pool.query('SELECT * FROM hotels WHERE id = $1', [id]);
  if (rows.length === 0) {
    reply.code(404);
    return { error: 'Hotel not found' };
  }
  return rows[0];
});

// НОМЕРА
app.get('/rooms', async () => {
  const { rows } = await pool.query('SELECT * FROM rooms');
  return rows;
});

app.get('/rooms/:id', async (request, reply) => {
  const { id } = request.params as { id: string };
  const { rows } = await pool.query('SELECT * FROM rooms WHERE id = $1', [id]);
  if (rows.length === 0) {
    reply.code(404);
    return { error: 'Room not found' };
  }
  return rows[0];
});

app.get('/hotels/:id/rooms', async (request) => {
  const { id } = request.params as { id: string };
  const { rows } = await pool.query('SELECT * FROM rooms WHERE hotel_id = $1', [id]);
  return rows;
});

// РЕГИСТРАЦИЯ
app.post('/register', async (request, reply) => {
  const { email, password } = request.body as { email: string; password: string };
  const hash = await bcrypt.hash(password, 10);
  try {
    const { rows } = await pool.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, role, status',
      [email, hash]
    );
    reply.code(201);
    return rows[0];
  } catch (err: any) {
    if (err.code === '23505') {
      reply.code(409);
      return { error: 'Email already registered' };
    }
    throw err;
  }
});

// ВХОД
app.post('/login', async (request, reply) => {
  const { email, password } = request.body as { email: string; password: string };
  const { rows } = await pool.query(
    'SELECT id, password_hash, role FROM users WHERE email = $1',
    [email]
  );
  const user = rows[0];
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) {
    reply.code(401);
    return { error: 'Invalid email or password' };
  }
  const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: '1h' });
  return { token };
});

// БРОНИ: создание (только для вошедших)
app.post('/bookings', async (request, reply) => {
  const userId = getUserId(request);
  if (!userId) {
    reply.code(401);
    return { error: 'Login required' };
  }

  const { room_id, check_in, check_out } = request.body as {
    room_id: number; check_in: string; check_out: string;
  };

  const room = await pool.query('SELECT price_cents FROM rooms WHERE id = $1', [room_id]);
  if (room.rows.length === 0) {
    reply.code(404);
    return { error: 'Room not found' };
  }

  const nights = (new Date(check_out).getTime() - new Date(check_in).getTime()) / 86400000;
  if (!(nights > 0)) {
    reply.code(400);
    return { error: 'check_out must be after check_in' };
  }

  const total = Number(room.rows[0].price_cents) * nights;

  try {
    const { rows } = await pool.query(
      `INSERT INTO bookings (user_id, room_id, check_in, check_out, total_price_cents)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [userId, room_id, check_in, check_out, total]
    );
    reply.code(201);
    return rows[0];
  } catch (err: any) {
    if (err.code === '23P01') {
      reply.code(409);
      return { error: 'Room is already booked for these dates' };
    }
    throw err;
  }
});

// БРОНИ: мои брони
app.get('/bookings', async (request, reply) => {
  const userId = getUserId(request);
  if (!userId) {
    reply.code(401);
    return { error: 'Login required' };
  }
  const { rows } = await pool.query(
    'SELECT * FROM bookings WHERE user_id = $1 ORDER BY id',
    [userId]
  );
  return rows;
});

// БРОНИ: одна моя бронь
app.get('/bookings/:id', async (request, reply) => {
  const userId = getUserId(request);
  if (!userId) {
    reply.code(401);
    return { error: 'Login required' };
  }
  const { id } = request.params as { id: string };
  const { rows } = await pool.query(
    'SELECT * FROM bookings WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (rows.length === 0) {
    reply.code(404);
    return { error: 'Booking not found' };
  }
  return rows[0];
});
// ОТМЕНА БРОНИ (только владелец)
app.patch('/bookings/:id/cancel', async (request, reply) => {
  const userId = getUserId(request);
  if (!userId) {
    reply.code(401);
    return { error: 'Login required' };
  }
  const { id } = request.params as { id: string };
  const { rows } = await pool.query(
    `UPDATE bookings SET status = 'cancelled'
     WHERE id = $1 AND user_id = $2 AND status <> 'cancelled'
     RETURNING *`,
    [id, userId]
  );
  if (rows.length === 0) {
    reply.code(404);
    return { error: 'Booking not found or already cancelled' };
  }
  return rows[0];
});
await app.listen({ port: 3000 });
