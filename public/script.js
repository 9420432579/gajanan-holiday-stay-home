"use strict";
document.addEventListener("DOMContentLoaded", () => {
  const API_BASE = "/api";
  const ADMIN_PHONE = "919422124838";
  const ROOM_LIMITS = {
    "Cottage": 9,
    "Deluxe": 4,
    "Premium Deluxe": 4
  };
  const GUESTS_PER_ROOM = 4;
  const MAX_PHOTOS = 12;
  const MAX_FILE_SIZE = 5 * 1024 * 1024;
  const ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];
  const ROOM_MAP = {
    "Cottage": "Cottage",
    "Cottage Room": "Cottage",
    "Standard Room": "Cottage",
    "Normal": "Cottage",
    "Normal Room": "Cottage",
    "Deluxe": "Deluxe",
    "Deluxe Room": "Deluxe",
    "Premium Deluxe": "Premium Deluxe",
    "Premium Deluxe Room": "Premium Deluxe",
    "Super Deluxe": "Premium Deluxe",
    "Super Deluxe Room": "Premium Deluxe",
    "Superior": "Premium Deluxe",
    "Superior Room": "Premium Deluxe",
    "Family Room": "Premium Deluxe"
  };
  const mainNav =
    document.getElementById("mainNav") ||
    document.getElementById("mainNavigation");
  const menuToggle = document.getElementById("menuToggle");
  const bookingForm = document.getElementById("bookingForm");
  const bookingFormMessage =
    document.getElementById("bookingFormMessage");
  const submitButton =
    document.getElementById("submitButton");
  const bookingDialog =
    document.getElementById("bookingDialog");
  const dialogTitle =
    document.getElementById("dialogTitle");
  const bookingMessage =
    document.getElementById("bookingMessage");
  const closeDialog =
    document.getElementById("closeDialog");
  const dialogDone =
    document.getElementById("dialogDone");
  const confirmSaveBookingButton =
  document.getElementById("confirmSaveBookingButton");

// Booking confirmation state
let pendingBookingSave = null;
let bookingSaveInProgress = false;
  const availabilityForm =
    document.getElementById("availabilityForm");
  const availabilityMessage =
    document.getElementById("availabilityMessage");
  const availabilityResults =
    document.getElementById("availabilityResults");
  const checkAvailabilityButton =
    document.getElementById("checkAvailabilityButton");
  const photoUploadForm =
    document.getElementById("photoUploadForm");
  const hotelPhotos =
    document.getElementById("hotelPhotos");
  const photoGallery =
    document.getElementById("photoGallery");
  const uploadMessage =
    document.getElementById("uploadMessage");
  const toast = document.getElementById("toast");
  const currentYear = document.getElementById("currentYear");
  const roomSelect = document.getElementById("roomType");
  const roomCountSelect = document.getElementById("roomCount");
  const availabilityRoomSelect =
    document.getElementById("availabilityRoomType");
  const availabilityRoomCount =
    document.getElementById("availabilityRoomCount");
  const availabilityAcSelect =
    document.getElementById("availabilityAcType");
  let roomInventory = [];

  function setMessage(element, message) {
    if (element) element.textContent = message || "";
  }

  async function readJson(response) {
    try {
      return await response.json();
    } catch {
      return {};
    }
  }

  async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
      credentials: "same-origin",
      ...options
    });
    const result = await readJson(response);
    if (!response.ok || result.success === false) {
      throw new Error(
        result.message || `Request failed (${response.status}).`
      );
    }
    return result;
  }

  function getToday() {
    const now = new Date();
    return [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0")
    ].join("-");
  }

  function normalizeRoomType(value) {
    const key = String(value || "").trim().toLowerCase();
    const roomTypes = {
      "cottage": "Cottage",
      "cottage room": "Cottage",
      "normal": "Cottage",
      "normal room": "Cottage",
      "standard room": "Cottage",
      "deluxe": "Deluxe",
      "deluxe room": "Deluxe",
      "premium deluxe": "Premium Deluxe",
      "premium deluxe room": "Premium Deluxe",
      "super deluxe": "Premium Deluxe",
      "super deluxe room": "Premium Deluxe",
      "superior": "Premium Deluxe",
      "superior room": "Premium Deluxe",
      "family room": "Premium Deluxe"
    };
    return roomTypes[key] || "";
  }

  
function normalizeAcType(value) {
  const key = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s./-]/g, "");

  if (["ac", "airconditioned"].includes(key)) {
    return "AC";
  }

  if (
    ["nonac", "withoutac", "nonairconditioned"].includes(key)
  ) {
    return "Non-AC";
  }

  return "";
}


  function getNights(checkIn, checkOut) {
    return (
      Date.parse(`${checkOut}T00:00:00Z`) -
      Date.parse(`${checkIn}T00:00:00Z`)
    ) / 86400000;
  }

  function formatBookingDate(value) {
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString("en-IN");
  }

  function formatMoney(value) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2
    }).format(Number(value) || 0);
  }

  function showToast(message) {
    if (!toast) {
      console.info(message);
      return;
    }
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => {
      toast.classList.remove("show");
    }, 3500);
  }

  function setButtonLoading(button, loading, normalText, loadingText) {
    if (!button) return;
    if (loading && !button.dataset.originalText) {
      button.dataset.originalText =
        button.textContent || normalText;
    }
    button.disabled = loading;
    button.textContent = loading
      ? loadingText
      : button.dataset.originalText || normalText;
    if (!loading) {
      delete button.dataset.originalText;
    }
  }

  function getFieldValue(formData, name) {
    return String(formData.get(name) || "").trim();
  }

  if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
  }
  

  function closeMobileMenu() {
    if (!mainNav || !menuToggle) return;
    mainNav.classList.remove("open");
    menuToggle.classList.remove("active");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
  }

  if (mainNav && menuToggle) {
    menuToggle.addEventListener("click", (event) => {
      event.stopPropagation();
      const open = !mainNav.classList.contains("open");
      mainNav.classList.toggle("open", open);
      menuToggle.classList.toggle("active", open);
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute(
        "aria-label",
        open ? "Close navigation" : "Open navigation"
      );
    });

    mainNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMobileMenu);
    });

    document.addEventListener("click", (event) => {
      if (
        !mainNav.contains(event.target) &&
        !menuToggle.contains(event.target)
      ) {
        closeMobileMenu();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMobileMenu();
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 700) closeMobileMenu();
    });
  }

  function updateOneRoomCount(selectElement, roomTypeValue) {
    if (!selectElement) return;
    const roomType = normalizeRoomType(roomTypeValue);
    const maxRooms = ROOM_LIMITS[roomType] || 1;
    const previousCount = Number(selectElement.value) || 1;
    selectElement.replaceChildren();

    for (let i = 1; i <= maxRooms; i++) {
      const option = document.createElement("option");
      option.value = String(i);
      option.textContent = `${i} ${i === 1 ? "Room" : "Rooms"}`;
      selectElement.appendChild(option);
    }

    selectElement.value = String(
      Math.min(previousCount, maxRooms)
    );
  }

  function updateBookingRoomCount() {
    if (!roomSelect || !roomCountSelect) return;
    updateOneRoomCount(roomCountSelect, roomSelect.value);
  }

  function updateAvailabilityRoomCount() {
    if (!availabilityRoomSelect || !availabilityRoomCount) return;
    updateOneRoomCount(
      availabilityRoomCount,
      availabilityRoomSelect.value
    );
  }

  roomSelect?.addEventListener("change", updateBookingRoomCount);
  availabilityRoomSelect?.addEventListener(
    "change",
    updateAvailabilityRoomCount
  );

  updateBookingRoomCount();
  updateAvailabilityRoomCount();

  const params = new URLSearchParams(window.location.search);
  const savedRoom = sessionStorage.getItem("selectedRoom");
  const queryRoom = params.get("room");
  const chosenRoom = queryRoom || savedRoom;

  function selectRoom(room) {
    const normalizedRoom = normalizeRoomType(room);
    if (!normalizedRoom) return;

    if (roomSelect) {
      roomSelect.value = normalizedRoom;
      updateBookingRoomCount();
    }

    if (availabilityRoomSelect) {
      availabilityRoomSelect.value = normalizedRoom;
      updateAvailabilityRoomCount();
    }
  }

  if (chosenRoom) {
    selectRoom(chosenRoom);
  }

  if (savedRoom) {
    sessionStorage.removeItem("selectedRoom");
  }

  document.querySelectorAll("[data-select-room]").forEach((button) => {
    button.addEventListener("click", () => {
      const room = button.dataset.selectRoom;
      if (!ROOM_MAP[room]) return;
      selectRoom(room);
      sessionStorage.setItem("selectedRoom", room);
      bookingForm?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    });
  });

  function openBookingDialog(title, message, success = true) {
    if (!bookingDialog || !dialogTitle || !bookingMessage) {
      console.error("Booking dialog elements are missing.");
      alert(`${title}\n\n${message}`);
      return;
    }

    dialogTitle.textContent = title;
    bookingMessage.textContent = message;
    bookingMessage.style.whiteSpace = "pre-line";
    const symbol = bookingDialog.querySelector(".dialog-symbol");

    if (symbol) {
      symbol.textContent = success ? "✓" : "!";
      symbol.style.background = success ? "#e5f8eb" : "#fff0e5";
      symbol.style.color = success ? "#16803d" : "#b45309";
    }

    try {
      if (!bookingDialog.open) {
        bookingDialog.showModal();
      }
    } catch (error) {
      console.error("Popup error:", error);
      alert(`${title}\n\n${message}`);
    }
  }

  function closeBookingDialog() {

  // Cancel pending booking only if save has not started
  if (pendingBookingSave && !bookingSaveInProgress) {

    pendingBookingSave = null;

    if (confirmSaveBookingButton) {
      confirmSaveBookingButton.hidden = true;
      confirmSaveBookingButton.disabled = false;
      confirmSaveBookingButton.textContent = "Confirm & Save";
    }

    const whatsappAdminButton =
      document.getElementById("whatsappAdminButton");

    if (whatsappAdminButton) {
      whatsappAdminButton.hidden = true;
      whatsappAdminButton.removeAttribute("href");
    }

    if (dialogDone) {
      dialogDone.textContent = "Done";
    }

    setMessage(
      bookingFormMessage,
      "Booking confirmation cancelled. You can submit again."
    );
  }

  if (bookingDialog?.open) {
    bookingDialog.close();
  }
}

  closeDialog?.addEventListener("click", closeBookingDialog);
  dialogDone?.addEventListener("click", closeBookingDialog);

  bookingDialog?.addEventListener("click", (event) => {
    if (event.target === bookingDialog) {
      closeBookingDialog();
    }
  });

  function setupDateFields(startField, endField) {
    if (!startField || !endField) return;
    const today = getToday();
    startField.min = today;
    endField.min = startField.value || today;

    startField.addEventListener("change", () => {
      endField.min = startField.value || today;
      if (
        endField.value &&
        endField.value <= startField.value
      ) {
        endField.value = "";
      }
    });
  }

  setupDateFields(
    document.getElementById("checkIn"),
    document.getElementById("checkOut")
  );

  setupDateFields(
    document.getElementById("availabilityCheckIn"),
    document.getElementById("availabilityCheckOut")
  );

  async function loadRoomInventory() {
    try {
      const result = await apiRequest(`${API_BASE}/rooms`);
      roomInventory = Array.isArray(result)
        ? result
        : Array.isArray(result.rooms)
          ? result.rooms
          : [];
      return roomInventory;
    } catch (error) {
      console.error("Room inventory error:", error);
      roomInventory = [];
      return [];
    }
  }


function getMatchingRoomRates(roomType, acType) {
  const normalizedRoom = normalizeRoomType(roomType);
  const normalizedAC = normalizeAcType(acType);

  const priceColumn =
    normalizedAC === "AC" ? "ac_price" : "non_ac_price";

  return roomInventory
    .filter((room) => {
      return (
        normalizeRoomType(room.room_type) === normalizedRoom &&
        Number(room[priceColumn]) > 0
      );
    })
    .map((room) => Number(room[priceColumn]));
}


  function getPriceSummary(roomType, acType, nights, roomCount) {
    const rates = getMatchingRoomRates(roomType, acType);

    if (!rates.length) {
      return (
        "Room type: " + roomType + "\n" +
        "AC preference: " + acType + "\n" +
        "Price: Currently unavailable in the database.\n" +
        "Please contact the hotel to confirm the rate."
      );
    }

    const minRate = Math.min(...rates);
    const maxRate = Math.max(...rates);
    const minTotal = minRate * nights * roomCount;
    const maxTotal = maxRate * nights * roomCount;

    if (minRate === maxRate) {
      return [
        `Room type: ${roomType}`,
        `AC preference: ${acType}`,
        `Price per room/night: ${formatMoney(minRate)}`,
        `Number of rooms: ${roomCount}`,
        `Number of nights: ${nights}`,
        `Estimated total: ${formatMoney(minTotal)}`
      ].join("\n");
    }

    return [
      `Room type: ${roomType}`,
      `AC preference: ${acType}`,
      `Price per room/night: ${formatMoney(minRate)} - ${formatMoney(maxRate)}`,
      `Number of rooms: ${roomCount}`,
      `Number of nights: ${nights}`,
      `Estimated total: ${formatMoney(minTotal)} - ${formatMoney(maxTotal)}`
    ].join("\n");
  }

  
  if (bookingForm) {
    const contactAdminButton =
      document.getElementById("contactAdminButton");

    const whatsappAdminButton =
      document.getElementById("whatsappAdminButton");

    if (contactAdminButton) {
      contactAdminButton.href = `tel:+${ADMIN_PHONE}`;
    }

    // ==========================================
    // BOOKING FORM SUBMIT
    // ==========================================

    bookingForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      setMessage(bookingFormMessage, "");

      if (!bookingForm.reportValidity()) return;

      const data = new FormData(bookingForm);

      const firstName = getFieldValue(data, "firstName");
      const middleName = getFieldValue(data, "middleName");
      const lastName = getFieldValue(data, "lastName");
      const email = getFieldValue(data, "email");
      const phone = getFieldValue(data, "phone");
      const address = getFieldValue(data, "address");
      const checkIn = getFieldValue(data, "checkIn");
      const checkOut = getFieldValue(data, "checkOut");

      const roomType = normalizeRoomType(
        getFieldValue(data, "roomType")
      );

      const acType = normalizeAcType(
        getFieldValue(data, "acType")
      );

      const guests = Number(data.get("guests"));

      const roomCount = Number(
        roomCountSelect?.value || data.get("roomCount") || 1
      );

      if (
        !firstName ||
        !lastName ||
        !email ||
        !phone ||
        !checkIn ||
        !checkOut ||
        !roomType ||
        !acType
      ) {
        setMessage(
          bookingFormMessage,
          "Please complete all required fields."
        );
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setMessage(bookingFormMessage, "Please enter a valid email address.");
        return;
      }

      if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
        setMessage(bookingFormMessage, "Please enter a valid phone number.");
        return;
      }

      const maxRooms = ROOM_LIMITS[roomType] || 0;

      if (
        !Number.isInteger(roomCount) ||
        roomCount < 1 ||
        roomCount > maxRooms
      ) {
        setMessage(
          bookingFormMessage,
          `Select between 1 and ${maxRooms} rooms for ${roomType}.`
        );
        return;
      }

      if (
        !Number.isInteger(guests) ||
        guests < 1 ||
        guests > roomCount * GUESTS_PER_ROOM
      ) {
        setMessage(
          bookingFormMessage,
          `Maximum capacity is ${roomCount * GUESTS_PER_ROOM} guests.`
        );
        return;
      }

      if (checkIn < getToday() || checkOut <= checkIn) {
        setMessage(
          bookingFormMessage,
          "Check-in must be today or later, and check-out must be after check-in."
        );
        return;
      }

      const nights = getNights(checkIn, checkOut);

      if (!Number.isInteger(nights) || nights < 1) {
        setMessage(bookingFormMessage, "Please select valid stay dates.");
        return;
      }

      const customerName = [
        firstName,
        middleName,
        lastName
      ].filter(Boolean).join(" ");

      const requestBody = {
        firstName,
        middleName,
        lastName,
        email,
        phone,
        address,
        checkIn,
        checkOut,
        roomType,
        acType,
        guests,
        roomCount
      };

      const bookingOption = getFieldValue(data, "bookingOption")
        .toLowerCase()
        .trim();

      // ==========================================
      // WHATSAPP-ONLY ENQUIRY
      // No database save
      // ==========================================

      if (bookingOption === "whatsapp") {
        const whatsappMessage = [
          "Hello Gajanan Holiday Home,",
          "",
          "I would like to enquire about a booking.",
          "",
          `Name: ${customerName}`,
          `Email: ${email}`,
          `Phone: ${phone}`,
          `Address: ${address || "Not provided"}`,
          `Check-in: ${formatBookingDate(checkIn)}`,
          `Check-out: ${formatBookingDate(checkOut)}`,
          `Room Type: ${roomType}`,
          `AC Type: ${acType}`,
          `Number of Rooms: ${roomCount}`,
          `Number of Guests: ${guests}`,
          `Number of Nights: ${nights}`,
          "",
          "Please confirm room availability and total price.",
          "Thank you."
        ].join("\n");

        const whatsappUrl =
          `https://wa.me/${ADMIN_PHONE}?text=${encodeURIComponent(whatsappMessage)}`;

        window.open(
          whatsappUrl,
          "_blank",
          "noopener,noreferrer"
        );

        return;
      }

      // ==========================================
      // PREPARE DATABASE BOOKING
      // ==========================================

      try {
        setMessage(
          bookingFormMessage,
          "Preparing your booking confirmation..."
        );

        await loadRoomInventory();

        const priceSummary = getPriceSummary(
          roomType,
          acType,
          nights,
          roomCount
        );

        pendingBookingSave = {
          requestBody,
          customerName,
          phone,
          email,
          address,
          checkIn,
          checkOut,
          roomType,
          acType,
          guests,
          roomCount,
          nights,
          priceSummary
        };

        bookingSaveInProgress = false;

        
        // Prepare WhatsApp enquiry before database confirmation
        const whatsappMessage = [
          "Hello Gajanan Holiday Home,",
          "",
          "I would like to enquire about my booking.",
          "",
          `Name: ${customerName}`,
          `Email: ${email}`,
          `Phone: ${phone}`,
          `Address: ${address || "Not provided"}`,
          `Check-in: ${formatBookingDate(checkIn)}`,
          `Check-out: ${formatBookingDate(checkOut)}`,
          `Nights: ${nights}`,
          `Room Type: ${roomType}`,
          `AC Type: ${acType}`,
          `Guests: ${guests}`,
          `Rooms: ${roomCount}`,
          "",
          priceSummary,
          "",
          "Please confirm availability and final price.",
          "Thank you."
        ].join("\n");

        const whatsappUrl =
          `https://wa.me/${ADMIN_PHONE}?text=${encodeURIComponent(whatsappMessage)}`;

        if (whatsappAdminButton) {
          whatsappAdminButton.href = whatsappUrl;
          whatsappAdminButton.target = "_blank";
          whatsappAdminButton.rel = "noopener noreferrer";
          whatsappAdminButton.hidden = false;
        }


        if (confirmSaveBookingButton) {
          confirmSaveBookingButton.hidden = false;
          confirmSaveBookingButton.disabled = false;
          confirmSaveBookingButton.textContent = "Confirm & Save";
        }

        if (dialogDone) {
          dialogDone.textContent = "Cancel";
        }

        openBookingDialog(
          "Confirm Your Booking",
          `Please check your booking details:\n\n` +
          `Name: ${customerName}\n` +
          `Email: ${email}\n` +
          `Phone: ${phone}\n` +
          `Check-in: ${formatBookingDate(checkIn)}\n` +
          `Check-out: ${formatBookingDate(checkOut)}\n` +
          `Nights: ${nights}\n` +
          `Room: ${roomType} (${acType})\n` +
          `Guests: ${guests}\n` +
          `Rooms: ${roomCount}\n\n` +
          `${priceSummary}\n\n` +
          `This is an estimated price. Final amount and availability will be confirmed by the hotel.\n\n` +
          `Click Confirm & Save to submit your booking request.`,
          true
        );

        setMessage(
          bookingFormMessage,
          "Please review your booking details and confirm."
        );

      } catch (error) {
        console.error("Booking preparation error:", error);

        pendingBookingSave = null;

        if (confirmSaveBookingButton) {
          confirmSaveBookingButton.hidden = true;
        }

        openBookingDialog(
          "Booking Confirmation Failed",
          error.message || "Please try again.",
          false
        );
      }
    });

    // ==========================================
    // CONFIRM & SAVE BOOKING
    // ==========================================

    confirmSaveBookingButton?.addEventListener("click", async () => {
      if (bookingSaveInProgress || !pendingBookingSave) {
        return;
      }

      bookingSaveInProgress = true;

      const booking = pendingBookingSave;

      confirmSaveBookingButton.disabled = true;
      confirmSaveBookingButton.textContent = "Saving...";

      try {
        setMessage(
          bookingFormMessage,
          "Saving your booking request..."
        );

        const result = await apiRequest(`${API_BASE}/bookings`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(booking.requestBody)
        });

        const whatsappMessage = [
          "Hello Gajanan Holiday Home, I submitted a booking request on your website.",
          "",
          `Name: ${booking.customerName}`,
          `Mobile: ${booking.phone}`,
          `Email: ${booking.email}`,
          `Address: ${booking.address || "Not provided"}`,
          `Check-in: ${formatBookingDate(booking.checkIn)}`,
          `Check-out: ${formatBookingDate(booking.checkOut)}`,
          `Nights: ${booking.nights}`,
          `Room type: ${booking.roomType}`,
          `AC preference: ${booking.acType}`,
          `Guests: ${booking.guests}`,
          `Rooms requested: ${booking.roomCount}`,
          booking.priceSummary,
          "",
          "Please confirm my booking request, availability, and final amount."
        ].join("\n");

        const whatsappUrl =
          `https://wa.me/${ADMIN_PHONE}?text=${encodeURIComponent(whatsappMessage)}`;

        if (whatsappAdminButton) {
          whatsappAdminButton.href = whatsappUrl;
          whatsappAdminButton.target = "_blank";
          whatsappAdminButton.rel = "noopener noreferrer";
          whatsappAdminButton.hidden = false;
        }

        const serverMessage =
          result.message ||
          "Your booking request was saved successfully.";

        pendingBookingSave = null;

        confirmSaveBookingButton.hidden = true;

        if (dialogDone) {
          dialogDone.textContent = "Done";
        }

        openBookingDialog(
          "Booking Request Saved",
          `${serverMessage}\n\n` +
          `Name: ${booking.customerName}\n` +
          `Check-in: ${formatBookingDate(booking.checkIn)}\n` +
          `Check-out: ${formatBookingDate(booking.checkOut)}\n` +
          `Nights: ${booking.nights}\n` +
          `Room: ${booking.roomType} (${booking.acType})\n` +
          `Guests: ${booking.guests}\n` +
          `Rooms requested: ${booking.roomCount}\n\n` +
          `${booking.priceSummary}\n\n` +
          "This request is pending hotel confirmation. Use WhatsApp to contact the hotel if needed.",
          true
        );

        showToast("Booking request saved.");

        bookingForm.reset();
        updateBookingRoomCount();

        setMessage(bookingFormMessage, "");

      } catch (error) {
        console.error("Booking request error:", error);

        openBookingDialog(
          "Booking Request Failed",
          error.message || "Could not save your request. Please try again.",
          false
        );

      } finally {
        bookingSaveInProgress = false;

        if (confirmSaveBookingButton) {
          confirmSaveBookingButton.disabled = false;
          confirmSaveBookingButton.textContent = "Confirm & Save";
        }
      }
    });

    // ==========================================
    // WHATSAPP BUTTON VALIDATION
    // ==========================================

    whatsappAdminButton?.addEventListener("click", (event) => {
      if (
        !whatsappAdminButton.getAttribute("href") ||
        whatsappAdminButton.hidden
      ) {
        event.preventDefault();

        setMessage(
          bookingFormMessage,
          "Submit and save the booking request first."
        );
      }
    });
  }

// -----------------------------------------------------------------------------
  if (availabilityForm) {
    availabilityForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      setMessage(availabilityMessage, "");
      availabilityResults?.replaceChildren();

      if (!availabilityForm.reportValidity()) return;

      const startDate =
        document.getElementById("availabilityCheckIn")?.value || "";
      const endDate =
        document.getElementById("availabilityCheckOut")?.value || "";
      const selectedType =
        availabilityRoomSelect?.value || "";
      const selectedAC =
        normalizeAcType(availabilityAcSelect?.value || "");
      const roomType = normalizeRoomType(selectedType);
      const roomCount = Number(
        availabilityRoomCount?.value || 1
      );
      const maxRooms = ROOM_LIMITS[roomType] || 0;

      if (
        !startDate ||
        !endDate ||
        !roomType ||
        !selectedAC ||
        !Number.isInteger(roomCount) ||
        roomCount < 1 ||
        roomCount > maxRooms ||
        startDate < getToday() ||
        endDate <= startDate
      ) {
        setMessage(
          availabilityMessage,
          `Please select valid dates and 1 to ${maxRooms} room(s) for this room type.`
        );
        return;
      }

      const nights = getNights(startDate, endDate);

      try {
        setButtonLoading(
          checkAvailabilityButton,
          true,
          "Check Availability",
          "Checking..."
        );

        setMessage(
          availabilityMessage,
          "Checking room availability..."
        );

        await loadRoomInventory();

        const query = new URLSearchParams({
          checkIn: startDate,
          checkOut: endDate,
          roomType,
          acType: selectedAC,
          roomCount: String(roomCount)
        });

        const result = await apiRequest(
          `${API_BASE}/availability?${query.toString()}`
        );

        const count = Number(
          result.availableCount ??
          result.availableRooms ??
          result.count ??
          0
        );

        const available =
          typeof result.available === "boolean"
            ? result.available
            : count >= roomCount;

        const priceSummary = getPriceSummary(
          roomType,
          selectedAC,
          nights,
          roomCount
        );

        setMessage(
          availabilityMessage,
          result.message ||
            (available
              ? "Rooms are available for your selected dates."
              : "Sorry, not enough rooms are available for these dates.")
        );

        if (availabilityResults) {
          const card = document.createElement("article");
          card.className = "availability-card";

          const heading = document.createElement("h3");
          heading.textContent = roomType;

          const preference = document.createElement("p");
          preference.textContent = `Preference: ${selectedAC}`;

          const dates = document.createElement("p");
          dates.textContent =
            `${formatBookingDate(startDate)} to ${formatBookingDate(endDate)}`;

          const nightsInfo = document.createElement("p");
          nightsInfo.textContent = `Nights: ${nights}`;

          const requested = document.createElement("p");
          requested.textContent = `Rooms requested: ${roomCount}`;

          const countInfo = document.createElement("p");
          countInfo.className = "availability-count";
          countInfo.textContent = `Matching rooms available: ${count}`;

          const status = document.createElement("p");
          status.className =
            `availability-status ${available ? "available" : "unavailable"}`;
          status.textContent = available
            ? "Available for the selected dates"
            : "Not available for the requested room count";

          const price = document.createElement("p");
          price.textContent = priceSummary;

          card.append(
            heading,
            preference,
            dates,
            nightsInfo,
            requested,
            countInfo,
            status,
            price
          );

          availabilityResults.appendChild(card);

          if (available && bookingForm) {
            const bookButton = document.createElement("button");
            bookButton.type = "button";
            bookButton.className = "availability-book-button";
            bookButton.textContent = "Continue to Booking";

            bookButton.addEventListener("click", () => {
              selectRoom(selectedType);

              const checkInField =
                document.getElementById("checkIn");
              const checkOutField =
                document.getElementById("checkOut");
              const acField =
                bookingForm.querySelector('[name="acType"]');
              const guestField =
                bookingForm.querySelector('[name="guests"]');

              if (checkInField) checkInField.value = startDate;
              if (checkOutField) checkOutField.value = endDate;
              if (acField) acField.value = selectedAC;

              if (guestField && !guestField.value) {
                guestField.value = "1";
              }

              updateBookingRoomCount();

              if (roomCountSelect) {
                roomCountSelect.value = String(roomCount);
              }

              bookingForm.scrollIntoView({
                behavior: "smooth",
                block: "start"
              });
            });

            card.appendChild(bookButton);
          }
        }
      } catch (error) {
        console.error("Availability check error:", error);
        setMessage(
          availabilityMessage,
          error.message ||
            "Unable to check availability. Please try again."
        );
      } finally {
        setButtonLoading(
          checkAvailabilityButton,
          false,
          "Check Availability",
          "Checking..."
        );
      }
    });
  }

  const previewUrls = new Set();

  function revokePreview(card) {
    const img = card?.querySelector("img");

    if (img?.dataset.previewUrl) {
      URL.revokeObjectURL(img.dataset.previewUrl);
      previewUrls.delete(img.dataset.previewUrl);
      delete img.dataset.previewUrl;
    }
  }

  function removeLocalPreviews() {
    photoGallery
      ?.querySelectorAll("[data-local-preview]")
      .forEach((card) => {
        revokePreview(card);
        card.remove();
      });
  }

  function addGalleryImage(src, alt, localPreview = false) {
    if (!photoGallery) return null;

    const card = document.createElement("div");
    card.className = "photo-card";

    if (localPreview) {
      card.dataset.localPreview = "true";
    }

    const img = document.createElement("img");
    img.src = src;
    img.alt = alt || "Gajanan Holiday Home photo";
    img.loading = "lazy";

    if (localPreview) {
      img.dataset.previewUrl = src;
    }

    img.addEventListener("error", () => {
      if (localPreview) {
        revokePreview(card);
      }
      card.remove();
    });

    card.appendChild(img);
    photoGallery.appendChild(card);
    return { card, img };
  }

  async function loadHotelPhotos() {
    if (!photoGallery) return;

    try {
      const result = await apiRequest(`${API_BASE}/photos`);
      const photos = Array.isArray(result)
        ? result
        : Array.isArray(result.photos)
          ? result.photos
          : [];

      removeLocalPreviews();
      photoGallery.replaceChildren();

      photos.forEach((photo) => {
        const filename =
          typeof photo === "string"
            ? photo
            : photo.filename || photo.name || "";

        if (!filename) return;

        const src =
          typeof photo === "object" && photo.url
            ? photo.url
            : `/uploads/${encodeURIComponent(
                filename.split(/[\\/]/).pop()
              )}`;

        addGalleryImage(
          src,
          "Gajanan Holiday Home property photo"
        );
      });

      if (!photoGallery.children.length) {
        const placeholder = document.createElement("p");
        placeholder.className = "gallery-placeholder";
        placeholder.textContent =
          "Property photos coming soon.";
        photoGallery.appendChild(placeholder);
      }
    } catch (error) {
      console.error("Gallery loading error:", error);
      setMessage(
        uploadMessage,
        "Gallery could not load. Please check the server and /api/photos route."
      );
    }
  }

  if (photoUploadForm && hotelPhotos) {
    hotelPhotos.addEventListener("change", () => {
      const files = Array.from(hotelPhotos.files || []);
      removeLocalPreviews();

      if (!files.length) {
        setMessage(uploadMessage, "");
        return;
      }

      if (files.length > MAX_PHOTOS) {
        setMessage(
          uploadMessage,
          `Select a maximum of ${MAX_PHOTOS} photos at a time.`
        );
        hotelPhotos.value = "";
        return;
      }

      for (const file of files) {
        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
          setMessage(
            uploadMessage,
            "Only JPG, PNG, and WEBP photos are allowed."
          );
          hotelPhotos.value = "";
          return;
        }

        if (file.size > MAX_FILE_SIZE) {
          setMessage(
            uploadMessage,
            "Each photo must be 5 MB or smaller."
          );
          hotelPhotos.value = "";
          return;
        }
      }

      files.forEach((file) => {
        const previewUrl = URL.createObjectURL(file);
        previewUrls.add(previewUrl);
        addGalleryImage(previewUrl, file.name, true);
      });

      setMessage(
        uploadMessage,
        `${files.length} photo(s) selected. These are local previews only; click Upload Photos to send them to the server.`
      );
    });

    photoUploadForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const files = Array.from(hotelPhotos.files || []);

      if (!files.length) {
        setMessage(
          uploadMessage,
          "Please select photos before uploading."
        );
        return;
      }

      if (files.length > MAX_PHOTOS) {
        setMessage(
          uploadMessage,
          `Select a maximum of ${MAX_PHOTOS} photos.`
        );
        return;
      }

      for (const file of files) {
        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
          setMessage(
            uploadMessage,
            "Only JPG, PNG, and WEBP photos are allowed."
          );
          return;
        }

        if (file.size > MAX_FILE_SIZE) {
          setMessage(
            uploadMessage,
            "Each photo must be 5 MB or smaller."
          );
          return;
        }
      }

      const button = photoUploadForm.querySelector(
        'button[type="submit"]'
      );
      const originalText =
        button?.textContent || "Upload Photos";

      try {
        if (button) {
          button.disabled = true;
          button.textContent = "Uploading...";
        }

        setMessage(
          uploadMessage,
          "Uploading photos to the server..."
        );

        const formData = new FormData();

        files.forEach((file) => {
          formData.append("photos", file);
        });

        const result = await apiRequest(`${API_BASE}/photos`, {
          method: "POST",
          body: formData
        });

        hotelPhotos.value = "";
        removeLocalPreviews();

        setMessage(
          uploadMessage,
          result.message ||
            "Photos uploaded. They will appear after admin approval."
        );

        await loadHotelPhotos();

        showToast(
          "Photo upload request sent to the server."
        );
      } catch (error) {
        console.error("Photo upload error:", error);
        setMessage(
          uploadMessage,
          `Upload failed: ${error.message}. Please check the server/API.`
        );
      } finally {
        if (button) {
          button.disabled = false;
          button.textContent = originalText;
        }
      }
    });
  }

  loadRoomInventory();
  loadHotelPhotos();

  window.addEventListener("beforeunload", () => {
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.clear();
  });
});