CREATE TABLE rooms (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    number VARCHAR(20) NOT NULL CHECK(length(trim(number)) > 0),
    beds BIGINT NOT NULL CHECK(beds > 0),
    price_cents BIGINT NOT NULL CHECK(price_cents > 0),
        FOREIGN KEY (hotel_id) REFERENCES hotels(id),
        UNIQUE (hotel_id, number)
);
