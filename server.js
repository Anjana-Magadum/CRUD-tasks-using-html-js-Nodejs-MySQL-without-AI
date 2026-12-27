const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");

const app = express();
app.use(express.json());
app.use(cors());

const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: ""
});

db.connect((error) => {
    if (error) throw error;

    db.query("CREATE DATABASE IF NOT EXISTS `crud tasks`", (error) => {
        if (error) throw error;

        db.changeUser({ database: "crud tasks" }, (error) => {
            if (error) throw error;

            const createUsersTableSql = `
                CREATE TABLE IF NOT EXISTS users (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    firstname VARCHAR(100) NOT NULL,
                    lastname VARCHAR(100) NOT NULL,
                    password VARCHAR(255) NOT NULL,
                    emailId VARCHAR(255) NOT NULL,
                    UNIQUE KEY unique_emailId (emailId)
                )
            `;

            db.query(createUsersTableSql, (error) => {
                if (error) throw error;

                console.log("Connected to MySQL");
                app.listen(3000, () => {
                    console.log("Server is running on http://localhost:3000");
                });
            });
        });
    });
});

app.get("/users", (req, res) => {
    const selectSql = "SELECT id, firstname, lastname, emailId FROM users ORDER BY id";

    db.query(selectSql, (error, users) => {
        if (error) {
            console.error(error);
            return res.status(500).json({ message: "Could not retrieve users" });
        }

        res.status(200).json(users);
    });
});

app.post("/register", (req, res) => {
    const { firstname, lastname, password, emailId } = req.body;
    const insertSql = "INSERT INTO users (firstname, lastname, password, emailId) VALUES (?, ?, ?, ?)";

    db.query(insertSql, [firstname, lastname, password, emailId], (error, result) => {
        if (error) {
            if (error.code === "ER_DUP_ENTRY") {
                return res.status(409).json({
                    message: "An account with this email already exists. Please use a different email."
                });
            }

            console.error(error);
            return res.status(500).json({ message: "Database error" });
        }

        res.status(201).json({
            message: "User registered successfully",
            userId: result.insertId
        });
    });
});
