
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const root = document.getElementById("gajanan-chatbot");
  if (!root) return;

  // =========================================
  // CONFIGURATION
  // =========================================

  const API = "/api";
  const WHATSAPP = "919422124838";
  const MAX_GUESTS_PER_ROOM = 4;

  const ROOM_LIMITS = {
    "Cottage": 9,
    "Deluxe": 4,
    "Premium Deluxe": 4
  };

  const BOOKING_URL = "/#bookingForm";
  const GALLERY_URL = "/gallery.html";
  const REVIEWS_URL = "/reviews.html";

  let language = "en";
  let flow = null;
  let flowData = {};
  let isProcessing = false;

  // =========================================
  // TRANSLATIONS
  // =========================================

  const translations = {
    en: {
      welcome: "Welcome to Gajanan Holiday Home! 🌴\nHow can I help you today?",
      choose: "Please select your preferred language:",
      input: "Type your message...",
      online: "Online • Here to help",
      greeting: "Hello! Welcome to Gajanan Holiday Home. How can I help you?",
      languageChanged: "Language changed successfully.",

      rooms: "We offer Cottage, Deluxe and Premium Deluxe rooms. Each room accommodates up to 4 guests.",
      rates: "Current room prices:",
      noRates: "The selected room price is currently unavailable. Please contact us.",
      perDay: "/ room / day",
      rateNote: "All prices are per room, per day and are fetched directly from our room inventory.",

      availability: "Let's check room availability. Select your check-in date.",
      checkout: "Select your check-out date.",
      dateHint: "Date format: DD-MM-YYYY",
      invalidDate: "Please select a valid date. Check-out must be after check-in, and past dates are not allowed.",

      roomType: "Which room category would you prefer?",
      acType: "Would you prefer AC or Non-AC?",
      roomCount: "How many rooms do you need?",
      guests: "How many guests will be staying?",
      checking: "Checking live room availability...",

      available: "Good news! Your selected rooms are available.",
      unavailable: "Sorry, the requested rooms are not available for these dates.",
      error: "Sorry, I couldn't check availability. Please try again or contact us on WhatsApp.",

      book: "You can submit a booking request through our website. Your request remains Pending until the hotel confirms it.",
      bookingLink: "Open Booking Form",
      whatsapp: "Chat on WhatsApp",
      contact: "You can contact our team on WhatsApp.",
      gallery: "Explore Gallery",
      reviews: "Read Guest Reviews",
      restart: "Start Again",

      invalidRoom: "Please select Cottage, Deluxe or Premium Deluxe.",
      invalidAc: "Please select AC or Non-AC.",
      invalidCount: "Please select a valid number of rooms.",
      invalidGuests: "Please enter a valid number of guests.",

      unknown: "Sorry, I didn't understand that. You can ask me about rooms, prices, availability, booking, gallery or contact.",
      selectDate: "Please select a date using the calendar.",

      checkIn: "Check-in",
      checkOut: "Check-out",
      confirmDate: "Confirm Date"
    },

    mr: {
      welcome: "Gajanan Holiday Home मध्ये तुमचे स्वागत आहे! 🌴\nमी तुम्हाला कशी मदत करू?",
      choose: "कृपया तुमची भाषा निवडा:",
      input: "तुमचा संदेश लिहा...",
      online: "ऑनलाइन • मदतीसाठी उपलब्ध",
      greeting: "नमस्कार! Gajanan Holiday Home मध्ये तुमचे स्वागत आहे. मी तुम्हाला कशी मदत करू?",
      languageChanged: "भाषा बदलली आहे.",

      rooms: "आमच्याकडे Cottage, Deluxe आणि Premium Deluxe अशा तीन प्रकारच्या खोल्या आहेत. प्रत्येक खोलीत जास्तीत जास्त 4 पाहुणे राहू शकतात.",
      rates: "तुम्ही निवडलेल्या रूमचा सध्याचा दर:",
      noRates: "निवडलेल्या रूमचा दर सध्या उपलब्ध नाही. कृपया आमच्याशी संपर्क साधा.",
      perDay: "/ रूम / दिवस",
      rateNote: "सर्व दर प्रति रूम, प्रति दिवस आहेत. हे दर थेट Room Inventory मधून घेतले जातात.",

      availability: "चला, रूमची उपलब्धता तपासूया. कृपया Check-in तारीख निवडा.",
      checkout: "कृपया Check-out तारीख निवडा.",
      dateHint: "तारीख DD-MM-YYYY या format मध्ये असेल.",
      invalidDate: "कृपया योग्य तारीख निवडा. Check-out तारीख Check-in नंतरची असावी. मागील तारीख निवडता येणार नाही.",

      roomType: "तुम्हाला कोणती रूम हवी आहे?",
      acType: "तुम्हाला AC की Non-AC रूम हवी आहे?",
      roomCount: "तुम्हाला किती रूम हव्या आहेत?",
      guests: "एकूण किती पाहुणे राहणार आहेत?",
      checking: "रूमची उपलब्धता तपासत आहे...",

      available: "छान! तुम्ही निवडलेल्या तारखांसाठी रूम उपलब्ध आहेत.",
      unavailable: "माफ करा, त्या तारखांसाठी आवश्यक रूम उपलब्ध नाहीत.",
      error: "सध्या availability तपासता येत नाही. कृपया पुन्हा प्रयत्न करा किंवा WhatsApp वर संपर्क साधा.",

      book: "तुम्ही वेबसाइटवरील booking form मधून booking request पाठवू शकता. हॉटेलकडून confirmation मिळेपर्यंत request Pending राहील.",
      bookingLink: "Booking Form उघडा",
      whatsapp: "WhatsApp वर संपर्क करा",
      contact: "आमच्या टीमशी WhatsApp वर संपर्क साधू शकता.",
      gallery: "फोटो गॅलरी पहा",
      reviews: "Guest Reviews पहा",
      restart: "पुन्हा सुरू करा",

      invalidRoom: "कृपया Cottage, Deluxe किंवा Premium Deluxe निवडा.",
      invalidAc: "कृपया AC किंवा Non-AC निवडा.",
      invalidCount: "कृपया रूमची योग्य संख्या निवडा.",
      invalidGuests: "कृपया पाहुण्यांची योग्य संख्या लिहा.",

      unknown: "माफ करा, मला तुमचा प्रश्न समजला नाही. तुम्ही रूम, दर, availability, booking, gallery किंवा contact बद्दल विचारू शकता.",
      selectDate: "कृपया calendar मधून तारीख निवडा.",

      checkIn: "Check-in तारीख",
      checkOut: "Check-out तारीख",
      confirmDate: "तारीख निश्चित करा"
    },

    hi: {
      welcome: "Gajanan Holiday Home में आपका स्वागत है! 🌴\nमैं आपकी क्या मदद कर सकता हूँ?",
      choose: "कृपया अपनी भाषा चुनें:",
      input: "अपना संदेश लिखें...",
      online: "ऑनलाइन • मदद के लिए उपलब्ध",
      greeting: "नमस्ते! Gajanan Holiday Home में आपका स्वागत है। मैं आपकी क्या मदद कर सकता हूँ?",
      languageChanged: "भाषा बदल गई है।",

      rooms: "हमारे पास Cottage, Deluxe और Premium Deluxe कमरे हैं। प्रत्येक कमरे में अधिकतम 4 मेहमान रह सकते हैं।",
      rates: "आपके चुने हुए कमरे का मौजूदा रेट:",
      noRates: "चुने हुए कमरे का रेट अभी उपलब्ध नहीं है। कृपया संपर्क करें।",
      perDay: "/ कमरा / दिन",
      rateNote: "सभी रेट प्रति कमरा, प्रति दिन हैं। ये रेट सीधे Room Inventory से लिए जाते हैं।",

      availability: "आइए कमरे की उपलब्धता चेक करते हैं। कृपया Check-in तारीख चुनें।",
      checkout: "कृपया Check-out तारीख चुनें।",
      dateHint: "तारीख DD-MM-YYYY format में होगी।",
      invalidDate: "कृपया सही तारीख चुनें। Check-out तारीख Check-in के बाद होनी चाहिए। पुरानी तारीख नहीं चुन सकते।",

      roomType: "आपको कौन सा कमरा चाहिए?",
      acType: "आपको AC या Non-AC कमरा चाहिए?",
      roomCount: "आपको कितने कमरे चाहिए?",
      guests: "कुल कितने मेहमान रहेंगे?",
      checking: "कमरे की उपलब्धता चेक हो रही है...",

      available: "अच्छी खबर! आपकी चुनी हुई तारीखों के लिए कमरे उपलब्ध हैं।",
      unavailable: "माफ कीजिए, उन तारीखों के लिए आवश्यक कमरे उपलब्ध नहीं हैं।",
      error: "अभी availability चेक नहीं हो पा रही है। कृपया फिर कोशिश करें या WhatsApp पर संपर्क करें।",

      book: "आप हमारी वेबसाइट के booking form से request भेज सकते हैं। होटल की पुष्टि होने तक request Pending रहेगी।",
      bookingLink: "Booking Form खोलें",
      whatsapp: "WhatsApp पर संपर्क करें",
      contact: "आप WhatsApp पर हमारी टीम से संपर्क कर सकते हैं।",
      gallery: "Photo Gallery देखें",
      reviews: "Guest Reviews देखें",
      restart: "फिर से शुरू करें",

      invalidRoom: "कृपया Cottage, Deluxe या Premium Deluxe चुनें।",
      invalidAc: "कृपया AC या Non-AC चुनें।",
      invalidCount: "कृपया कमरों की सही संख्या चुनें।",
      invalidGuests: "कृपया मेहमानों की सही संख्या लिखें।",

      unknown: "माफ कीजिए, मैं आपका सवाल समझ नहीं पाया। आप कमरे, रेट, availability, booking, gallery या contact के बारे में पूछ सकते हैं।",
      selectDate: "कृपया calendar से तारीख चुनें।",

      checkIn: "Check-in तारीख",
      checkOut: "Check-out तारीख",
      confirmDate: "तारीख निश्चित करें"
    }
  };

  // =========================================
  // CHATBOT HTML
  // =========================================

  root.innerHTML = `
    <button class="chatbot-launcher"
      type="button"
      aria-label="Open chat"
      aria-expanded="false">
      <span class="chat-open-icon">💬</span>
      <span class="chat-close-icon">×</span>
    </button>

    <section class="chatbot-window"
      aria-label="Gajanan Holiday Home Chatbot"
      aria-hidden="true">

      <header class="chatbot-header">
        <div class="chatbot-avatar">🌴</div>

        <div class="chatbot-header-info">
          <h3>Gajanan Holiday Home</h3>
          <p>
            <span class="chatbot-online-dot"></span>
            <span class="chatbot-status"></span>
          </p>
        </div>

        <button class="chatbot-header-close"
          type="button"
          aria-label="Close chat">×</button>
      </header>

      <div class="chatbot-messages" aria-live="polite"></div>

      <form class="chatbot-input-area">
        <input class="chatbot-input"
          type="text"
          placeholder="Type your message..."
          maxlength="500"
          autocomplete="off"
          aria-label="Your message">

        <button class="chatbot-send"
          type="submit"
          aria-label="Send message">➤</button>
      </form>

      <div class="chatbot-footer">
        Gajanan Holiday Home • Tarkarli
      </div>
    </section>
  `;

  const launcher = root.querySelector(".chatbot-launcher");
  const windowBox = root.querySelector(".chatbot-window");
  const closeButton = root.querySelector(".chatbot-header-close");
  const messages = root.querySelector(".chatbot-messages");
  const form = root.querySelector(".chatbot-input-area");
  const input = root.querySelector(".chatbot-input");
  const sendButton = root.querySelector(".chatbot-send");
  const status = root.querySelector(".chatbot-status");

  // =========================================
  // COMMON HELPERS
  // =========================================

  function t(key) {
    return translations[language]?.[key] ||
      translations.en[key] ||
      key;
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      messages.scrollTop = messages.scrollHeight;
    });
  }

  function addMessage(text, sender = "bot") {
    const message = document.createElement("div");
    message.className = `chatbot-message ${sender}`;
    message.textContent = String(text);

    messages.appendChild(message);
    scrollToBottom();

    return message;
  }

  function addLink(text, href, external = false) {
    const wrapper = document.createElement("div");
    wrapper.className = "chatbot-message bot";

    const link = document.createElement("a");
    link.textContent = text;
    link.href = href;

    if (external) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }

    wrapper.appendChild(link);
    messages.appendChild(wrapper);
    scrollToBottom();
  }

  function setProcessingUI(disabled) {
    sendButton.disabled = disabled;
    input.disabled = disabled;
  }

  function addOptions(options) {
    const container = document.createElement("div");
    container.className = "chatbot-quick-options";

    options.forEach(option => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = option.label;

      button.addEventListener("click", async () => {
        if (isProcessing) return;

        isProcessing = true;
        setProcessingUI(true);

        try {
          await handleMessage(option.value);
        } catch (error) {
          console.error("Chatbot option error:", error);
          addMessage(t("error"));
        } finally {
          isProcessing = false;
          setProcessingUI(false);
        }
      });

      container.appendChild(button);
    });

    messages.appendChild(container);
    scrollToBottom();
  }

  function showTyping() {
    const typing = document.createElement("div");
    typing.className = "chatbot-typing";
    typing.textContent = "Typing";

    messages.appendChild(typing);
    scrollToBottom();

    return typing;
  }

  function removeTyping(element) {
    if (element?.parentNode) {
      element.remove();
    }
  }

  function updateLanguageUI() {
    status.textContent = t("online");
    input.placeholder = t("input");
  }

  function formatPrice(value) {
    return Number(value).toLocaleString("en-IN", {
      maximumFractionDigits: 2
    });
  }

  // =========================================
  // DATE HELPERS
  // =========================================

  function todayISO() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return "";

    const [year, month, day] = isoDate.split("-");
    return `${day}-${month}-${year}`;
  }

  function parseDate(value) {
    const text = String(value || "").trim();

    let year;
    let month;
    let day;

    const indian = text.match(/^(\d{2})[-/.](\d{2})[-/.](\d{4})$/);
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (indian) {
      day = indian[1];
      month = indian[2];
      year = indian[3];
    } else if (iso) {
      year = iso[1];
      month = iso[2];
      day = iso[3];
    } else {
      return null;
    }

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );

    if (
      date.getFullYear() !== Number(year) ||
      date.getMonth() !== Number(month) - 1 ||
      date.getDate() !== Number(day)
    ) {
      return null;
    }

    return `${year}-${month}-${day}`;
  }

  function isValidBookingDate(value, minDate = todayISO()) {
    const parsed = parseDate(value);

    if (!parsed) return false;
    return parsed >= minDate;
  }

  // =========================================
  // DATE PICKER
  // =========================================

  function addDatePicker(key, minDate = todayISO()) {
    const wrapper = document.createElement("div");
    wrapper.className = "chatbot-date-picker";

    const label = document.createElement("label");
    label.textContent = key === "checkIn" ? t("checkIn") : t("checkOut");

    const dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.min = minDate;
    dateInput.required = true;
    dateInput.setAttribute("aria-label", label.textContent);

    const hint = document.createElement("small");
    hint.textContent = t("dateHint");

    const confirm = document.createElement("button");
    confirm.type = "button";
    confirm.className = "chatbot-date-submit";
    confirm.textContent = t("confirmDate");

    confirm.addEventListener("click", () => {
      if (isProcessing) return;

      const selected = dateInput.value;

      if (!selected || !isValidBookingDate(selected, minDate)) {
        addMessage(t("invalidDate"));
        return;
      }

      if (key === "checkOut" && selected <= flowData.checkIn) {
        addMessage(t("invalidDate"));
        return;
      }

      addMessage(formatDisplayDate(selected), "user");

      if (key === "checkIn") {
        flowData.checkIn = selected;
        flow = "checkout";

        addMessage(t("checkout"));
        addDatePicker("checkOut", selected);
      } else {
        flowData.checkOut = selected;
        flow = "roomType";

        addMessage(t("roomType"));

        addOptions([
          { label: "🏡 Cottage", value: "Cottage" },
          { label: "🛏️ Deluxe", value: "Deluxe" },
          { label: "⭐ Premium Deluxe", value: "Premium Deluxe" }
        ]);
      }

      wrapper.remove();
    });

    wrapper.append(label, dateInput, hint, confirm);
    messages.appendChild(wrapper);
    scrollToBottom();
  }

  // =========================================
  // LANGUAGE
  // =========================================

  function detectLanguage(text) {
    if (/[\u0900-\u097F]/.test(text)) {
      if (/[ळण]/.test(text) ||
        /(आहे|मला|किती|पाहिजे|हवी|करायचं|करायचे)/.test(text)) {
        return "mr";
      }

      return "hi";
    }

    return language;
  }

  function showWelcome() {
    addMessage(t("welcome"));
    addMessage(t("choose"));

    addOptions([
      { label: "मराठी", value: "lang_mr" },
      { label: "हिन्दी", value: "lang_hi" },
      { label: "English", value: "lang_en" }
    ]);
  }

  function setLanguage(code) {
    language = code;
    updateLanguageUI();

    addMessage(t("languageChanged"));
    addMessage(t("greeting"));

    showMainOptions();
  }

  function showMainOptions() {
    addOptions([
      { label: "🏠 Rooms & Prices", value: "rooms" },
      { label: "📅 Check Availability", value: "availability" },
      { label: "📝 Booking", value: "booking" },
      { label: "📸 Gallery", value: "gallery" },
      { label: "⭐ Reviews", value: "reviews" },
      { label: "📞 Contact", value: "contact" }
    ]);
  }

  // =========================================
  // WHATSAPP
  // =========================================

  function openWhatsApp(customMessage = "") {
    const message = customMessage ||
      "Hello Gajanan Holiday Home, I need information about room booking.";

    const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`;

    addLink(t("whatsapp"), url, true);
  }

  function sendBookingToWhatsApp() {
    const message = [
      "Hello Gajanan Holiday Home!",
      "",
      "I want to enquire about room availability.",
      `Check-in: ${formatDisplayDate(flowData.checkIn)}`,
      `Check-out: ${formatDisplayDate(flowData.checkOut)}`,
      `Room: ${flowData.roomType}`,
      `AC Type: ${flowData.acType}`,
      `Daily room price: ${flowData.dailyRateText || "Please confirm"}`,
      `Rooms: ${flowData.roomCount}`,
      `Guests: ${flowData.guests || "Not specified"}`,
      "",
      "Please share booking details."
    ].join("\n");

    openWhatsApp(message);
  }

  // =========================================
  // ROOM NORMALIZATION
  // =========================================

  function normalizeRoom(value) {
    const text = String(value || "").toLowerCase().trim();

    if (
      text.includes("premium") ||
      text.includes("super deluxe") ||
      text.includes("superior")
    ) {
      return "Premium Deluxe";
    }

    if (
      text.includes("cottage") ||
      text.includes("normal") ||
      text.includes("standard")
    ) {
      return "Cottage";
    }

    if (text.includes("deluxe")) {
      return "Deluxe";
    }

    return "";
  }

  function normalizeAc(value) {
    const text = String(value || "").toLowerCase().trim();

    if (
      text.includes("non-ac") ||
      text.includes("non ac") ||
      text.includes("nonac") ||
      text.includes("without ac") ||
      text.includes("विना एसी") ||
      text.includes("बिना एसी")
    ) {
      return "Non-AC";
    }

    if (
      text === "ac" ||
      text === "yes" ||
      text.includes("with ac") ||
      text === "एसी"
    ) {
      return "AC";
    }

    return "";
  }

  // =========================================
  // FETCH LIVE ROOM INVENTORY
  // =========================================

  async function fetchRoomInventory() {
    const response = await fetch(`${API}/rooms`, {
      headers: {
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      throw new Error("Room API failed");
    }

    const payload = await response.json();

    const rooms = Array.isArray(payload)
      ? payload
      : Array.isArray(payload.rooms)
        ? payload.rooms
        : Array.isArray(payload.data)
          ? payload.data
          : [];

    return rooms;
  }

  // =========================================
  // SHOW SELECTED ROOM PRICE
  // =========================================

  async function showSelectedRoomPrice() {
    const typing = showTyping();

    try {
      const rooms = await fetchRoomInventory();

      const selectedRoom = flowData.roomType;
      const selectedAc = flowData.acType;

      const prices = rooms
        .filter(room => {
          const roomType = normalizeRoom(room.room_type);
          const acType = normalizeAc(room.ac_type);
          const price = Number(room.price_per_night);

          return (
            roomType === selectedRoom &&
            acType === selectedAc &&
            room.price_per_night !== null &&
            room.price_per_night !== "" &&
            Number.isFinite(price) &&
            price >= 0
          );
        })
        .map(room => Number(room.price_per_night));

      if (!prices.length) {
        flowData.dailyRateText = "Please confirm with hotel";

        addMessage(t("noRates"));
        return;
      }

      const min = Math.min(...prices);
      const max = Math.max(...prices);

      const priceText = min === max
        ? `₹${formatPrice(min)}`
        : `₹${formatPrice(min)} – ₹${formatPrice(max)}`;

      flowData.dailyRateText = `${priceText} ${t("perDay")}`;

      addMessage(t("rates"));

      const card = document.createElement("div");
      card.className = "chatbot-rate-card";

      const heading = document.createElement("h4");
      heading.textContent = `${selectedRoom} (${selectedAc})`;

      const price = document.createElement("strong");
      price.className = "chatbot-rate-price";
      price.textContent = flowData.dailyRateText;

      const row = document.createElement("div");
      row.className = "chatbot-rate-row";
      row.append(heading, price);

      card.appendChild(row);
      messages.appendChild(card);

      addMessage(t("rateNote"));
      scrollToBottom();

    } catch (error) {
      console.error("Selected room price error:", error);
      flowData.dailyRateText = "Please confirm with hotel";
      addMessage(t("noRates"));
    } finally {
      removeTyping(typing);
    }
  }

  // =========================================
  // SHOW ALL ROOM RATES
  // =========================================

  async function showRoomRates() {
    const typing = showTyping();

    try {
      const rooms = await fetchRoomInventory();

      const roomOrder = [
        "Cottage",
        "Deluxe",
        "Premium Deluxe"
      ];

      const acOrder = ["AC", "Non-AC"];

      const rates = {};

      roomOrder.forEach(type => {
        rates[type] = {
          "AC": [],
          "Non-AC": []
        };
      });

      rooms.forEach(room => {
        const type = normalizeRoom(room.room_type);
        const ac = normalizeAc(room.ac_type);
        const price = Number(room.price_per_night);

        if (
          !rates[type] ||
          !rates[type][ac] ||
          room.price_per_night === null ||
          room.price_per_night === "" ||
          !Number.isFinite(price) ||
          price < 0
        ) {
          return;
        }

        rates[type][ac].push(price);
      });

      const hasRates = roomOrder.some(type =>
        acOrder.some(ac => rates[type][ac].length > 0)
      );

      if (!hasRates) {
        addMessage(t("noRates"));
        return;
      }

      addMessage(t("rates"));

      const card = document.createElement("div");
      card.className = "chatbot-rate-card";

      roomOrder.forEach(type => {
        const availableTypes = acOrder.filter(
          ac => rates[type][ac].length > 0
        );

        if (!availableTypes.length) return;

        const section = document.createElement("div");
        section.className = "chatbot-rate-section";

        const heading = document.createElement("h4");
        heading.textContent = type;
        section.appendChild(heading);

        availableTypes.forEach(ac => {
          const prices = rates[type][ac];

          const min = Math.min(...prices);
          const max = Math.max(...prices);

          const priceText = min === max
            ? `₹${formatPrice(min)}`
            : `₹${formatPrice(min)} – ₹${formatPrice(max)}`;

          const row = document.createElement("div");
          row.className = "chatbot-rate-row";

          const roomLabel = document.createElement("span");
          roomLabel.className = "chatbot-rate-label";
          roomLabel.textContent = ac;

          const priceLabel = document.createElement("strong");
          priceLabel.className = "chatbot-rate-price";
          priceLabel.textContent = `${priceText} ${t("perDay")}`;

          row.append(roomLabel, priceLabel);
          section.appendChild(row);
        });

        card.appendChild(section);
      });

      messages.appendChild(card);
      addMessage(t("rateNote"));
      scrollToBottom();

    } catch (error) {
      console.error("Chatbot rates:", error);
      addMessage(t("noRates"));
    } finally {
      removeTyping(typing);
    }
  }

  // =========================================
  // BOOKING FLOW
  // =========================================

  function startAvailability() {
    flow = "checkin";
    flowData = {};

    addMessage(t("availability"));
    addDatePicker("checkIn");
  }

  // =========================================
  // LIVE AVAILABILITY
  // =========================================

  async function checkAvailability() {
    flow = "checking";

    const typing = showTyping();
    addMessage(t("checking"));

    const params = new URLSearchParams({
      checkIn: flowData.checkIn,
      checkOut: flowData.checkOut,
      roomType: flowData.roomType,
      acType: flowData.acType,
      roomCount: String(flowData.roomCount)
    });

    try {
      const response = await fetch(
        `${API}/availability?${params.toString()}`,
        {
          headers: {
            Accept: "application/json"
          }
        }
      );

      let result;

      try {
        result = await response.json();
      } catch {
        throw new Error("Invalid availability response");
      }

      if (!response.ok || !result.success) {
        addMessage(result.message || t("error"));
        openWhatsApp();
        return;
      }

      if (result.available) {
        addMessage(
          `${t("available")}\n\n` +
          `Check-in: ${formatDisplayDate(flowData.checkIn)}\n` +
          `Check-out: ${formatDisplayDate(flowData.checkOut)}\n` +
          `Room: ${flowData.roomType} (${flowData.acType})\n` +
          `Daily price: ${flowData.dailyRateText || "Please confirm"}\n` +
          `Rooms available: ${result.availableCount}`
        );

        addMessage(t("book"));
        addLink(t("bookingLink"), BOOKING_URL);

        addOptions([
          {
            label: "📲 Send enquiry on WhatsApp",
            value: "send_booking_whatsapp"
          },
          {
            label: "🔄 Start again",
            value: "restart"
          }
        ]);

      } else {
        addMessage(
          `${t("unavailable")}\n\n` +
          `Available rooms: ${result.availableCount ?? 0}`
        );

        addMessage(t("contact"));
        sendBookingToWhatsApp();
      }

    } catch (error) {
      console.error("Chatbot availability:", error);
      addMessage(t("error"));
      sendBookingToWhatsApp();

    } finally {
      removeTyping(typing);
      flow = null;
      showMainOptions();
    }
  }

  // =========================================
  // MESSAGE INTENT DETECTION
  // =========================================

  function includesAny(text, words) {
    return words.some(word => text.includes(word));
  }

  function detectIntent(text) {
    const lower = text.toLowerCase();

    // Check availability before generic room keywords
    if (includesAny(lower, [
      "availability",
      "available",
      "vacancy",
      "room availability",
      "check room",
      "उपलब्ध",
      "जागा आहे",
      "कमरा खाली"
    ])) {
      return "availability";
    }

    if (includesAny(lower, [
      "price",
      "prices",
      "rate",
      "rates",
      "room",
      "rooms",
      "किंमत",
      "दर",
      "रूम",
      "खोली",
      "कमरा",
      "रेट"
    ])) {
      return "rooms";
    }

    if (includesAny(lower, [
      "booking",
      "book",
      "reserve",
      "बुकिंग",
      "बुक",
      "आरक्षण"
    ])) {
      return "booking";
    }

    if (includesAny(lower, [
      "gallery",
      "photos",
      "images",
      "फोटो",
      "गॅलरी",
      "तस्वीर"
    ])) {
      return "gallery";
    }

    if (includesAny(lower, [
      "review",
      "reviews",
      "feedback",
      "रिव्ह्यू",
      "अभिप्राय",
      "समीक्षा"
    ])) {
      return "reviews";
    }

    if (includesAny(lower, [
      "contact",
      "phone",
      "whatsapp",
      "call",
      "संपर्क",
      "फोन",
      "कॉल"
    ])) {
      return "contact";
    }

    if (includesAny(lower, [
      "hello",
      "hi",
      "hey",
      "namaste",
      "नमस्कार",
      "नमस्ते",
      "हॅलो",
      "हाय"
    ])) {
      return "greeting";
    }

    return "unknown";
  }

  // =========================================
  // MAIN MESSAGE HANDLER
  // =========================================

  async function handleMessage(rawText) {
    const text = String(rawText || "").trim();

    if (!text) return;

    addMessage(text, "user");

    // Language buttons
    if (text === "lang_mr") return setLanguage("mr");
    if (text === "lang_hi") return setLanguage("hi");
    if (text === "lang_en") return setLanguage("en");

    if (!flow) {
      language = detectLanguage(text);
      updateLanguageUI();
    }

    const lower = text.toLowerCase();

    // Restart
    if (
      ["restart", "start again", "पुन्हा सुरू करा", "फिर से शुरू"].includes(lower)
    ) {
      flow = null;
      flowData = {};
      addMessage(t("greeting"));
      showMainOptions();
      return;
    }

    // WhatsApp action
    if (text === "send_booking_whatsapp") {
      sendBookingToWhatsApp();
      return;
    }

    // Date flow
    if (flow === "checkin" || flow === "checkout") {
      const date = parseDate(text);

      const minimum = flow === "checkin"
        ? todayISO()
        : flowData.checkIn;

      if (!date || !isValidBookingDate(date, minimum)) {
        addMessage(t("invalidDate"));
        return;
      }

      if (flow === "checkin") {
        flowData.checkIn = date;
        flow = "checkout";

        addMessage(t("checkout"));
        addDatePicker("checkOut", date);
      } else {
        flowData.checkOut = date;
        flow = "roomType";

        addMessage(t("roomType"));

        addOptions([
          { label: "🏡 Cottage", value: "Cottage" },
          { label: "🛏️ Deluxe", value: "Deluxe" },
          { label: "⭐ Premium Deluxe", value: "Premium Deluxe" }
        ]);
      }

      return;
    }

    // Room type selection
    if (flow === "roomType") {
      const room = normalizeRoom(text);

      if (!room) {
        addMessage(t("invalidRoom"));
        return;
      }

      flowData.roomType = room;
      flow = "acType";

      addMessage(t("acType"));

      addOptions([
        { label: "❄️ AC", value: "AC" },
        { label: "🌿 Non-AC", value: "Non-AC" }
      ]);

      return;
    }

    // AC type selection
    if (flow === "acType") {
      const ac = normalizeAc(text);

      if (!ac) {
        addMessage(t("invalidAc"));
        return;
      }

      flowData.acType = ac;

      // Fetch and show selected room price first
      await showSelectedRoomPrice();

      // Then ask room count
      flow = "roomCount";

      addMessage(t("roomCount"));

      const max = ROOM_LIMITS[flowData.roomType];

      addOptions(
        Array.from({ length: max }, (_, index) => ({
          label: `${index + 1} Room${index ? "s" : ""}`,
          value: String(index + 1)
        }))
      );

      return;
    }

    // Room count
    if (flow === "roomCount") {
      const count = Number(text);
      const max = ROOM_LIMITS[flowData.roomType];

      if (!Number.isInteger(count) || count < 1 || count > max) {
        addMessage(t("invalidCount"));
        return;
      }

      flowData.roomCount = count;
      flow = "guests";

      addMessage(t("guests"));

      const maxGuests = count * MAX_GUESTS_PER_ROOM;

      addOptions(
        Array.from({ length: maxGuests }, (_, index) => ({
          label: `${index + 1} Guest${index ? "s" : ""}`,
          value: String(index + 1)
        }))
      );

      return;
    }

    // Guest count
    if (flow === "guests") {
      const guests = Number(text);
      const maxGuests = flowData.roomCount * MAX_GUESTS_PER_ROOM;

      if (
        !Number.isInteger(guests) ||
        guests < 1 ||
        guests > maxGuests
      ) {
        addMessage(t("invalidGuests"));
        return;
      }

      flowData.guests = guests;

      await checkAvailability();
      return;
    }

    // Main menu intents
    const intent = detectIntent(text);

    switch (intent) {
      case "rooms":
        addMessage(t("rooms"));
        await showRoomRates();
        showMainOptions();
        return;

      case "availability":
        startAvailability();
        return;

      case "booking":
        addMessage(t("book"));
        addLink(t("bookingLink"), BOOKING_URL);
        openWhatsApp();
        return;

      case "gallery":
        addLink(t("gallery"), GALLERY_URL);
        return;

      case "reviews":
        addLink(t("reviews"), REVIEWS_URL);
        return;

      case "contact":
        addMessage(t("contact"));
        openWhatsApp();
        return;

      case "greeting":
        addMessage(t("greeting"));
        showMainOptions();
        return;

      default:
        addMessage(t("unknown"));
        showMainOptions();
    }
  }

  // =========================================
  // CHAT OPEN / CLOSE
  // =========================================

  function openChat() {
    windowBox.classList.add("open");
    windowBox.setAttribute("aria-hidden", "false");

    launcher.classList.add("active");
    launcher.setAttribute("aria-expanded", "true");

    if (!messages.children.length) {
      showWelcome();
    }

    input.focus();
  }

  function closeChat() {
    windowBox.classList.remove("open");
    windowBox.setAttribute("aria-hidden", "true");

    launcher.classList.remove("active");
    launcher.setAttribute("aria-expanded", "false");
  }

  launcher.addEventListener("click", () => {
    if (windowBox.classList.contains("open")) {
      closeChat();
    } else {
      openChat();
    }
  });

  closeButton.addEventListener("click", closeChat);

  document.addEventListener("keydown", event => {
    if (
      event.key === "Escape" &&
      windowBox.classList.contains("open")
    ) {
      closeChat();
    }
  });

  // =========================================
  // SEND MESSAGE
  // =========================================

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const value = input.value.trim();

    if (!value || isProcessing) return;

    input.value = "";

    isProcessing = true;
    setProcessingUI(true);

    try {
      await handleMessage(value);
    } catch (error) {
      console.error("Chatbot message error:", error);
      addMessage(t("error"));
    } finally {
      isProcessing = false;
      setProcessingUI(false);
      input.focus();
    }
  });

  // =========================================
  // INITIALIZATION
  // =========================================

  updateLanguageUI();
});
