const usersEndpoint = "/api/users";
const form = document.getElementById("userForm");
const tableBody = document.getElementById("usersTableBody");
const statusMessage = document.getElementById("status");
const emptyState = document.getElementById("emptyState");
const countBadge = document.getElementById("userCount");
const submitButton = document.getElementById("submitButton");
const cancelEditButton = document.getElementById("cancelEdit");
const passwordInput = document.getElementById("password");
const passwordHint = document.getElementById("passwordHint");
const formTitle = document.getElementById("form-title");
let users = [];
let editingUserId = null;

function setStatus(message, kind = "") {
    statusMessage.textContent = message;
    statusMessage.dataset.kind = kind;
}

async function requestJson(url, options) {
    let response;
    try {
        response = await fetch(url, options);
    } catch {
        throw new Error("Could not reach the server. Check that it is running and try again.");
    }

    let result;
    try {
        result = await response.json();
    } catch {
        throw new Error("The server returned an invalid response. Please try again.");
    }

    if (!response.ok) {
        throw new Error(result.message || `Request failed (${response.status}).`);
    }

    return result;
}

function makeCell(text, className) {
    const cell = document.createElement("td");
    cell.textContent = text;
    if (className) {
        cell.className = className;
    }
    return cell;
}

function renderUsers() {
    tableBody.replaceChildren();
    countBadge.textContent = String(users.length);
    emptyState.hidden = users.length !== 0;

    for (const user of users) {
        const row = document.createElement("tr");
        const nameCell = makeCell(`${user.firstname} ${user.lastname}`);
        const emailCell = makeCell(user.emailId);
        const actionsCell = document.createElement("td");
        const actions = document.createElement("div");
        actions.className = "row-actions";

        for (const [action, label] of [["edit", "Edit"], ["delete", "Delete"]]) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = `action-button${action === "delete" ? " delete" : ""}`;
            button.dataset.action = action;
            button.dataset.userId = String(user.id);
            button.textContent = label;
            button.setAttribute("aria-label", `${label} ${user.firstname} ${user.lastname}`);
            actions.appendChild(button);
        }

        actionsCell.appendChild(actions);
        row.append(nameCell, emailCell, actionsCell);
        tableBody.appendChild(row);
    }
}

async function loadUsers({ announce = false } = {}) {
    if (announce) {
        setStatus("Refreshing your directory…");
    }

    try {
        const result = await requestJson(usersEndpoint);
        if (!Array.isArray(result.data)) {
            throw new Error("The server returned an invalid people list.");
        }

        users = result.data;
        renderUsers();
        setStatus(users.length ? `${users.length} ${users.length === 1 ? "person" : "people"} in your directory.` : "");
        return true;
    } catch (error) {
        setStatus(error.message, "error");
        return false;
    }
}

function resetForm() {
    form.reset();
    editingUserId = null;
    document.getElementById("form-title").textContent = "Add a person";
    document.getElementById("passwordLabel").textContent = "Password";
    passwordInput.required = true;
    passwordInput.autocomplete = "new-password";
    passwordInput.placeholder = "At least 8 characters";
    passwordHint.textContent = "Use at least 8 characters. Passwords are securely hashed.";
    submitButton.innerHTML = 'Create person <span aria-hidden="true">→</span>';
    cancelEditButton.hidden = true;
}

function beginEdit(user) {
    editingUserId = user.id;
    document.getElementById("firstname").value = user.firstname;
    document.getElementById("lastname").value = user.lastname;
    document.getElementById("emailId").value = user.emailId;
    passwordInput.value = "";
    passwordInput.required = false;
    passwordInput.autocomplete = "new-password";
    passwordInput.placeholder = "Leave blank to keep current password";
    document.getElementById("passwordLabel").textContent = "New password (optional)";
    passwordHint.textContent = "Only enter a password if you want to change it. Minimum 8 characters.";
    formTitle.textContent = "Update person";
    submitButton.innerHTML = 'Save changes <span aria-hidden="true">→</span>';
    cancelEditButton.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
    document.getElementById("firstname").focus({ preventScroll: true });
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) {
        return;
    }

    const userData = {
        firstname: document.getElementById("firstname").value.trim(),
        lastname: document.getElementById("lastname").value.trim(),
        emailId: document.getElementById("emailId").value.trim(),
        password: passwordInput.value
    };
    const isEditing = editingUserId !== null;
    const url = isEditing ? `${usersEndpoint}/${editingUserId}` : usersEndpoint;

    submitButton.disabled = true;
    cancelEditButton.disabled = true;
    setStatus(isEditing ? "Saving your changes…" : "Creating person…");

    try {
        const result = await requestJson(url, {
            method: isEditing ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(userData)
        });
        resetForm();
        const refreshed = await loadUsers();
        if (refreshed) {
            setStatus(result.message || (isEditing ? "Person updated." : "Person created."), "success");
        } else {
            setStatus(`${result.message} Your directory could not be refreshed; select Refresh to retry.`, "error");
        }
    } catch (error) {
        setStatus(error.message, "error");
    } finally {
        submitButton.disabled = false;
        cancelEditButton.disabled = false;
    }
});

tableBody.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) {
        return;
    }

    const user = users.find((item) => String(item.id) === button.dataset.userId);
    if (!user) {
        setStatus("That person is no longer in the directory. Refresh and try again.", "error");
        return;
    }

    if (button.dataset.action === "edit") {
        beginEdit(user);
        return;
    }

    if (!window.confirm(`Delete ${user.firstname} ${user.lastname} from your directory?`)) {
        return;
    }

    button.disabled = true;
    setStatus("Deleting person…");
    try {
        const result = await requestJson(`${usersEndpoint}/${user.id}`, { method: "DELETE" });
        if (editingUserId === user.id) {
            resetForm();
        }
        const refreshed = await loadUsers();
        if (refreshed) {
            setStatus(result.message || "Person deleted.", "success");
        } else {
            setStatus(`${result.message} Your directory could not be refreshed; select Refresh to retry.`, "error");
        }
    } catch (error) {
        button.disabled = false;
        setStatus(error.message, "error");
    }
});

cancelEditButton.addEventListener("click", resetForm);
document.getElementById("refreshButton").addEventListener("click", () => loadUsers({ announce: true }));

if (window.location.protocol === "file:") {
    document.body.replaceChildren(document.createTextNode("Opening People Desk…"));
    window.location.replace("http://localhost:3000/");
} else {
    loadUsers();
}
