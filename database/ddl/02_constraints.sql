-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
ALTER TABLE client
    ADD CONSTRAINT ck_client_email
    CHECK (INSTR(email, '@') > 1);

ALTER TABLE photographer
    ADD CONSTRAINT ck_photographer_email
    CHECK (INSTR(email, '@') > 1);

ALTER TABLE client
    ADD CONSTRAINT ck_client_name
    CHECK (LENGTH(TRIM(first_name)) > 0 AND LENGTH(TRIM(last_name)) > 0);

ALTER TABLE service_package
    ADD CONSTRAINT ck_service_package_name
    CHECK (LENGTH(TRIM(package_name)) > 0);
