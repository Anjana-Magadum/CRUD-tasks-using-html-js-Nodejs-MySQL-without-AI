const path = require("node:path");
const crypto = require("node:crypto");
const { promisify } = require("node:util");
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");

const app = express();
const scrypt = promisify(crypto.scrypt);
const port = Number(process.env.PORT) || 3000;
const databaseName = "crud tasks";
const corsOrigins = [
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
    ...(process.env.CORS_ORIGINS || "").split(",").map((origin) => origin.trim()).filter(Boolean)
];
let db;

app.use(cors({ origin: corsOrigins }));
app.use(express.json({ limit: "10kb" }));

function validateUser(input, { requirePassword = true } = {}) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        return { error: "Request body must be a JSON object." };
    }

    const firstname = typeof input.firstname === "string" ? input.firstname.trim() : "";
    const lastname = typeof input.lastname === "string" ? input.lastname.trim() : "";
    const emailId = typeof input.emailId === "string" ? input.emailId.trim().toLowerCase() : "";
    const password = typeof input.password === "string" ? input.password : "";

    if (!firstname || firstname.length > 100) {
        return { error: "First name is required and must be 100 characters or fewer." };
    }
    if (!lastname || lastname.length > 100) {
        return { error: "Last name is required and must be 100 characters or fewer." };
    }
    if (!emailId || emailId.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailId)) {
        return { error: "Enter a valid email address (255 characters or fewer)." };
    }
    if (requirePassword && (password.length < 8 || password.length > 128)) {
        return { error: "Password must be between 8 and 128 characters long." };
    }
    if (!requirePassword && password && (password.length < 8 || password.length > 128)) {
        return { error: "A new password must be between 8 and 128 characters long." };
    }

    return { value: { firstname, lastname, emailId, password } };
}

async function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = await scrypt(password, salt, 64);
    return `${salt}:${hash.toString("hex")}`;
}

function parseUserId(value) {
    if (!/^[1-9]\d*$/.test(value)) {
        return null;
    }

    const id = Number(value);
    return Number.isSafeInteger(id) ? id : null;
}

app.get("/api/users", async (req, res, next) => {
    try {
        const [users] = await db.execute(
            "SELECT id, firstname, lastname, emailId FROM users ORDER BY id DESC"
        );
        res.json({ data: users });
    } catch (error) {
        next(error);
    }
});

app.post("/api/users", async (req, res, next) => {
    const { error, value } = validateUser(req.body);
    if (error) {
        return res.status(400).json({ message: error });
    }

    try {
        const passwordHash = await hashPassword(value.password);
        const [result] = await db.execute(
            "INSERT INTO users (firstname, lastname, password, emailId) VALUES (?, ?, ?, ?)",
            [value.firstname, value.lastname, passwordHash, value.emailId]
        );
        res.status(201).json({
            message: "Account created successfully.",
            data: { id: result.insertId }
        });
    } catch (requestError) {
        next(requestError);
    }
});

app.put("/api/users/:id", async (req, res, next) => {
    const id = parseUserId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: "User ID must be a positive integer." });
    }

    const { error, value } = validateUser(req.body, { requirePassword: false });
    if (error) {
        return res.status(400).json({ message: error });
    }

    try {
        const fields = [value.firstname, value.lastname, value.emailId];
        let sql = "UPDATE users SET firstname = ?, lastname = ?, emailId = ?";

        if (value.password) {
            sql += ", password = ?";
            fields.push(await hashPassword(value.password));
        }

        sql += " WHERE id = ?";
        fields.push(id);
        const [result] = await db.execute(sql, fields);
        if (result.affectedRows === 0) {
            const [matchingUsers] = await db.execute("SELECT id FROM users WHERE id = ?", [id]);
            if (matchingUsers.length === 0) {
                return res.status(404).json({ message: "User not found." });
            }
        }

        res.json({ message: "User updated successfully." });
    } catch (requestError) {
        next(requestError);
    }
});

app.delete("/api/users/:id", async (req, res, next) => {
    const id = parseUserId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: "User ID must be a positive integer." });
    }

    try {
        const [result] = await db.execute("DELETE FROM users WHERE id = ?", [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "User not found." });
        }

        res.json({ message: "User deleted successfully." });
    } catch (error) {
        next(error);
    }
});

app.use("/api", (req, res) => {
    res.status(404).json({ message: "API endpoint not found." });
});

app.get(["/", "/index.html"], (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});
app.get("/styles.css", (req, res) => {
    res.sendFile(path.join(__dirname, "styles.css"));
});
app.get("/script.js", (req, res) => {
    res.sendFile(path.join(__dirname, "script.js"));
});

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }
    if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
        return res.status(400).json({ message: "Request body must contain valid JSON." });
    }
    if (error.type === "entity.too.large") {
        return res.status(413).json({ message: "Request body must be 10 KB or smaller." });
    }
    if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ message: "An account with this email already exists." });
    }

    console.error("Request failed:", error);
    res.status(500).json({ message: "The request could not be completed. Please try again." });
});

async function startServer() {
    const connection = await mysql.createConnection({
        host: process.env.MYSQL_HOST || "localhost",
        port: Number(process.env.MYSQL_PORT) || 3306,
        user: process.env.MYSQL_USER || "root",
        password: process.env.MYSQL_PASSWORD || ""
    });

    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${databaseName}\``);
    await connection.changeUser({ database: databaseName });
    await connection.query(`
        CREATE TABLE IF NOT EXISTS users (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            firstname VARCHAR(100) NOT NULL,
            lastname VARCHAR(100) NOT NULL,
            password VARCHAR(255) NOT NULL,
            emailId VARCHAR(255) NOT NULL,
            UNIQUE KEY unique_emailId (emailId)
        )
    `);
    db = connection;

    app.listen(port, () => {
        console.log(`MySQL connected. Open http://localhost:${port} to use the app.`);
    });
}

startServer().catch((error) => {
    console.error("Could not start the server. Check that MySQL is running and the MYSQL_* settings are correct.", error);
    process.exitCode = 1;
});
