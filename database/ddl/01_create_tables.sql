-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
CREATE TABLE client (
    client_id   NUMBER GENERATED ALWAYS AS IDENTITY,
    first_name  VARCHAR2(80) NOT NULL,
    last_name   VARCHAR2(80) NOT NULL,
    email       VARCHAR2(254) NOT NULL,
    phone       VARCHAR2(32),
    created_at  TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT pk_client PRIMARY KEY (client_id),
    CONSTRAINT uq_client_email UNIQUE (email)
);

CREATE TABLE photographer (
    photographer_id NUMBER GENERATED ALWAYS AS IDENTITY,
    first_name      VARCHAR2(80) NOT NULL,
    last_name       VARCHAR2(80) NOT NULL,
    email           VARCHAR2(254) NOT NULL,
    phone           VARCHAR2(32),
    is_active       CHAR(1) DEFAULT 'Y' NOT NULL,
    created_at      TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT pk_photographer PRIMARY KEY (photographer_id),
    CONSTRAINT uq_photographer_email UNIQUE (email),
    CONSTRAINT ck_photographer_active CHECK (is_active IN ('Y', 'N'))
);

CREATE TABLE service_package (
    package_id       NUMBER GENERATED ALWAYS AS IDENTITY,
    package_name     VARCHAR2(100) NOT NULL,
    description      VARCHAR2(500),
    duration_minutes NUMBER(5) NOT NULL,
    price            NUMBER(10, 2) NOT NULL,
    is_active        CHAR(1) DEFAULT 'Y' NOT NULL,
    created_at       TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT pk_service_package PRIMARY KEY (package_id),
    CONSTRAINT uq_service_package_name UNIQUE (package_name),
    CONSTRAINT ck_service_package_duration CHECK (duration_minutes > 0),
    CONSTRAINT ck_service_package_price CHECK (price >= 0),
    CONSTRAINT ck_service_package_active CHECK (is_active IN ('Y', 'N'))
);

CREATE TABLE booking (
    booking_id      NUMBER GENERATED ALWAYS AS IDENTITY,
    booking_type    VARCHAR2(20) NOT NULL,
    client_id       NUMBER,
    photographer_id NUMBER,
    package_id      NUMBER,
    package_price   NUMBER(10, 2) NOT NULL,
    start_at        TIMESTAMP NOT NULL,
    end_at          TIMESTAMP NOT NULL,
    customer_notes  VARCHAR2(500),
    payment_proof   BLOB,
    payment_proof_mime_type VARCHAR2(32),
    status          VARCHAR2(20) DEFAULT 'PENDING_APPROVAL' NOT NULL,
    created_at      TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT pk_booking PRIMARY KEY (booking_id),
    CONSTRAINT ck_booking_type CHECK (booking_type IN ('PHOTO_SESSION', 'STUDIO_RENTAL')),
    CONSTRAINT ck_booking_time CHECK (end_at > start_at),
    CONSTRAINT ck_booking_package_price CHECK (package_price >= 0),
    CONSTRAINT ck_booking_customer CHECK (
        (booking_type = 'PHOTO_SESSION' AND client_id IS NOT NULL
            AND photographer_id IS NULL AND package_id IS NOT NULL)
        OR
        (booking_type = 'STUDIO_RENTAL' AND client_id IS NULL
            AND photographer_id IS NOT NULL)
    ),
    CONSTRAINT ck_booking_status
        CHECK (status IN ('PENDING_APPROVAL', 'CONFIRMED', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT ck_booking_proof_mime
        CHECK (payment_proof_mime_type IS NULL OR payment_proof_mime_type IN
            ('image/jpeg', 'image/png', 'image/webp')),
    CONSTRAINT fk_booking_client
        FOREIGN KEY (client_id) REFERENCES client (client_id),
    CONSTRAINT fk_booking_photographer
        FOREIGN KEY (photographer_id) REFERENCES photographer (photographer_id),
    CONSTRAINT fk_booking_package
        FOREIGN KEY (package_id) REFERENCES service_package (package_id)
);

CREATE TABLE booking_payment (
    payment_id     NUMBER GENERATED ALWAYS AS IDENTITY,
    booking_id     NUMBER NOT NULL,
    amount         NUMBER(10, 2) NOT NULL,
    payment_method VARCHAR2(20) NOT NULL,
    paid_at        TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    notes          VARCHAR2(500),
    CONSTRAINT pk_booking_payment PRIMARY KEY (payment_id),
    CONSTRAINT ck_booking_payment_amount CHECK (amount > 0),
    CONSTRAINT ck_booking_payment_method
        CHECK (payment_method IN ('CASH', 'CARD', 'MOBILE_MONEY', 'BANK_TRANSFER', 'OTHER')),
    CONSTRAINT fk_booking_payment_booking
        FOREIGN KEY (booking_id) REFERENCES booking (booking_id)
);
