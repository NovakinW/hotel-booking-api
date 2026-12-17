CREATE TABLE users(
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'guest' CHECK (role IN('staff', 'owner', 'guest')),
    status VARCHAR(20) NOT NULL DEFAULT 'regular' CHECK (status IN('regular', 'vip', 'honored')),
    created_at timestamptz DEFAULT now() NOT NULL
)

CREATE TABLE bookings(
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL,
    hotel_id BIGINT NOT NULL,
    created_at timestamptz DEFAULT now(),
FOREIGN KEY (user_id) REFERENCES users(id),
FOREIGN KEY (hotel_id) REFERENCES hotels(id)
);

SELECT bookings.id,
hotels.name,
users.email
FROM bookings
INNER JOIN users ON bookings.id = users.id
INNER JOIN hotels ON bookings.hotel_id = hotels.id;

INSERT INTO users (email, password_hash)
VALUES ('pro228@lol.com', '2288'),
('nob555', '1234'),
('hacker', '%#$%');

SELECT users.email, COUNT(bookings.id)
FROM users
LEFT JOIN bookings
  ON users.id = bookings.user_id
GROUP BY users.id, users.email;

SELECT users.id,
users.email,
bookings.id
FROM users
LEFT JOIN bookings
ON users.id = bookings.user_id


SELECT * FROM users
WHERE role = 'guest'
ORDER BY id DESC
LIMIT 2;

UPDATE users
SET status = 'vip'
WHERE id = 4

SELECT * FROM users
WHERE role = 'guest' AND (status = 'vip' OR status = 'honored')


SELECT role ,

GROUP BY role;


SELECT role,
COUNT(*) FROM users 
GROUP BY role
HAVING COUNT(*) > 1;