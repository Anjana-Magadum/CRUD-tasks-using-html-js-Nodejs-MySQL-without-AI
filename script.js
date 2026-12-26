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