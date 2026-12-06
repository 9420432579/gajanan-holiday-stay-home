"use strict";

(() => {

  // ==========================================
  // GAJANAN HOLIDAY HOME - COMMON THEME SYSTEM
  // ==========================================

  const THEME_KEY = "site-theme";

  function getSavedTheme() {
    try {
      return localStorage.getItem(THEME_KEY) || "light";
    } catch (error) {
      return "light";
    }
  }

  function applyTheme(theme) {

    const selectedTheme = theme === "dark" ? "dark" : "light";

    // Apply theme to complete website
    document.documentElement.setAttribute("data-theme", selectedTheme);
    document.body.setAttribute("data-theme", selectedTheme);

    // Update all theme buttons
    const themeButtons = document.querySelectorAll(".theme-toggle");

    themeButtons.forEach((button) => {

      button.textContent =
        selectedTheme === "dark" ? "☀️ Light" : "🌙 Dark";

      button.setAttribute(
        "aria-label",
        selectedTheme === "dark"
          ? "Switch to light mode"
          : "Switch to dark mode"
      );

      button.setAttribute(
        "aria-pressed",
        selectedTheme === "dark" ? "true" : "false"
      );

    });

    // Update browser address bar theme color
    const themeColor = document.querySelector(
      'meta[name="theme-color"]'
    );

    if (themeColor) {
      themeColor.setAttribute(
        "content",
        selectedTheme === "dark" ? "#151d1a" : "#0d4b50"
      );
    }

  }

  // Load saved theme when any page opens
  applyTheme(getSavedTheme());

  // Handle theme button click
  document.addEventListener("click", (event) => {

    const button = event.target.closest(".theme-toggle");

    if (!button) return;

    const currentTheme =
      document.documentElement.getAttribute("data-theme");

    const newTheme =
      currentTheme === "dark" ? "light" : "dark";

    applyTheme(newTheme);

    // Save preference for all website pages
    try {
      localStorage.setItem(THEME_KEY, newTheme);
    } catch (error) {
      console.warn("Theme preference could not be saved.");
    }

  });

})();