
"use strict";

document.addEventListener("DOMContentLoaded", () => {

  // ==========================================
  // ELEMENTS
  // ==========================================

  const menuToggle = document.getElementById("menuToggle");
  const mainNav = document.getElementById("mainNav");
  const currentYear = document.getElementById("currentYear");

  const reviewForm = document.getElementById("reviewForm");
  const reviewsList = document.getElementById("reviewsList");
  const reviewCount = document.getElementById("reviewCount");
  const averageRating = document.getElementById("averageRating");
  const formMessage = document.getElementById("formMessage");

  const guestName = document.getElementById("guestName");
  const reviewText = document.getElementById("reviewText");

  const API_URL = "/api/reviews";

  let isSubmitting = false;

  // ==========================================
  // CURRENT YEAR
  // ==========================================

  if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
  }

  // ==========================================
  // MOBILE NAVIGATION
  // ==========================================

  function closeMobileMenu() {
    if (!mainNav || !menuToggle) return;

    mainNav.classList.remove("active");

    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
  }

  if (menuToggle && mainNav) {

    menuToggle.addEventListener("click", () => {

      const isOpen = mainNav.classList.toggle("active");

      menuToggle.setAttribute("aria-expanded", String(isOpen));

      menuToggle.setAttribute(
        "aria-label",
        isOpen ? "Close navigation" : "Open navigation"
      );

    });

    mainNav.querySelectorAll("a").forEach((link) => {

      link.addEventListener("click", closeMobileMenu);

    });

    document.addEventListener("keydown", (event) => {

      if (event.key === "Escape") {
        closeMobileMenu();
      }

    });

    document.addEventListener("click", (event) => {

      const clickedInsideMenu = mainNav.contains(event.target);
      const clickedToggle = menuToggle.contains(event.target);

      if (
        mainNav.classList.contains("active") &&
        !clickedInsideMenu &&
        !clickedToggle
      ) {
        closeMobileMenu();
      }

    });
  }

  // ==========================================
  // CHECK REVIEW ELEMENTS
  // ==========================================

  if (!reviewForm || !reviewsList) {
    return;
  }

  // ==========================================
  // FORM MESSAGE
  // ==========================================

  function showMessage(message, type = "error") {

    if (!formMessage) return;

    formMessage.textContent = message;
    formMessage.className = `form-message ${type}`;

  }

  // ==========================================
  // SAFE API RESPONSE
  // ==========================================

  async function getApiResponse(response) {

    const responseText = await response.text();

    let result;

    try {

      result = JSON.parse(responseText);

    } catch (error) {

      throw new Error(
        "Invalid server response. Please try again later."
      );

    }

    if (!response.ok || !result.success) {

      throw new Error(
        result.message || "Something went wrong. Please try again."
      );

    }

    return result;

  }

  // ==========================================
  // LOAD REVIEWS FROM MYSQL
  // ==========================================

  async function loadReviews() {

    reviewsList.setAttribute("aria-busy", "true");

    try {

      const response = await fetch(API_URL, {
        method: "GET",
        headers: {
          "Accept": "application/json"
        },
        cache: "no-store"
      });

      const result = await getApiResponse(response);

      const reviews = Array.isArray(result.reviews)
        ? result.reviews
        : [];

      renderReviews(reviews);

    } catch (error) {

      console.error("Load reviews error:", error);

      reviewsList.replaceChildren();

      const errorMessage = document.createElement("p");

      errorMessage.className = "reviews-error";

      errorMessage.textContent =
        "Unable to load reviews. Please try again later.";

      reviewsList.appendChild(errorMessage);

    } finally {

      reviewsList.setAttribute("aria-busy", "false");

    }

  }

  // ==========================================
  // RENDER REVIEWS
  // ==========================================

  function renderReviews(reviews) {

    const validReviews = reviews.filter((review) => {

      const rating = Number(review.rating);

      return (
        Number.isInteger(rating) &&
        rating >= 1 &&
        rating <= 5
      );

    });

    // Review count
    if (reviewCount) {

      reviewCount.textContent = validReviews.length;

    }

    // Average rating
    if (averageRating) {

      const totalRating = validReviews.reduce(
        (sum, review) => sum + Number(review.rating),
        0
      );

      averageRating.textContent = validReviews.length
        ? `${(totalRating / validReviews.length).toFixed(1)} / 5`
        : "—";

    }

    reviewsList.replaceChildren();

    // No reviews available
    if (validReviews.length === 0) {

      const empty = document.createElement("div");
      empty.className = "reviews-empty";

      const star = document.createElement("span");
      star.className = "empty-star";
      star.textContent = "☆";

      const heading = document.createElement("h3");
      heading.textContent = "Be the first to share feedback";

      const paragraph = document.createElement("p");

      paragraph.textContent =
        "If you have stayed with us, tell us about your experience.";

      empty.append(star, heading, paragraph);

      reviewsList.appendChild(empty);

      return;

    }

    // Create review cards
    validReviews.forEach((review) => {

      const rating = Number(review.rating);

      const card = document.createElement("article");
      card.className = "review-card";

      // Review header
      const header = document.createElement("div");
      header.className = "review-card-header";

      // Guest name
      const name = document.createElement("h3");

      name.textContent =
        String(review.guest_name || "Guest").trim() || "Guest";

      // Review date
      const date = document.createElement("span");
      date.className = "review-date";

      if (review.created_at) {

        const reviewDate = new Date(review.created_at);

        if (!Number.isNaN(reviewDate.getTime())) {

          date.textContent = reviewDate.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
          });

        }

      }

      header.append(name, date);

      // Star rating
      const stars = document.createElement("div");

      stars.className = "review-stars";

      stars.setAttribute(
        "aria-label",
        `${rating} out of 5 stars`
      );

      stars.textContent =
        "★".repeat(rating) + "☆".repeat(5 - rating);

      // Review text
      const feedback = document.createElement("p");

      feedback.textContent = review.review_text || "";

      // Append elements
      card.append(header, stars, feedback);

      reviewsList.appendChild(card);

    });

  }

  // ==========================================
  // SUBMIT REVIEW TO MYSQL
  // ==========================================

  reviewForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (isSubmitting) return;

    const name = guestName ? guestName.value.trim() : "";

    const text = reviewText ? reviewText.value.trim() : "";

    const selectedRating = reviewForm.querySelector(
      'input[name="rating"]:checked'
    );

    const rating = selectedRating
      ? Number(selectedRating.value)
      : 0;

    // Validate form
    if (!name || name.length > 60) {

      showMessage(
        "Please enter your name (maximum 60 characters)."
      );

      if (guestName) guestName.focus();

      return;

    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {

      showMessage("Please select a rating from 1 to 5 stars.");

      return;

    }

    if (text.length < 10 || text.length > 1000) {

      showMessage(
        "Your review must contain 10–1000 characters."
      );

      if (reviewText) reviewText.focus();

      return;

    }

    const submitButton = reviewForm.querySelector(
      'button[type="submit"], input[type="submit"]'
    );

    // Prevent duplicate submission
    isSubmitting = true;

    if (submitButton) {

      submitButton.disabled = true;

      if (submitButton.tagName === "BUTTON") {
        submitButton.textContent = "Submitting...";
      }

    }

    reviewForm.setAttribute("aria-busy", "true");

    try {

      const response = await fetch(API_URL, {

        method: "POST",

        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },

        body: JSON.stringify({

          guest_name: name,
          rating: rating,
          review_text: text

        })

      });

      const result = await getApiResponse(response);

      showMessage(
        result.message || "Your review was submitted successfully!",
        "success"
      );

      // Reset form
      reviewForm.reset();

      // Reload reviews from MySQL
      await loadReviews();

      // Scroll to updated reviews
      reviewsList.scrollIntoView({

        behavior: "smooth",
        block: "start"

      });

    } catch (error) {

      console.error("Save review error:", error);

      showMessage(
        error.message || "Could not save your review. Please try again.",
        "error"
      );

    } finally {

      isSubmitting = false;

      reviewForm.setAttribute("aria-busy", "false");

      if (submitButton) {

        submitButton.disabled = false;

        if (submitButton.tagName === "BUTTON") {
          submitButton.textContent = "Submit Review";
        }

      }

    }

  });

  // ==========================================
  // LOAD REVIEWS WHEN PAGE OPENS
  // ==========================================

  loadReviews();

});
