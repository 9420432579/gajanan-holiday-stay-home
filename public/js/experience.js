
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  // =====================================
  // 1. HERO IMAGE SLIDESHOW
  // =====================================

  const heroSlides = document.querySelectorAll(".hero-slide");

  if (heroSlides.length > 1) {
    let currentHeroSlide = 0;

    // Ensure the first slide is visible.
    heroSlides.forEach((slide, index) => {
      slide.classList.toggle("active", index === 0);
    });

    setInterval(() => {
      heroSlides[currentHeroSlide].classList.remove("active");

      currentHeroSlide =
        (currentHeroSlide + 1) % heroSlides.length;

      heroSlides[currentHeroSlide].classList.add("active");
    }, 5000);
  }

  // =====================================
  // 2. ROOM IMAGE SLIDESHOWS
  // =====================================

  const roomSlideshows = document.querySelectorAll(".room-slideshow");

  roomSlideshows.forEach((room) => {
    const slides = room.querySelectorAll(".room-slide");

    if (slides.length <= 1) {
      return;
    }

    let currentRoomSlide = 0;

    slides.forEach((slide, index) => {
      slide.classList.toggle("active", index === 0);
    });

    setInterval(() => {
      slides[currentRoomSlide].classList.remove("active");

      currentRoomSlide =
        (currentRoomSlide + 1) % slides.length;

      slides[currentRoomSlide].classList.add("active");
    }, 3500);
  });

  // =====================================
  // 3. EXPERIENCE BACKGROUND SLIDESHOW
  // =====================================

  const experiencePhoto = document.querySelector(".experience-photo");

  const experienceImages = [
    "https://r2imghtlak.mmtcdn.com/r2-mmt-htl-image/htl-imgs/202107281434584059-622c0fb0042711ee87610a58a9feac02.jpg",
    "https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=1600&q=85",
    "https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=1600&q=85"
  ];

  if (experiencePhoto && experienceImages.length > 0) {
    let currentExperienceImage = 0;

    // Preload images to reduce visible loading delays.
    experienceImages.forEach((src) => {
      const image = new Image();
      image.src = src;
    });

    // Display the first image immediately.
    experiencePhoto.style.backgroundImage =
      `url("${experienceImages[0]}")`;

    let changingImage = false;

    setInterval(() => {
      if (changingImage) {
        return;
      }

      changingImage = true;
      experiencePhoto.style.opacity = "0";

      setTimeout(() => {
        currentExperienceImage =
          (currentExperienceImage + 1) % experienceImages.length;

        experiencePhoto.style.backgroundImage =
          `url("${experienceImages[currentExperienceImage]}")`;

        experiencePhoto.style.opacity = "1";
        changingImage = false;
      }, 500);
    }, 4000);
  }
});
