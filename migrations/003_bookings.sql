CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE bookings (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id),
    room_id BIGINT NOT NULL REFERENCES rooms(id),
    check_in DATE NOT NULL,
    check_out DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'confirmed', 'cancelled')),
    total_price_cent BIGINT NOT NULL CHECK(total_price_cent > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
CHECK(check_out > check_in),
EXCLUDE USING gist (
    room_id WITH =,
     daterange(check_in, check_out) WITH &&) WHERE (status <> 'cancelled')
);

