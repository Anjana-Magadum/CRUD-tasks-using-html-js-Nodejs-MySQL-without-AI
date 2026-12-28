# People Desk database guide

This guide describes the MySQL schema and the SQL/data operations used by `server.js`. The application connects with the Promise API from `mysql2/promise`.

For install/run steps and the overall request flow, see [README.md](./README.md). For practice questions, see [INTERVIEW_QA.md](./INTERVIEW_QA.md).

## Connection and initialization

At startup the server reads these environment variables:

| Variable | Default | Meaning |
| --- | --- | --- |
| `MYSQL_HOST` | `localhost` | MySQL host name. |
| `MYSQL_PORT` | `3306` | MySQL TCP port. |
| `MYSQL_USER` | `root` | MySQL account. |
| `MYSQL_PASSWORD` | empty string | Account password. |

It connects without selecting a database first, creates and selects the application database, then creates the table if it does not exist:

```sql
CREATE DATABASE IF NOT EXISTS `crud tasks`;
```

The database name contains a space, so SQL statements quote it with backticks. The code then selects it for the connection and executes:

```sql
CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    firstname VARCHAR(100) NOT NULL,
    lastname VARCHAR(100) NOT NULL,
    password VARCHAR(255) NOT NULL,
    emailId VARCHAR(255) NOT NULL,
    UNIQUE KEY unique_emailId (emailId)
);
```

`CREATE TABLE IF NOT EXISTS` makes startup repeatable, but it does not migrate or repair an existing table with a different schema. Use a migration when changing an established schema.

## Schema and data

| Column | Type | Constraints | Stored value |
| --- | --- | --- | --- |
| `id` | `INT UNSIGNED` | Primary key, auto-increment | Stable numeric identifier for API URLs. |
| `firstname` | `VARCHAR(100)` | Not null | Trimmed first name. |
| `lastname` | `VARCHAR(100)` | Not null | Trimmed last name. |
| `password` | `VARCHAR(255)` | Not null | Salt and `scrypt` password hash for accounts created/updated by the current API. |
| `emailId` | `VARCHAR(255)` | Not null, unique index | Normalized lowercase email address. |

The API uses the existing field name `emailId` for the email. It does not expose the password column in list results or return a hash to the browser. The form only keeps fetched user objects in the JavaScript `users` array while the page is open; durable records live in MySQL.

### Password hash storage

For a new or changed password, the backend creates a cryptographically random salt, derives a hash with Node.js `crypto.scrypt`, and stores a string in the form:

```text
salt-hex:derived-hash-hex
```

This is a one-way password hash, not encryption. A future authentication feature would parse the stored salt, hash a submitted password with the same parameters, and compare hashes safely; this project currently has no login/authentication endpoint.

Earlier versions of the project may have inserted plain-text passwords. The current `CREATE TABLE IF NOT EXISTS` does not alter existing values. Do not treat legacy rows as hashed; migrate them safely or remove them before relying on the database for real user credentials.

## SQL used by CRUD

### Read: list people

```sql
SELECT id, firstname, lastname, emailId
FROM users
ORDER BY id DESC;
```

The explicit column list omits the password. `ORDER BY id DESC` puts recently created IDs first. The backend returns these rows as `{ "data": [...] }`.

### Create: insert one person

```sql
INSERT INTO users (firstname, lastname, password, emailId)
VALUES (?, ?, ?, ?);
```

The `?` markers are bound parameters passed separately to `db.execute()`. Values are not concatenated into SQL. Before insertion, the server trims names/email, lowercases email, and hashes the password. MySQL returns `insertId`, which the API includes in its success response. The unique email constraint rejects duplicates; MySQL error `ER_DUP_ENTRY` becomes HTTP `409`.

### Update: change a person's fields

When the user leaves the optional new password blank:

```sql
UPDATE users
SET firstname = ?, lastname = ?, emailId = ?
WHERE id = ?;
```

When the user provides a new password, the server hashes it and adds it to the update:

```sql
UPDATE users
SET firstname = ?, lastname = ?, emailId = ?, password = ?
WHERE id = ?;
```

The target ID is parsed as a positive safe integer before the statement. If `affectedRows` is zero, the code checks whether the ID exists: a missing ID returns HTTP `404`; an existing row whose values were already identical still counts as a successful update.

### Delete: remove a person

```sql
DELETE FROM users
WHERE id = ?;
```

The ID is a parameter. If MySQL reports no affected row, the API responds `404`; otherwise it responds with a success message. Delete is permanent in this schema; there is no soft-delete or recovery table.

## See the records using MySQL

Connect using MySQL Workbench or a MySQL command-line client with the same host and credentials as the application, then run:

```sql
USE `crud tasks`;

SHOW TABLES;
DESCRIBE users;

SELECT id, firstname, lastname, emailId
FROM users
ORDER BY id DESC;
```

Avoid selecting or sharing the `password` column. For a test record, use a unique email address, and delete it by its ID after testing:

```sql
DELETE FROM users WHERE id = 123;
```

Replace `123` with the test record's actual ID.

## Data integrity and application boundaries

- The primary key guarantees a unique row identifier.
- `NOT NULL` columns prevent incomplete records at the database layer.
- The unique index on `emailId` protects uniqueness even if requests race; frontend checks are not a substitute for this constraint.
- Backend validation checks string types, trimmed name lengths, email format/length, password length, request JSON shape, and IDs. MySQL constraints provide an additional integrity layer.
- Prepared statements protect values from being interpreted as SQL syntax.
- The application creates the database and table at startup, so the MySQL account needs permission to create them. A production setup should use migrations and a dedicated account with the least privileges it needs.
