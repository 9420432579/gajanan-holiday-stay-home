"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const menuToggle = document.getElementById("cnMenuToggle");
  const nav = document.getElementById("cnNav");
  const searchInput = document.getElementById("cnMenuSearch");
  const filterButtons = document.querySelectorAll(".cn-filter-btn");
  const foodCards = document.querySelectorAll(".cn-food-card");
  const noResults = document.getElementById("cnNoResults");
  const year = document.getElementById("cnYear");

  let selectedCategory = "all";

  // FOOTER YEAR
  if (year) {
    year.textContent = new Date().getFullYear();
  }

  // MOBILE NAVIGATION
  if (menuToggle && nav) {
    menuToggle.addEventListener("click", () => {
      nav.classList.toggle("cn-nav-open");
    });

    nav.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        nav.classList.remove("cn-nav-open");
      });
    });
  }

  // FILTER AND SEARCH
  function filterFood() {
    const searchText = searchInput
      ? searchInput.value.trim().toLowerCase()
      : "";

    let visibleCount = 0;

    foodCards.forEach(card => {
      const category = card.dataset.category || "";
      const name = card.dataset.name || "";

      const matchesCategory =
        selectedCategory === "all" ||
        category === selectedCategory;

      const matchesSearch =
        name.toLowerCase().includes(searchText);

      const shouldShow = matchesCategory && matchesSearch;

      card.hidden = !shouldShow;

      if (shouldShow) {
        visibleCount++;
      }
    });

    if (noResults) {
      noResults.hidden = visibleCount !== 0;
    }
  }

  // CATEGORY BUTTONS
  filterButtons.forEach(button => {
    button.addEventListener("click", () => {
      filterButtons.forEach(btn => {
        btn.classList.remove("active");
      });

      button.classList.add("active");
      selectedCategory = button.dataset.category || "all";

      filterFood();
    });
  });

  // SEARCH
  if (searchInput) {
    searchInput.addEventListener("input", filterFood);
  }

  filterFood();
});