
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("loginForm");
  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");
  const loginBtn = document.getElementById("loginBtn");
  const loginMessage = document.getElementById("loginMessage");
  const togglePassword = document.getElementById("togglePassword");
  const currentYear = document.getElementById("currentYear");

  if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
  }

  if (!form || !usernameInput || !passwordInput || !loginBtn || !loginMessage) {
    console.error("Login page elements are missing.");
    return;
  }

  function showMessage(message, type = "error") {
    loginMessage.textContent = message;
    loginMessage.className = `login-message ${type}`;
    loginMessage.hidden = false;
  }

  function clearMessage() {
    loginMessage.textContent = "";
    loginMessage.hidden = true;
    loginMessage.className = "login-message";
  }

  togglePassword?.addEventListener("click", () => {
    const isPassword = passwordInput.type === "password";

    passwordInput.type = isPassword ? "text" : "password";
    togglePassword.setAttribute("aria-label", isPassword ? "Hide password" : "Show password");
    togglePassword.setAttribute("aria-pressed", String(isPassword));
  });

  usernameInput.addEventListener("input", clearMessage);
  passwordInput.addEventListener("input", clearMessage);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearMessage();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    if (!username || !password) {
      showMessage("Please enter your username and password.");
      return;
    }

    loginBtn.disabled = true;
    loginBtn.querySelector(".button-text").textContent = "Signing in...";

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ username, password })
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || result.success !== true) {
        throw new Error(result.message || "Invalid username or password.");
      }

      showMessage("Login successful. Opening dashboard...", "success");

      window.location.assign("/admin/dashboard.html");
    } catch (error) {
      showMessage(
        error.message || "Unable to sign in. Please try again."
      );

      loginBtn.disabled = false;
      loginBtn.querySelector(".button-text").textContent = "Sign In to Dashboard";
    }
  });
});
