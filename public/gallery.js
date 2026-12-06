
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const gallery = document.getElementById("galleryGrid");
  const message = document.getElementById("galleryMessage");
  const photoCount = document.getElementById("photoCount");

  const lightbox = document.getElementById("photoLightbox");
  const lightboxImage = document.getElementById("lightboxImage");
  const lightboxCaption = document.getElementById("lightboxCaption");
  const lightboxPosition = document.getElementById("lightboxPosition");

  const closeButton = document.getElementById("closeLightbox");
  const previousButton = document.getElementById("previousPhoto");
  const nextButton = document.getElementById("nextPhoto");

  document.getElementById("currentYear").textContent =
    new Date().getFullYear();

  let photos = [];
  let currentIndex = 0;
  let lastFocusedElement = null;

  // ----------------------------------
  // Photo title and caption
  // ----------------------------------

  function getPhotoTitle(photo, index) {
    return (
      photo.name ||
      photo.title ||
      photo.original_name ||
      `Gallery Photo ${index + 1}`
    );
  }

  function getPhotoCaption(photo) {
    return (
      photo.caption ||
      photo.description ||
      "Memories at Gajanan Holiday Home, Tarkarli."
    );
  }

  // ----------------------------------
  // Display gallery messages
  // ----------------------------------

  function showMessage(text, type = "") {
    message.textContent = text;
    message.className = "gallery-message";

    if (type) {
      message.classList.add(type);
    }
  }

  // ----------------------------------
  // Create a single photo card
  // ----------------------------------

  function createPhotoCard(photo, index) {
    const card = document.createElement("article");
    card.className = "gallery-card";

    const imageButton = document.createElement("button");
    imageButton.type = "button";
    imageButton.className = "gallery-image-button";

    const image = document.createElement("img");
    image.src = photo.url;
    image.alt = getPhotoTitle(photo, index);
    image.loading = "lazy";
    image.decoding = "async";

    const zoomLabel = document.createElement("span");
    zoomLabel.className = "zoom-label";
    zoomLabel.textContent = "View photo";

    imageButton.append(image, zoomLabel);

    const info = document.createElement("div");
    info.className = "gallery-info";

    const heading = document.createElement("h3");
    heading.textContent = getPhotoTitle(photo, index);

    const caption = document.createElement("p");
    caption.textContent = getPhotoCaption(photo);

    info.append(heading, caption);
    card.append(imageButton, info);

    imageButton.addEventListener("click", () => {
      openLightbox(index, imageButton);
    });

    // Hide an individual card if its image cannot load.
    image.addEventListener("error", () => {
      card.remove();
      updatePhotoCount();

      if (gallery.children.length === 0) {
        showMessage("Photos could not be displayed.", "error");
      }
    });

    return card;
  }

  // ----------------------------------
  // Update visible photo count
  // ----------------------------------

  function updatePhotoCount() {
    const count = gallery.children.length;

    photoCount.textContent =
      `${count} photo${count === 1 ? "" : "s"}`;
  }

  // ----------------------------------
  // Open large photo preview
  // ----------------------------------

  function openLightbox(index, trigger) {
    if (!photos.length) return;

    currentIndex = index;
    lastFocusedElement = trigger;

    renderLightboxPhoto();

    lightbox.hidden = false;
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("lightbox-open");

    closeButton.focus();
  }

  // ----------------------------------
  // Show selected photo
  // ----------------------------------

  function renderLightboxPhoto() {
    const photo = photos[currentIndex];

    if (!photo) return;

    lightboxImage.src = photo.url;
    lightboxImage.alt = getPhotoTitle(photo, currentIndex);

    lightboxCaption.textContent =
      `${getPhotoTitle(photo, currentIndex)} — ${getPhotoCaption(photo)}`;

    lightboxPosition.textContent =
      `Photo ${currentIndex + 1} of ${photos.length}`;

    const showNavigation = photos.length > 1;

    previousButton.hidden = !showNavigation;
    nextButton.hidden = !showNavigation;
  }

  // ----------------------------------
  // Previous / Next photo
  // ----------------------------------

  function showPreviousPhoto() {
    if (photos.length < 2) return;

    currentIndex =
      (currentIndex - 1 + photos.length) % photos.length;

    renderLightboxPhoto();
  }

  function showNextPhoto() {
    if (photos.length < 2) return;

    currentIndex = (currentIndex + 1) % photos.length;

    renderLightboxPhoto();
  }

  previousButton.addEventListener("click", showPreviousPhoto);
  nextButton.addEventListener("click", showNextPhoto);

  // ----------------------------------
  // Close photo preview
  // ----------------------------------

  function closeLightbox() {
    lightbox.hidden = true;
    lightbox.setAttribute("aria-hidden", "true");

    document.body.classList.remove("lightbox-open");

    lightboxImage.removeAttribute("src");

    if (lastFocusedElement && lastFocusedElement.isConnected) {
      lastFocusedElement.focus();
    }

    lastFocusedElement = null;
  }

  closeButton.addEventListener("click", closeLightbox);

  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) {
      closeLightbox();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (lightbox.hidden) return;

    if (event.key === "Escape") {
      closeLightbox();
    } else if (event.key === "ArrowLeft") {
      showPreviousPhoto();
    } else if (event.key === "ArrowRight") {
      showNextPhoto();
    }
  });

  // ----------------------------------
  // Load approved photos from server
  // ----------------------------------

  async function loadGalleryPhotos() {
    gallery.replaceChildren();
    photoCount.textContent = "Loading...";
    showMessage("Loading approved photos...");

    try {
      const response = await fetch("/api/photos", {
        method: "GET",
        headers: {
          Accept: "application/json"
        }
      });

      const data = await response.json();

      if (!response.ok || data.success !== true) {
        throw new Error(
          data.message || "Could not load gallery photos."
        );
      }

      const serverPhotos = Array.isArray(data.photos)
        ? data.photos
        : [];

      // The server should return only approved photos.
      photos = serverPhotos.filter((photo) => {
        return (
          photo &&
          typeof photo.url === "string" &&
          photo.url.trim() !== ""
        );
      });

      if (photos.length === 0) {
        photoCount.textContent = "0 photos";

        showMessage(
          "No approved photos yet. Please visit again soon."
        );

        return;
      }

      const fragment = document.createDocumentFragment();

      photos.forEach((photo, index) => {
        fragment.appendChild(createPhotoCard(photo, index));
      });

      gallery.appendChild(fragment);

      updatePhotoCount();

      showMessage(
        "Explore our photos and memories.",
        "success"
      );

    } catch (error) {
      console.error("Gallery loading error:", error);

      photoCount.textContent = "Unavailable";

      showMessage(
        "Gallery load nahi hot aahe. Please try again later.",
        "error"
      );
    }
  }

  loadGalleryPhotos();
});
