async function validateForm(event) {
    event.preventDefault();

    const userData = {
        firstname: document.getElementById("firstname").value,
        lastname: document.getElementById("lastname").value,
        password: document.getElementById("password").value,
        emailId: document.getElementById("emailId").value
    };

    try {
        const response = await fetch("http://localhost:3000/register", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(userData)
        });
        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Registration failed");
        }

        console.log(result);
    } catch (error) {
        console.error("Registration failed:", error);
        alert(error.message);
    }
}

async function loadUsers() {
    const status = document.getElementById("usersStatus");
    const tableBody = document.getElementById("usersTableBody");
    status.textContent = "Loading users...";
    tableBody.replaceChildren();

    try {
        const response = await fetch("http://localhost:3000/users");
        const users = await response.json();

        if (!response.ok) {
            throw new Error(users.message || "Could not retrieve users");
        }

        if (!Array.isArray(users)) {
            throw new Error("The server returned an invalid user list");
        }

        if (users.length === 0) {
            status.textContent = "No users found.";
            return;
        }

        for (const user of users) {
            const row = document.createElement("tr");

            for (const value of [user.id, user.firstname, user.lastname, user.emailId]) {
                const cell = document.createElement("td");
                cell.textContent = value == null ? "" : String(value);
                row.appendChild(cell);
            }

            tableBody.appendChild(row);
        }

        status.textContent = `${users.length} user(s) loaded.`;
    } catch (error) {
        console.error("Could not retrieve users:", error);
        status.textContent = error instanceof Error ? error.message : "Could not retrieve users.";
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const refreshButton = document.getElementById("refreshUsers");

    if (refreshButton) {
        refreshButton.addEventListener("click", loadUsers);
        loadUsers();
    }
});