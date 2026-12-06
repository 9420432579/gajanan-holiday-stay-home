
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  // =====================================================
  // CONFIGURATION
  // =====================================================
  const API_BASE = "/api";

  const ROOM_LIMITS = {
    "Cottage": 9,
    "Deluxe": 4,
    "Premium Deluxe": 4
  };

  const GUESTS_PER_ROOM = 4;

 const state = {
  rooms: [],
  photos: [],
  pendingPhotos: [],
  reviews: [],
  bookings: [],
  selectedBookingIds: new Set()
};

  const $ = (id) => document.getElementById(id);

  // =====================================================
  // API HELPERS
  // =====================================================
  async function apiRequest(url, options = {}) {
    const config = {
      credentials: "same-origin",
      ...options,
      headers: {
        ...(options.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...(options.headers || {})
      }
    };

    const response = await fetch(url, config);

    let data = {};
    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      data = await response.json();
    } else {
      const message = await response.text();
      data = { message };
    }

    if (!response.ok || data.success === false) {
      throw new Error(
        data.message || data.error || `Request failed (${response.status})`
      );
    }

    return data;
  }

  async function getJson(url) {
    return apiRequest(url);
  }

  async function postJson(url, body) {
    return apiRequest(url, {
      method: "POST",
      body: JSON.stringify(body)
    });
  }

  async function patchJson(url, body) {
    return apiRequest(url, {
      method: "PATCH",
      body: JSON.stringify(body)
    });
  }

  async function deleteRequest(url) {
    return apiRequest(url, { method: "DELETE" });
  }

  function showMessage(id, message, type = "info") {
    const element = $(id);
    if (!element) return;

    element.textContent = message;
    element.className = `message ${type}`;
  }

  function clearMessage(id) {
    const element = $(id);
    if (!element) return;

    element.textContent = "";
    element.className = "message";
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);
  }

  function makeCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value ?? "—";
    return cell;
  }

function formatPrice(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const price = Number(value);

  if (!Number.isFinite(price)) return "—";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(price);
}

  function formatDate(value) {
    if (!value) return "—";

    const text = String(value);
    const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (match) {
      return `${match[3]}/${match[2]}/${match[1]}`;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return text;

    return date.toLocaleDateString("en-IN");
  }

  function getArray(data, key) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.[key])) return data[key];
    if (Array.isArray(data?.data)) return data.data;
    return [];
  }

  function getGuestName(booking) {
    return [
      booking.first_name,
      booking.middle_name,
      booking.last_name
    ].filter(Boolean).join(" ") || "Guest";
  }

  function normalizeRoomType(value) {
    const type = String(value || "").trim().toLowerCase();

    if (["cottage", "normal", "standard", "normal room"].includes(type)) {
      return "Cottage";
    }

    if (["deluxe", "deluxe room"].includes(type)) {
      return "Deluxe";
    }

    if (
      ["premium deluxe", "premium deluxe room", "super deluxe",
       "superior", "superior room", "family"].includes(type)
    ) {
      return "Premium Deluxe";
    }

    return value;
  }

  function normalizeAcType(value) {
    const type = String(value || "").trim().toLowerCase();

    if (type === "ac" || type === "a/c") return "AC";
    if (type === "non-ac" || type === "non ac" || type === "nonac") {
      return "Non-AC";
    }

    return value;
  }

  function normalizedStatus(value) {
    const status = String(value || "Pending").trim().toLowerCase();

    if (status === "confirmed") return "Confirmed";
    if (status === "cancelled" || status === "canceled") return "Cancelled";

    return "Pending";
  }

  function statusClass(value) {
    const status = normalizedStatus(value).toLowerCase();
    return `status-${status}`;
  }

  function getBookingCharge(booking) {
    const fullDay = Number(booking.Full_day_charge);
    const dayCharge = Number(booking.Day_charge);

    if (Number.isFinite(fullDay) && fullDay > 0) return fullDay;
    if (Number.isFinite(dayCharge) && dayCharge > 0) return dayCharge;

    return 0;
  }
  // =====================================================
  // ROOM STATUS POPUP
  // =====================================================

  function getTodayDate() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function isBookingActiveToday(booking) {
    const status = normalizedStatus(booking.booking_status);

    if (status === "Cancelled") return false;

    const today = getTodayDate();
    const checkIn = String(booking.check_in_date || "").slice(0, 10);
    const checkOut = String(booking.check_out_date || "").slice(0, 10);

    if (!checkIn || !checkOut) return false;

    return checkIn <= today && checkOut > today;
  }

  function getRoomBooking(room) {
    return state.bookings.find((booking) => {
      if (!isBookingActiveToday(booking)) return false;

      const sameRoomId =
        booking.room_id != null &&
        Number(booking.room_id) === Number(room.room_id);

      const sameRoomNumber =
        booking.room_number != null &&
        String(booking.room_number).trim() ===
          String(room.room_number).trim();

      return sameRoomId || sameRoomNumber;
    }) || null;
  }

  function createRoomStatusCard(room) {
    const booking = getRoomBooking(room);
    const isBooked = Boolean(booking);

    const card = document.createElement("button");
    card.type = "button";
    card.className = `room-status-card ${isBooked ? "booked" : "available"}`;
    card.dataset.roomId = String(room.room_id);

    const number = document.createElement("strong");
    number.textContent = `Room ${room.room_number || room.room_id}`;

    const status = document.createElement("span");
    status.textContent = isBooked ? "Booked" : "Available";

    card.append(number, status);

    return card;
  }

  function renderRoomStatus() {
    const groups = {
      "Cottage": {
        grid: $("cottageRoomStatus"),
        summary: $("cottageRoomSummary")
      },
      "Deluxe": {
        grid: $("deluxeRoomStatus"),
        summary: $("deluxeRoomSummary")
      },
      "Premium Deluxe": {
        grid: $("premiumDeluxeRoomStatus"),
        summary: $("premiumDeluxeRoomSummary")
      }
    };

    Object.entries(groups).forEach(([type, elements]) => {
      if (!elements.grid) return;

      elements.grid.replaceChildren();

      const rooms = state.rooms
        .filter((room) => normalizeRoomType(room.room_type) === type)
        .sort((a, b) =>
          String(a.room_number).localeCompare(
            String(b.room_number),
            undefined,
            { numeric: true }
          )
        );

      let availableCount = 0;
      let bookedCount = 0;

      rooms.forEach((room) => {
        const booking = getRoomBooking(room);

        if (booking) {
          bookedCount++;
        } else {
          availableCount++;
        }

        elements.grid.appendChild(createRoomStatusCard(room));
      });

      if (elements.summary) {
        elements.summary.textContent =
          `${availableCount} Available · ${bookedCount} Booked · ${rooms.length} Total`;
      }

      if (!rooms.length) {
        const empty = document.createElement("p");
        empty.textContent = "No rooms registered.";
        elements.grid.appendChild(empty);
      }
    });
  }

  function addRoomDetail(parent, label, value) {
    const item = document.createElement("div");
    item.className = "room-detail-item";

    const labelElement = document.createElement("span");
    labelElement.textContent = label;

    const valueElement = document.createElement("strong");
    valueElement.textContent =
      value === null || value === undefined || value === ""
        ? "—"
        : String(value);

    item.append(labelElement, valueElement);
    parent.appendChild(item);
  }

  function openRoomDetails(roomId) {
    const room = state.rooms.find(
      (item) => Number(item.room_id) === Number(roomId)
    );

    if (!room) return;

    const dialog = $("roomDetailsDialog");
    const content = $("roomDetailsContent");

    if (!dialog || !content) return;

    const booking = getRoomBooking(room);

    content.replaceChildren();

    addRoomDetail(content, "Room Number", room.room_number);
    addRoomDetail(content, "Room Type", normalizeRoomType(room.room_type));
    addRoomDetail(content, "AC Price / Night", formatPrice(room.ac_price));
addRoomDetail(content, "Non-AC Price / Night", formatPrice(room.non_ac_price));
    addRoomDetail(content, "Room Status", booking ? "Booked" : "Available");

    if (booking) {
      addRoomDetail(content, "Booking ID", `#${booking.booking_id}`);
      addRoomDetail(content, "Guest Name", getGuestName(booking));
      addRoomDetail(content, "Phone", booking.phone);
      addRoomDetail(content, "Email", booking.email);
      addRoomDetail(content, "Address", booking.address);
      addRoomDetail(content, "Check-in", formatDate(booking.check_in_date));
      addRoomDetail(content, "Check-out", formatDate(booking.check_out_date));
      addRoomDetail(content, "Guests", booking.guests);
      addRoomDetail(
  content,
  "Booked AC Type",
  normalizeAcType(booking.booking_ac_type) || "Not available (Old Booking)"
);

addRoomDetail(
  content,
  "Booking Status",
  normalizedStatus(booking.booking_status)
);
    } else {
      addRoomDetail(content, "Today's Booking", "No active booking today");
    }

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  // Open room status popup
  function openRoomStatusDialog() {
    renderRoomStatus();

    const dialog = $("roomStatusDialog");

    if (dialog && typeof dialog.showModal === "function") {
      dialog.showModal();
    } else if (dialog) {
      dialog.setAttribute("open", "");
    }
  }

  $("openRoomStatus")?.addEventListener("click", openRoomStatusDialog);

  $("openRoomStatus")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openRoomStatusDialog();
    }
  });

  // Close room status popup
  $("closeRoomStatusDialog")?.addEventListener("click", () => {
    $("roomStatusDialog")?.close();
  });

  // Close room details popup
  $("closeRoomDetailsDialog")?.addEventListener("click", () => {
    $("roomDetailsDialog")?.close();
  });

  // Click individual room
  $("roomStatusDialog")?.addEventListener("click", (event) => {
    const card = event.target.closest("[data-room-id]");
    if (!card) return;

    openRoomDetails(card.dataset.roomId);
  });


  // =====================================================
  // DASHBOARD COUNTS
  // =====================================================
  function updateCounts() {
    if ($("roomCount")) {
      $("roomCount").textContent = state.rooms.length;
    }

    if ($("photoCount")) {
      $("photoCount").textContent = state.photos.length;
    }

    if ($("reviewCount")) {
      $("reviewCount").textContent = state.reviews.length;
    }

    if ($("bookingCount")) {
      $("bookingCount").textContent = state.bookings.length;
    }
  }

    // =====================================================
  // CHECK-OUT NOTIFICATIONS
  // =====================================================

  function setupCheckoutNotifications() {
    const button = $("checkoutNotificationBtn");
    const panel = $("checkoutNotificationPanel");
    const countElement = $("checkoutNotificationCount");
    const subtitle = $("checkoutNotificationSubtitle");
    const list = $("checkoutNotificationList");
    const closeButton = $("closeCheckoutNotifications");
    const refreshButton = $("refreshCheckoutNotifications");

    if (!button || !panel || !countElement || !subtitle || !list) return;

    let loading = false;

    function addNotificationText(parent, tag, value, className = "") {
      const element = document.createElement(tag);
      element.textContent = value;

      if (className) {
        element.className = className;
      }

      parent.appendChild(element);
      return element;
    }

    function showNotificationMessage(message) {
      list.replaceChildren();

      addNotificationText(
        list,
        "p",
        message,
        "checkout-notification-empty"
      );
    }

    function renderCheckoutNotifications(checkouts) {
      list.replaceChildren();

      if (!checkouts.length) {
        showNotificationMessage("No check-outs scheduled for today.");
        return;
      }

      checkouts.forEach((guest) => {
        const item = document.createElement("article");
        item.className = "checkout-notification-item";

        const guestName = guest.guest_name ||
          [
            guest.first_name,
            guest.middle_name,
            guest.last_name
          ].filter(Boolean).join(" ") ||
          "Guest";

        addNotificationText(item, "strong", guestName);

        addNotificationText(
          item,
          "p",
          `Room: ${guest.room_number || "N/A"} · ${guest.room_type || "Room"}`
        );
        addNotificationText(
  item,
  "p",
  `AC Type: ${normalizeAcType(guest.booking_ac_type) || "Not available (Old Booking)"}`
);

        addNotificationText(
          item,
          "p",
          `Phone: ${guest.phone || "Not provided"}`
        );

        addNotificationText(
          item,
          "p",
          `Booking ID: #${guest.booking_id ?? "N/A"}`
        );

        addNotificationText(
          item,
          "span",
          "CHECK-OUT TODAY",
          "checkout-today-label"
        );

        list.appendChild(item);
      });
    }

    async function loadCheckoutNotifications() {
      if (loading) return;

      loading = true;

      try {
        const response = await fetch(
          `${API_BASE}/admin/todays-checkouts`,
          {
            method: "GET",
            credentials: "same-origin",
            headers: {
              Accept: "application/json"
            },
            cache: "no-store"
          }
        );

        if (response.status === 401 || response.status === 403) {
          countElement.hidden = true;
          subtitle.textContent = "Admin login required";

          showNotificationMessage(
            "Please log in to view check-out notifications."
          );

          return;
        }

        if (!response.ok) {
          throw new Error(`Request failed (${response.status})`);
        }

        const data = await response.json();

        if (!data.success || !Array.isArray(data.checkouts)) {
          throw new Error("Invalid check-out notification response.");
        }

        const checkouts = data.checkouts;

        countElement.textContent = String(checkouts.length);
        countElement.hidden = checkouts.length === 0;

        subtitle.textContent = checkouts.length === 1
          ? "1 guest checking out today"
          : `${checkouts.length} guests checking out today`;

        renderCheckoutNotifications(checkouts);

      } catch (error) {
        console.error("Check-out notifications:", error);

        subtitle.textContent = "Could not load notifications";

        showNotificationMessage(
          "Unable to load check-outs. Please try again."
        );

      } finally {
        loading = false;
      }
    }

    // Open / close notification panel
    button.addEventListener("click", async () => {
      const willOpen = panel.hidden;

      panel.hidden = !willOpen;
      button.setAttribute("aria-expanded", String(willOpen));

      if (willOpen) {
        await loadCheckoutNotifications();
      }
    });

    // Close notification panel
    closeButton?.addEventListener("click", () => {
      panel.hidden = true;
      button.setAttribute("aria-expanded", "false");
    });

    // Refresh notifications manually
    refreshButton?.addEventListener(
      "click",
      loadCheckoutNotifications
    );

    // Close when clicking outside
    document.addEventListener("click", (event) => {
      if (
        !panel.hidden &&
        !event.target.closest(".checkout-notification-wrap")
      ) {
        panel.hidden = true;
        button.setAttribute("aria-expanded", "false");
      }
    });

    // Initial load
    loadCheckoutNotifications();

    // Auto refresh every 60 seconds
    window.setInterval(loadCheckoutNotifications, 60000);
  }

  // =====================================================
  // ROOM MANAGEMENT
  // =====================================================
  async function loadRooms() {
    const tbody = $("roomsTable");
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="5">Loading rooms...</td></tr>';
    clearMessage("roomsMessage");

    try {
      const data = await getJson(`${API_BASE}/rooms`);
      state.rooms = getArray(data, "rooms");

renderRooms();
renderRoomStatus();
updateCounts();
    } catch (error) {
      tbody.innerHTML =
        '<tr><td colspan="5">Unable to load rooms.</td></tr>';

      showMessage("roomsMessage", error.message, "error");
    }
  }

  

function renderRooms() {
  const tbody = $("roomsTable");
  if (!tbody) return;

  const filter = $("roomTypeFilter")?.value || "all";

  const filteredRooms = state.rooms.filter((room) => {
    const roomType = normalizeRoomType(room.room_type);
    return filter === "all" || roomType === filter;
  });

  if (!filteredRooms.length) {
    tbody.innerHTML =
      '<tr><td colspan="5">No rooms found for this room type.</td></tr>';
    return;
  }

  tbody.innerHTML = filteredRooms.map((room) => {
    const id = Number(room.room_id);
    const acPrice = room.ac_price ?? "";
    const nonAcPrice = room.non_ac_price ?? "";
    const roomStatus = String(room.room_status || "Available");

    return `
      <tr data-room-id="${id}">
        <td>${escapeHTML(room.room_number || "—")}</td>
        <td>${escapeHTML(normalizeRoomType(room.room_type) || "—")}</td>

        <td>
          <div class="price-update-control">
            <input
              type="number"
              class="room-price-input"
              data-price-input="${id}"
              data-price-type="AC"
              min="0.01"
              max="1000000"
              step="0.01"
              value="${escapeHTML(acPrice)}"
              placeholder="AC Price"
              aria-label="AC price for room ${escapeHTML(room.room_number)}"
            >
            <button
              type="button"
              class="secondary-btn update-room-price"
              data-update-price="${id}"
              data-price-type="AC"
            >Save</button>
          </div>
        </td>

        <td>
          <div class="price-update-control">
            <input
              type="number"
              class="room-price-input"
              data-price-input="${id}"
              data-price-type="Non-AC"
              min="0.01"
              max="1000000"
              step="0.01"
              value="${escapeHTML(nonAcPrice)}"
              placeholder="Non-AC Price"
              aria-label="Non-AC price for room ${escapeHTML(room.room_number)}"
            >
            <button
              type="button"
              class="secondary-btn update-room-price"
              data-update-price="${id}"
              data-price-type="Non-AC"
            >Save</button>
          </div>
        </td>

        <td>
          <span class="badge">${escapeHTML(roomStatus)}</span>
        </td>
      </tr>
    `;
  }).join("");
}

$("roomTypeFilter")?.addEventListener("change", renderRooms);



async function updateRoomPrice(roomId, acType) {
  const input = document.querySelector(
    `[data-price-input="${roomId}"][data-price-type="${acType}"]`
  );

  if (!input) return;

  const price = Number(input.value);

  if (!Number.isFinite(price) || price <= 0 || price > 1000000) {
    showMessage(
      "roomsMessage",
      "Enter a valid price greater than 0 and up to ₹10,00,000.",
      "error"
    );
    input.focus();
    return;
  }

  try {
    await patchJson(`${API_BASE}/rooms/${roomId}/price`, {
      acType,
      price
    });

    showMessage(
      "roomsMessage",
      `${acType} price updated for Room ${roomId}.`,
      "success"
    );

    await loadRooms();
  } catch (error) {
    showMessage("roomsMessage", error.message, "error");
  }
}

$("roomsTable")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-update-price]");
  if (!button) return;

  updateRoomPrice(
    button.dataset.updatePrice,
    button.dataset.priceType
  );
});

    // =====================================================
  // BULK ROOM PRICE UPDATE
  // =====================================================

  
  // =====================================================
  // BULK ROOM PRICE UPDATE MODAL
  // =====================================================

  const bulkPriceModal = $("bulkPriceModal");

  // Open popup
  $("openBulkPriceModal")?.addEventListener("click", () => {
    if (!bulkPriceModal) return;

    clearMessage("bulkPriceMessage");
    bulkPriceModal.showModal();
  });

  // Close popup
  function closeBulkPriceModal() {
    if (!bulkPriceModal) return;

    bulkPriceModal.close();
    clearMessage("bulkPriceMessage");
  }

  $("closeBulkPriceModal")?.addEventListener(
    "click",
    closeBulkPriceModal
  );

  $("cancelBulkPriceModal")?.addEventListener(
    "click",
    closeBulkPriceModal
  );

  // Close popup when clicking outside
  bulkPriceModal?.addEventListener("click", (event) => {
    if (event.target === bulkPriceModal) {
      closeBulkPriceModal();
    }
  });

  // Bulk update prices
  async function bulkUpdateRoomPrices() {
    const roomType = $("bulkRoomType")?.value || "all";
    const acType = $("bulkAcType")?.value || "all";
    const price = Number($("bulkPrice")?.value);
    const button = $("bulkUpdatePriceBtn");

    clearMessage("bulkPriceMessage");

    if (!Number.isFinite(price) || price <= 0 || price > 1000000) {
      showMessage(
        "bulkPriceMessage",
        "Enter a valid price greater than 0 and up to ₹10,00,000.",
        "error"
      );

      $("bulkPrice")?.focus();
      return;
    }

    const roomLabel = roomType === "all" ? "All Room Types" : roomType;
    const acLabel = acType === "all" ? "All AC Types" : acType;

    const confirmed = window.confirm(
      `Are you sure you want to update the price to ₹${price} per night?\n\n` +
      `Room Type: ${roomLabel}\n` +
      `AC Type: ${acLabel}\n\n` +
      `This will update all matching rooms.`
    );

    if (!confirmed) return;

    if (button) {
      button.disabled = true;
      button.textContent = "Updating Prices...";
    }

    try {
      const result = await patchJson(
        `${API_BASE}/admin/rooms/bulk-price`,
        { roomType, acType, price }
      );

      await loadRooms();

      $("bulkPrice").value = "";

      closeBulkPriceModal();

      showMessage(
        "roomsMessage",
        result.message || "Room prices updated successfully.",
        "success"
      );

    } catch (error) {
      showMessage(
        "bulkPriceMessage",
        error.message || "Could not update room prices.",
        "error"
      );

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "Update Selected Room Prices";
      }
    }
  }

  $("bulkUpdatePriceBtn")?.addEventListener(
    "click",
    bulkUpdateRoomPrices
  );


  $("refreshRooms")?.addEventListener("click", loadRooms);

  // =====================================================
  // PHOTO GALLERY
  // =====================================================
  function createImage(photo, pending = false) {
    const wrapper = document.createElement("article");
    wrapper.className = "photo-card";

    const image = document.createElement("img");
    const filename = typeof photo === "string"
      ? photo
      : photo.filename || photo.image || photo.file || photo.path || "";

    image.src = typeof photo === "object" && photo.url
      ? photo.url
      : filename.startsWith("/")
        ? filename
        : `/uploads/${encodeURIComponent(filename)}`;

    image.alt = typeof photo === "object"
      ? photo.alt || photo.title || "Holiday home photo"
      : "Holiday home photo";

    image.loading = "lazy";
    image.onerror = () => {
      image.alt = "Image could not be loaded";
    };

    wrapper.appendChild(image);

    if (typeof photo === "object" && photo.title) {
      const title = document.createElement("p");
      title.textContent = photo.title;
      wrapper.appendChild(title);
    }

    const actions = document.createElement("div");
    actions.className = "photo-actions";

    const photoName = String(filename);
    const encodedName = encodeURIComponent(photoName);

    if (pending) {
      const approve = document.createElement("button");
      approve.type = "button";
      approve.className = "primary-btn";
      approve.textContent = "Approve";
      approve.dataset.approvePhoto = photoName;
      actions.appendChild(approve);

      const reject = document.createElement("button");
      reject.type = "button";
      reject.className = "secondary-btn";
      reject.textContent = "Reject";
      reject.dataset.rejectPhoto = photoName;
      actions.appendChild(reject);
    } else {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "secondary-btn";
      remove.textContent = "Delete";
      remove.dataset.deletePhoto = photoName;
      actions.appendChild(remove);
    }

    wrapper.appendChild(actions);
    wrapper.dataset.photoName = encodedName;

    return wrapper;
  }

  function renderPhotoGrid(gridId, photos, pending = false) {
    const grid = $(gridId);
    if (!grid) return;

    grid.replaceChildren();

    if (!photos.length) {
      const empty = document.createElement("p");
      empty.textContent = pending
        ? "No photos awaiting approval."
        : "No published photos found.";
      grid.appendChild(empty);
      return;
    }

    photos.forEach((photo) => {
      grid.appendChild(createImage(photo, pending));
    });
  }

  async function loadPhotos() {
    const grid = $("photosGrid");
    if (grid) grid.innerHTML = "<p>Loading published photos...</p>";

    try {
      const data = await getJson(`${API_BASE}/photos`);
      state.photos = getArray(data, "photos");
      renderPhotoGrid("photosGrid", state.photos, false);
      updateCounts();
    } catch (error) {
      if (grid) grid.innerHTML = "<p>Unable to load published photos.</p>";
      showMessage("photosMessage", error.message, "error");
    }
  }

  
const publishedPhotosGrid = $("photosGrid");
const togglePublishedPhotos = $("togglePublishedPhotos");

function updatePublishedPhotosView() {
  if (!publishedPhotosGrid || !togglePublishedPhotos) return;

  const showAll = publishedPhotosGrid.classList.contains("show-all");

  togglePublishedPhotos.textContent = showAll
    ? "Show Less"
    : "View All Photos";

  togglePublishedPhotos.setAttribute("aria-expanded", String(showAll));

  const count = $("publishedPhotosCount");
  if (count) {
    count.textContent = `${state.photos.length} published photo(s)`;
  }

  togglePublishedPhotos.hidden = state.photos.length <= 6;
}

togglePublishedPhotos?.addEventListener("click", () => {
  publishedPhotosGrid?.classList.toggle("show-all");
  updatePublishedPhotosView();
});


  async function loadPendingPhotos() {
    const grid = $("pendingPhotosGrid");
    if (grid) grid.innerHTML = "<p>Loading pending photos...</p>";

    try {
      const data = await getJson(`${API_BASE}/admin/photos/pending`);
      state.pendingPhotos = getArray(data, "photos");
      renderPhotoGrid("pendingPhotosGrid", state.pendingPhotos, true);
    } catch (error) {
      if (grid) grid.innerHTML = "<p>Unable to load pending photos.</p>";
      showMessage("pendingPhotosMessage", error.message, "error");
    }
  }

  async function uploadPhotos() {
    const input = $("photoFiles");
    if (!input || !input.files || !input.files.length) {
      showMessage("photosMessage", "Select one or more photos first.", "error");
      return;
    }

    const files = Array.from(input.files);

    if (files.length > 12) {
      showMessage("photosMessage", "You can upload a maximum of 12 photos at once.", "error");
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        showMessage("photosMessage", "Only JPG, PNG and WebP images are allowed.", "error");
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        showMessage("photosMessage", `${file.name} exceeds the 5 MB limit.`, "error");
        return;
      }
    }

    const formData = new FormData();
    files.forEach((file) => formData.append("photos", file));

    const button = $("uploadBtn");
    if (button) {
      button.disabled = true;
      button.textContent = "Uploading...";
    }

    try {
      await apiRequest(`${API_BASE}/photos`, {
  method: "POST",
  body: formData
});

      input.value = "";
      showMessage(
        "photosMessage",
        "Photos uploaded. Refresh pending approval to review them.",
        "success"
      );

      await loadPendingPhotos();
    } catch (error) {
      showMessage("photosMessage", error.message, "error");
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "Upload Photos";
      }
    }
  }

  async function approvePhoto(filename) {
    if (!confirm(`Approve photo "${filename}"?`)) return;

    try {
      await postJson(
        `${API_BASE}/admin/photos/pending/${encodeURIComponent(filename)}/approve`,
        {}
      );

      showMessage("pendingPhotosMessage", "Photo approved.", "success");
      await Promise.all([loadPendingPhotos(), loadPhotos()]);
    } catch (error) {
      showMessage("pendingPhotosMessage", error.message, "error");
    }
  }

  async function rejectPhoto(filename) {
    if (!confirm(`Reject and remove photo "${filename}"?`)) return;

    try {
      await deleteRequest(
        `${API_BASE}/admin/photos/pending/${encodeURIComponent(filename)}`
      );

      showMessage("pendingPhotosMessage", "Photo rejected.", "success");
      await loadPendingPhotos();
    } catch (error) {
      showMessage("pendingPhotosMessage", error.message, "error");
    }
  }

  async function deletePhoto(filename) {
  if (!filename) {
    showMessage("photosMessage", "Photo filename is missing.", "error");
    return;
  }

  if (!confirm(`Delete published photo "${filename}"?`)) return;

  try {
    await deleteRequest(
      `${API_BASE}/photos/${encodeURIComponent(filename)}`
    );

    showMessage("photosMessage", "Photo deleted successfully.", "success");
    await loadPhotos();

  } catch (error) {
    showMessage("photosMessage", error.message, "error");
  }
}

  $("uploadBtn")?.addEventListener("click", uploadPhotos);
  $("refreshPhotos")?.addEventListener("click", loadPhotos);
  $("refreshPendingPhotos")?.addEventListener("click", loadPendingPhotos);

  $("pendingPhotosGrid")?.addEventListener("click", (event) => {
    const approve = event.target.closest("[data-approve-photo]");
    const reject = event.target.closest("[data-reject-photo]");

    if (approve) approvePhoto(approve.dataset.approvePhoto);
    if (reject) rejectPhoto(reject.dataset.rejectPhoto);
  });

  $("photosGrid")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete-photo]");
    if (button) deletePhoto(button.dataset.deletePhoto);
  });

  // =====================================================
  // GUEST REVIEWS
  // =====================================================
  async function loadReviews() {
    try {
      const data = await getJson(`${API_BASE}/reviews`);
      state.reviews = getArray(data, "reviews");
      updateCounts();
    } catch (error) {
      console.error("Unable to load reviews:", error.message);
    }
  }

  // =====================================================
  // BOOKING SEARCH AND FILTER
  // =====================================================
  function getSelectedBookingFilter() {
    return String($("bookingFilter")?.value || "all").toLowerCase();
  }

  function getBookingSearchText() {
    return String($("bookingSearch")?.value || "").trim().toLowerCase();
  }

  function getVisibleBookings() {
    const filter = getSelectedBookingFilter();
    const search = getBookingSearchText();

    return state.bookings.filter((booking) => {
      const status = String(booking.booking_status || "Pending").toLowerCase();

      const matchesFilter =
        filter === "all" ||
        status === filter ||
        (filter === "cancelled" && ["cancelled", "canceled"].includes(status));

      const searchableText = [
        booking.booking_id,
        booking.customer_id,
        booking.first_name,
        booking.middle_name,
        booking.last_name,
        getGuestName(booking),
        booking.phone,
        booking.email,
        booking.address,
        booking.room_number,
        booking.room_id,
        booking.room_type,
        booking.booking_ac_type,
        booking.check_in_date,
        booking.check_out_date,
        booking.booking_status
      ].join(" ").toLowerCase();

      return matchesFilter && searchableText.includes(search);
    });
  }

  
async function loadBookings() {
  const tbody = $("bookingsTable");
  if (!tbody) return;

  tbody.innerHTML =
    '<tr><td colspan="12">Loading booking requests...</td></tr>';

  clearMessage("bookingsMessage");

  try {
    const data = await getJson(`${API_BASE}/admin/bookings`);
    console.log("Bookings API Response:", data);
console.log("Bookings Array:", getArray(data, "bookings"));

    // Correctly store booking records
    state.bookings = getArray(data, "bookings");

    // Render booking table
    renderBookings();

    // Update dashboard statistics
    updateCounts();

    // Refresh room availability using current bookings
    renderRoomStatus();

  } catch (error) {
    console.error("Unable to load bookings:", error);

    tbody.innerHTML =
      '<tr><td colspan="12">Unable to load bookings.</td></tr>';

    showMessage(
      "bookingsMessage",
      error.message,
      "error"
    );
  }
}


function updateBookingSelectionUI() {
  const selectedCount = state.selectedBookingIds.size;
  const countElement = $("selectedBookingCount");
  const deleteButton = $("deleteSelectedBookings");
  const selectAll = $("selectAllBookings");

  const visibleCheckboxes = document.querySelectorAll(
    "#bookingsTable [data-booking-select]"
  );

  if (countElement) {
    countElement.textContent =
      `${selectedCount} booking(s) selected`;
  }

  if (deleteButton) {
    deleteButton.disabled = selectedCount === 0;
  }

  if (selectAll) {
    const total = visibleCheckboxes.length;
    const checked = Array.from(visibleCheckboxes)
      .filter((checkbox) => checkbox.checked).length;

    selectAll.checked = total > 0 && checked === total;
    selectAll.indeterminate = checked > 0 && checked < total;
  }
}

function renderBookings() {
  const tbody = $("bookingsTable");
  if (!tbody) return;

  const bookings = getVisibleBookings();

  if (!bookings.length) {
    tbody.innerHTML =
      '<tr><td colspan="13">No bookings match your search or filter.</td></tr>';

    updateBookingSelectionUI();
    return;
  }

  tbody.innerHTML = bookings.map((booking) => {
    const id = Number(booking.booking_id);
    const status = normalizedStatus(booking.booking_status);
    const roomId = Number(booking.room_id);
    const isSelected = state.selectedBookingIds.has(id);

    return `
      <tr data-booking-id="${id}" title="Double-click to edit booking status">

        <td>
          <input
            type="checkbox"
            data-booking-select="${id}"
            aria-label="Select booking ${id}"
            ${isSelected ? "checked" : ""}
          >
        </td>

        <td><strong>#${id}</strong></td>

        <td>${escapeHTML(getGuestName(booking))}</td>

        <td>${escapeHTML(booking.phone || "—")}</td>

        <td>${escapeHTML(booking.room_number || roomId || "—")}</td>

        <td>${escapeHTML(normalizeRoomType(booking.room_type) || "—")}</td>

        <td>${escapeHTML(
          normalizeAcType(booking.booking_ac_type) ||
          "Not available (Old Booking)"
        )}</td>

        <td>${escapeHTML(formatDate(booking.check_in_date))}</td>

        <td>${escapeHTML(formatDate(booking.check_out_date))}</td>

        <td>${escapeHTML(booking.guests ?? "—")}</td>

        <td>
          <span class="badge ${statusClass(status)}">
            ${escapeHTML(status)}
          </span>
        </td>

        <td>${formatPrice(getBookingCharge(booking))}</td>

        <td>
          <div class="booking-action-buttons">
            ${
              status === "Confirmed"
                ? `
                  <button
                    type="button"
                    class="secondary-btn"
                    data-download-invoice="${id}"
                    title="Download PDF Invoice"
                  >Download Invoice</button>
                `
                : ""
            }

            <button
              type="button"
              class="delete-booking-btn"
              data-delete-booking="${id}"
              aria-label="Delete booking ${id}"
              title="Delete booking"
            >×</button>
          </div>
        </td>


      </tr>
    `;
  }).join("");

  updateBookingSelectionUI();
}

  // $("bookingFilter")?.addEventListener("change", renderBookings);
  // $("bookingSearch")?.addEventListener("input", renderBookings);
  // $("refreshBookings")?.addEventListener("click", loadBookings);

  $("bookingFilter")?.addEventListener("change", () => {
  state.selectedBookingIds.clear();

  if ($("selectAllBookings")) {
    $("selectAllBookings").checked = false;
    $("selectAllBookings").indeterminate = false;
  }

  renderBookings();
});

$("bookingSearch")?.addEventListener("input", () => {
  state.selectedBookingIds.clear();

  if ($("selectAllBookings")) {
    $("selectAllBookings").checked = false;
    $("selectAllBookings").indeterminate = false;
  }

  renderBookings();
});

$("refreshBookings")?.addEventListener("click", loadBookings);

// Select / deselect individual booking
$("bookingsTable")?.addEventListener("change", (event) => {
  const checkbox = event.target.closest("[data-booking-select]");
  if (!checkbox) return;

  const id = Number(checkbox.dataset.bookingSelect);

  if (checkbox.checked) {
    state.selectedBookingIds.add(id);
  } else {
    state.selectedBookingIds.delete(id);
  }

  updateBookingSelectionUI();
});

// Select all currently visible bookings
$("selectAllBookings")?.addEventListener("change", (event) => {
  const visibleBookings = getVisibleBookings();

  visibleBookings.forEach((booking) => {
    const id = Number(booking.booking_id);

    if (event.target.checked) {
      state.selectedBookingIds.add(id);
    } else {
      state.selectedBookingIds.delete(id);
    }
  });

  renderBookings();
});

  // =====================================================
  // EDIT BOOKING STATUS DIALOG
  // =====================================================
  function openBookingStatusEditor(booking) {
    const dialog = $("bookingEditDialog");

    if (!dialog) {
      showMessage(
        "bookingsMessage",
        "Booking status dialog was not found in the HTML.",
        "error"
      );
      return;
    }

    if ($("editBookingId")) {
      $("editBookingId").value = booking.booking_id;
    }

    if ($("editBookingStatus")) {
      $("editBookingStatus").value = normalizedStatus(booking.booking_status);
    }

    if ($("editBookingDetails")) {
      $("editBookingDetails").textContent =
        `Booking #${booking.booking_id} — ${getGuestName(booking)}`;
    }

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  $("bookingsTable")?.addEventListener("dblclick", (event) => {
    const row = event.target.closest("tr[data-booking-id]");
    if (!row) return;

    const booking = state.bookings.find(
      (item) => Number(item.booking_id) === Number(row.dataset.bookingId)
    );

    if (booking) openBookingStatusEditor(booking);
  });

  $("cancelBookingEdit")?.addEventListener("click", () => {
    $("bookingEditDialog")?.close();
  });

  $("bookingEditForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const id = Number($("editBookingId")?.value);
    const status = $("editBookingStatus")?.value;

    if (!id || !["Pending", "Confirmed"].includes(status)) {
      showMessage("bookingsMessage", "Select a valid booking status.", "error");
      return;
    }

    try {
      await patchJson(`${API_BASE}/admin/bookings/${id}/status`, {
        booking_status: status
      });

      $("bookingEditDialog")?.close();

      showMessage("bookingsMessage", "Booking status updated.", "success");
      await loadBookings();
    } catch (error) {
      showMessage("bookingsMessage", error.message, "error");
    }
  });

  // =====================================================
  // DELETE BOOKING
  // =====================================================
  async function deleteBooking(id) {
    if (!confirm(`Are you sure you want to delete booking #${id}?`)) return;

    try {
      await deleteRequest(`${API_BASE}/admin/bookings/${id}`);

      showMessage("bookingsMessage", `Booking #${id} deleted.`, "success");
      await loadBookings();
    } catch (error) {
      showMessage("bookingsMessage", error.message, "error");
    }
  }

  
  $("bookingsTable")?.addEventListener("click", (event) => {
    const invoiceButton = event.target.closest("[data-download-invoice]");

    if (invoiceButton) {
      event.stopPropagation();

      const bookingId = invoiceButton.dataset.downloadInvoice;

      window.open(
        `${API_BASE}/admin/bookings/${encodeURIComponent(bookingId)}/invoice.pdf`,
        "_blank"
      );

      return;
    }

    const button = event.target.closest("[data-delete-booking]");

    if (!button) return;

    event.stopPropagation();
    deleteBooking(button.dataset.deleteBooking);
  });


  // =====================================================
// BULK DELETE SELECTED BOOKINGS
// =====================================================

async function deleteSelectedBookings() {
  const bookingIds = Array.from(state.selectedBookingIds);

  if (bookingIds.length === 0) {
    showMessage(
      "bookingsMessage",
      "Please select at least one booking.",
      "error"
    );
    return;
  }

  const confirmed = window.confirm(
    `Are you sure you want to permanently delete ${bookingIds.length} selected booking(s)?\n\nThis action cannot be undone.`
  );

  if (!confirmed) return;

  const button = $("deleteSelectedBookings");

  if (button) {
    button.disabled = true;
    button.textContent = "Deleting...";
  }

  try {
    const result = await apiRequest(
      `${API_BASE}/admin/bookings/bulk-delete`,
      {
        method: "DELETE",
        body: JSON.stringify({ bookingIds })
      }
    );

    state.selectedBookingIds.clear();

    await loadBookings();

    showMessage(
      "bookingsMessage",
      result.message || "Selected bookings deleted successfully.",
      "success"
    );

  } catch (error) {
    showMessage(
      "bookingsMessage",
      error.message || "Unable to delete selected bookings.",
      "error"
    );

  } finally {
    if (button) {
      button.textContent = "Delete Selected";
      updateBookingSelectionUI();
    }
  }
}

$("deleteSelectedBookings")?.addEventListener(
  "click",
  deleteSelectedBookings
);

  // =====================================================
  // ADMIN DIRECT BOOKING
  // =====================================================
  function getDirectBookingFormData() {
    return {
      firstName: $("directFirstName")?.value.trim() || "",
      middleName: $("directMiddleName")?.value.trim() || "",
      lastName: $("directLastName")?.value.trim() || "",
      phone: $("directPhone")?.value.trim() || "",
      email: $("directEmail")?.value.trim() || "",
      address: $("directAddress")?.value.trim() || "",
      roomType: normalizeRoomType($("directRoomType")?.value),
      acType: normalizeAcType($("directAcType")?.value),
      checkIn: $("directCheckIn")?.value || "",
      checkOut: $("directCheckOut")?.value || "",
      guests: Number($("directGuests")?.value),
      roomCount: Number($("directRoomCount")?.value)
    };
  }

  function validateDirectBooking(data) {
    if (!data.firstName || !data.lastName) {
      return "Enter the guest's first name and last name.";
    }

    if (!data.phone) {
      return "Enter the guest's phone number.";
    }

    if (!data.checkIn || !data.checkOut) {
      return "Select both check-in and check-out dates.";
    }

    if (data.checkOut <= data.checkIn) {
      return "Check-out date must be after check-in date.";
    }

    if (!Object.hasOwn(ROOM_LIMITS, data.roomType)) {
      return "Select a valid room type.";
    }

    if (!["AC", "Non-AC"].includes(data.acType)) {
      return "Select a valid AC type.";
    }

    if (
      !Number.isInteger(data.roomCount) ||
      data.roomCount < 1 ||
      data.roomCount > ROOM_LIMITS[data.roomType]
    ) {
      return `Select between 1 and ${ROOM_LIMITS[data.roomType]} rooms for ${data.roomType}.`;
    }

    if (
      !Number.isInteger(data.guests) ||
      data.guests < 1 ||
      data.guests > data.roomCount * GUESTS_PER_ROOM
    ) {
      return `Guests must be between 1 and ${data.roomCount * GUESTS_PER_ROOM} for the selected room count.`;
    }

    return "";
  }

  async function createDirectBooking(event) {
    event.preventDefault();

    clearMessage("directBookingMessage");

    const form = $("directBookingForm");
    if (form && !form.reportValidity()) return;

    const data = getDirectBookingFormData();
    const validationMessage = validateDirectBooking(data);

    if (validationMessage) {
      showMessage("directBookingMessage", validationMessage, "error");
      return;
    }

    const button = $("createDirectBooking");

    if (button) {
      button.disabled = true;
      button.textContent = "Creating booking...";
    }

    try {
      const result = await postJson(`${API_BASE}/admin/bookings`, data);

      showMessage(
        "directBookingMessage",
        result.message || "Direct booking created successfully.",
        "success"
      );

      form?.reset();

      if ($("directGuests")) $("directGuests").value = "1";
      if ($("directRoomCount")) $("directRoomCount").value = "1";

      await Promise.all([loadBookings(), loadRooms()]);
    } catch (error) {
      showMessage("directBookingMessage", error.message, "error");
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "Create Booking";
      }
    }
  }

  $("directBookingForm")?.addEventListener("submit", createDirectBooking);

  // Keep the guest limit in sync with the number of rooms.
  function updateGuestLimit() {
    const guestsInput = $("directGuests");
    const roomsInput = $("directRoomCount");

    if (!guestsInput || !roomsInput) return;

    const roomCount = Math.max(1, Number(roomsInput.value) || 1);
    guestsInput.max = String(roomCount * GUESTS_PER_ROOM);

    if (Number(guestsInput.value) > Number(guestsInput.max)) {
      guestsInput.value = guestsInput.max;
    }
  }

  $("directRoomCount")?.addEventListener("input", updateGuestLimit);

  $("directRoomType")?.addEventListener("change", () => {
    const type = normalizeRoomType($("directRoomType")?.value);
    const roomCount = $("directRoomCount");

    if (roomCount && ROOM_LIMITS[type]) {
      roomCount.max = String(ROOM_LIMITS[type]);

      if (Number(roomCount.value) > ROOM_LIMITS[type]) {
        roomCount.value = String(ROOM_LIMITS[type]);
      }
    }

    updateGuestLimit();
    

  });

  // Set minimum dates to today and keep checkout after check-in.
  function localDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function setupBookingDates() {
    const checkIn = $("directCheckIn");
    const checkOut = $("directCheckOut");

    if (!checkIn || !checkOut) return;

    const today = localDateString(new Date());

    checkIn.min = today;
    checkOut.min = checkIn.value || today;

    checkIn.addEventListener("change", () => {
      checkOut.min = checkIn.value || today;

      if (checkOut.value && checkOut.value <= checkIn.value) {
        checkOut.value = "";
      }
    });
  }
  
  // =====================================================
  // EMAIL CONFIGURATION
  // =====================================================

  async function testEmailConnection() {
    const button = $("testEmailBtn");
    const recipient = $("testEmailAddress")?.value.trim();
    const status = $("emailConnectionStatus");

    clearMessage("emailSettingsMessage");

    if (!recipient) {
      showMessage(
        "emailSettingsMessage",
        "Enter an email address for testing.",
        "error"
      );
      $("testEmailAddress")?.focus();
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      showMessage(
        "emailSettingsMessage",
        "Enter a valid email address.",
        "error"
      );
      return;
    }

    if (button) {
      button.disabled = true;
      button.textContent = "Testing...";
    }

    if (status) {
      status.textContent = "Checking SMTP connection...";
    }

    try {
      const result = await postJson(
        `${API_BASE}/admin/test-email`,
        { to: recipient }
      );

      if (status) {
        status.textContent = "SMTP connection successful.";
      }

      showMessage(
        "emailSettingsMessage",
        result.message || "Test email sent successfully.",
        "success"
      );

    } catch (error) {
      if (status) {
        status.textContent = "SMTP connection failed.";
      }

      showMessage(
        "emailSettingsMessage",
        error.message,
        "error"
      );

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "Test Email Connection";
      }
    }
  }

  $("testEmailBtn")?.addEventListener(
    "click",
    testEmailConnection
  );


  // =====================================================
  // LOGOUT
  // =====================================================
  async function logout() {
    const button = $("logoutBtn");

    if (button) {
      button.disabled = true;
      button.textContent = "Logging out...";
    }

    try {
      await postJson(`${API_BASE}/admin/logout`, {});
      window.location.href = "/admin/login.html";
    } catch (error) {
      showMessage("bookingsMessage", error.message, "error");

      if (button) {
        button.disabled = false;
        button.textContent = "Logout ↗";
      }
    }
  }

  $("logoutBtn")?.addEventListener("click", logout);

  // =====================================================
  // NAVIGATION ACTIVE STATE
  // =====================================================
  const navLinks = document.querySelectorAll(".nav-link[href^='#']");

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.forEach((item) => item.classList.remove("active"));
      link.classList.add("active");
    });
  });

  if ("IntersectionObserver" in window) {
    const sections = document.querySelectorAll(
      "main section[id], main section.panel[id]"
    );

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;

        navLinks.forEach((link) => {
          link.classList.toggle(
            "active",
            link.getAttribute("href") === `#${entry.target.id}`
          );
        });
      });
    }, {
      rootMargin: "-20% 0px -65% 0px"
    });

    sections.forEach((section) => observer.observe(section));
  }

  // =====================================================
  // INITIAL LOAD
  // =====================================================
  setupBookingDates();
  updateGuestLimit();
  setupCheckoutNotifications();

  loadRooms();
  loadPhotos();
  loadPendingPhotos();
  loadReviews();
  loadBookings();
});
