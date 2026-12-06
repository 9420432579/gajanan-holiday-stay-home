
"use strict";

document.addEventListener("DOMContentLoaded", async () => {
  // ========================================
  // 1. FOOTER YEAR
  // ========================================
  const year = document.getElementById("roomsYear");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  // ========================================
  // 2. NORMALIZE ROOM NAMES
  // ========================================
  function normalizeRoomName(value) {
    const name = String(value || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");

    const aliases = {
      "normal": "cottage",
      "normal room": "cottage",
      "cottage": "cottage",
      "cottage room": "cottage",

      "deluxe": "deluxe",
      "deluxe room": "deluxe",

      "superior": "premium deluxe",
      "superior room": "premium deluxe",
      "premium deluxe": "premium deluxe",
      "premium deluxe room": "premium deluxe"
    };

    return aliases[name] || name;
  }

  // ========================================
  // 3. GET SELECTED ROOM FROM URL
  // ========================================
  const params = new URLSearchParams(window.location.search);
  const requestedRoom = params.get("room") || "";
  const selectedRoom = normalizeRoomName(requestedRoom);

  const validRooms = [
    "cottage",
    "deluxe",
    "premium deluxe"
  ];

  const isValidRoom = validRooms.includes(selectedRoom);

  const roomCards = document.querySelectorAll(
    ".room-card[data-room]"
  );

  // ========================================
  // 4. SHOW ONLY SELECTED ROOM
  // ========================================
  roomCards.forEach((card) => {
    const cardRoom = normalizeRoomName(card.dataset.room);

    const isSelected =
      isValidRoom && cardRoom === selectedRoom;

    card.hidden = isValidRoom && !isSelected;
    card.classList.toggle("selected-room", isSelected);
  });

  // ========================================
  // 5. UPDATE PAGE HEADING
  // ========================================
  const heading = document.getElementById("roomsTitle");
  const description = document.getElementById("roomsDescription");
  const backToRooms = document.getElementById("backToRooms");

  const roomDisplayNames = {
    "cottage": "Cottage",
    "deluxe": "Deluxe",
    "premium deluxe": "Premium Deluxe"
  };

  if (isValidRoom) {
    const displayName = roomDisplayNames[selectedRoom];

    if (heading) {
      heading.textContent = `${displayName} Room`;
    }

    if (description) {
      description.textContent =
        `Explore ${displayName} Room photos and AC/Non-AC prices.`;
    }

    if (backToRooms) {
      backToRooms.classList.add("visible");
    }
  } else {
    if (heading) {
      heading.textContent = "Explore Our Rooms";
    }

    if (description) {
      description.textContent =
        "Choose your preferred room type and AC option. Prices are loaded from our room database.";
    }

    if (backToRooms) {
      backToRooms.classList.remove("visible");
    }
  }

  // ========================================
  // 6. AUTOMATIC PHOTO SLIDER
  // ========================================
  document.querySelectorAll(".room-gallery").forEach((gallery) => {
    const images = Array.from(
      gallery.querySelectorAll(".gallery-image")
    );

    const previousButton = gallery.querySelector(
      ".gallery-btn.prev"
    );

    const nextButton = gallery.querySelector(
      ".gallery-btn.next"
    );

    const counter = gallery.querySelector(".gallery-counter");

    if (images.length === 0) {
      return;
    }

    let currentIndex = 0;
    let autoSlideTimer = null;

    function showImage(index) {
      currentIndex = (index + images.length) % images.length;

      images.forEach((image, i) => {
        image.classList.toggle("active", i === currentIndex);
      });

      if (counter) {
        counter.textContent =
          `${currentIndex + 1} / ${images.length}`;
      }
    }

    function stopAutoSlide() {
      if (autoSlideTimer !== null) {
        clearInterval(autoSlideTimer);
        autoSlideTimer = null;
      }
    }

    function startAutoSlide() {
      stopAutoSlide();

      if (images.length > 1) {
        autoSlideTimer = setInterval(() => {
          showImage(currentIndex + 1);
        }, 3000);
      }
    }

    if (nextButton) {
      nextButton.addEventListener("click", () => {
        showImage(currentIndex + 1);
        startAutoSlide();
      });
    }

    if (previousButton) {
      previousButton.addEventListener("click", () => {
        showImage(currentIndex - 1);
        startAutoSlide();
      });
    }

    gallery.addEventListener("mouseenter", stopAutoSlide);
    gallery.addEventListener("mouseleave", startAutoSlide);

    gallery.addEventListener("touchstart", stopAutoSlide, {
      passive: true
    });

    gallery.addEventListener("touchend", startAutoSlide, {
      passive: true
    });

    showImage(0);
    startAutoSlide();
  });

  // ========================================
  // 7. LOAD ROOM PRICES FROM MYSQL API
  // ========================================
  try {
    const response = await fetch("/api/rooms");

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const rooms = await response.json();

    if (!Array.isArray(rooms)) {
      throw new Error("Invalid room data received from server.");
    }

    roomCards.forEach((card) => {
      const cardRoomType = normalizeRoomName(card.dataset.room);

      ["AC", "Non-AC"].forEach((acType) => {
        const priceElement = card.querySelector(
          `[data-price-ac="${acType}"]`
        );

        if (!priceElement) {
          return;
        }

        const matchingRooms = rooms.filter((room) => {
          const dbRoomType = normalizeRoomName(room.room_type);

          const dbAcType = String(room.ac_type || "")
            .trim()
            .toLowerCase();

          const dbStatus = String(
            room.room_status ?? room.status ?? ""
          )
            .trim()
            .toLowerCase();

          return (
            dbRoomType === cardRoomType &&
            dbAcType === acType.toLowerCase() &&
            dbStatus === "available"
          );
        });

        const prices = matchingRooms
          .map((room) => Number(room.price_per_night))
          .filter(
            (price) => Number.isFinite(price) && price > 0
          );

        if (prices.length === 0) {
          priceElement.textContent =
            `${acType}: Currently unavailable`;
          return;
        }

        const lowestPrice = Math.min(...prices);

        priceElement.textContent =
          `${acType}: ₹${lowestPrice.toLocaleString("en-IN")} `;
      });
    });
  } catch (error) {
    console.error("Room price loading error:", error);

    document.querySelectorAll("[data-price-ac]").forEach((element) => {
      element.textContent =
        `${element.dataset.priceAc || "Room"}: Price unavailable`;
    });
  }

  // ========================================
  // 8. SAVE SELECTED ROOM FOR BOOKING
  // ========================================
  document.querySelectorAll("[data-book-room]").forEach((link) => {
    link.addEventListener("click", () => {
      const roomType = link.dataset.bookRoom || "";

      if (roomType) {
        sessionStorage.setItem("selectedRoom", roomType);
      }
    });
  });
});
