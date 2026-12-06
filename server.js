"use strict";

const express = require("express");
const mysql = require("mysql2/promise");
const dotenv = require("dotenv");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const nodemailer = require("nodemailer");
const PDFDocument = require("pdfkit");

dotenv.config({ path: path.join(__dirname, ".env") });

// ==========================================
// GMAIL SMTP CONFIGURATION
// ==========================================

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: Number(process.env.SMTP_PORT || 587),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: (process.env.SMTP_PASS || "").replace(/\s/g, "")
  },
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 20000
});

const emailConfigured = Boolean(
  process.env.SMTP_USER &&
  process.env.SMTP_PASS &&
  process.env.ADMIN_EMAIL
);

async function sendEmail({
  to,
  subject,
  text,
  attachments = []
}) {
  if (!emailConfigured || !to) {
    console.warn(
      "Email skipped: SMTP is not configured or recipient missing."
    );
    return false;
  }

  try {
    await transporter.sendMail({
      from: `"Gajanan Holiday Home" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text,
      attachments
    });

    console.log("Email sent successfully:", to);
    return true;

  } catch (error) {
    console.error("Email sending failed:", error.message);
    return false;
  }
}

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// ==========================================
// WHATSAPP WEBHOOK
// ==========================================

app.get("/api/webhooks/whatsapp", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (
    mode === "subscribe" &&
    token === process.env.WHATSAPP_VERIFY_TOKEN
  ) {
    console.log("WhatsApp Webhook verified successfully!");
    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
});



app.post("/api/webhooks/whatsapp", (req, res) => {
  console.log("================================");
  console.log("WHATSAPP WEBHOOK POST RECEIVED");
  console.log("Payload:", JSON.stringify(req.body, null, 2));

  // Meta ला लगेच success response
  res.sendStatus(200);

  (async () => {
    try {
      const entries = req.body.entry || [];

      for (const entry of entries) {
        for (const change of entry.changes || []) {
          console.log("Webhook field:", change.field);

          if (change.field !== "messages") continue;

          const value = change.value || {};
          const messages = value.messages || [];

          for (const message of messages) {
            console.log("Message type:", message.type);

            if (message.type !== "text") continue;

            const recipient = message.from;
            const incomingText = message.text?.body || "";

            console.log("Incoming WhatsApp:", incomingText);
            console.log("From:", recipient);

            const response = await fetch(
              `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
                  "Content-Type": "application/json"
                },
                body: JSON.stringify({
                  messaging_product: "whatsapp",
                  recipient_type: "individual",
                  to: recipient,
                  type: "text",
                  text: {
                    body: "Welcome to Gajanan Holiday Home! 🌴\n\nThank you for contacting us. How can we help you?"
                  }
                })
              }
            );

            const result = await response.json();

            if (!response.ok) {
              console.error("WhatsApp Send Error:", result);
            } else {
              console.log("Automatic reply sent:", result);
            }
          }
        }
      }
    } catch (error) {
      console.error("WhatsApp Webhook Error:", error);
    }
  })();
});



app.use(session({
  secret: process.env.SESSION_SECRET || "change-this-secret-before-deployment",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 30 * 60 * 1000
  }
}));

const publicDir = path.join(__dirname, "public");
const uploadDir = path.join(__dirname, "uploads");
const pendingUploadDir = path.join(__dirname, "uploads-pending");
// Private PDF invoice storage
const invoiceDir = path.join(__dirname, "invoices");

fs.mkdirSync(invoiceDir, { recursive: true });

fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(pendingUploadDir, { recursive: true });


 // Protect the admin dashboard page before static middleware.
app.get("/admin/dashboard.html", (req, res) => {
  if (!req.session || !req.session.adminId) {
    return res.redirect("/admin/login.html");
  }

  return res.sendFile(
    path.join(publicDir, "admin", "dashboard.html")
  );
});
app.get("/employee/employees.html", (req, res) => {
  if (!req.session || !req.session.adminId) {
    return res.redirect("/admin/login.html");
  }

  res.sendFile(
    path.join(publicDir, "employee", "employees.html")
  );
});

app.use(express.static(publicDir));
app.use("/uploads", express.static(uploadDir));


const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "hotel_management",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true
});

// ==========================================
// PDF INVOICE GENERATOR
// ==========================================

function formatInvoiceDate(value) {
  if (!value) return "-";

  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function formatInvoiceAmount(value) {
  return Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}


async function createInvoicePdf(bookingId) {
  const [rows] = await pool.execute(`
    SELECT
      b.booking_id,
      b.customer_id,
      b.booking_status,
      b.check_in_date,
      b.check_out_date,
      b.guests,
      b.Day_charge,
      b.Full_day_charge,
      b.booking_ac_type,

      c.first_name,
      c.middle_name,
      c.last_name,
      c.email,
      c.phone,
      c.address,

      r.room_number,
      r.room_type

    FROM booking b
    LEFT JOIN customer c
      ON c.customer_id = b.customer_id
    LEFT JOIN rooms r
      ON r.room_id = b.room_id

    WHERE b.booking_id = ?
    LIMIT 1
  `, [bookingId]);

  if (!rows.length) {
    throw new Error("Booking not found for invoice.");
  }

  const booking = rows[0];

  if (booking.booking_status !== "Confirmed") {
    throw new Error("Invoice is available only for confirmed bookings.");
  }

  const nights = getNights(
    String(booking.check_in_date).slice(0, 10),
    String(booking.check_out_date).slice(0, 10)
  );

  const guestName = [
    booking.first_name,
    booking.middle_name,
    booking.last_name
  ].filter(Boolean).join(" ") || "Guest";

  const invoiceNumber =
    `GHH-${new Date().getFullYear()}-${String(booking.booking_id).padStart(6, "0")}`;

  const filePath = path.join(
    invoiceDir,
    `invoice-${booking.booking_id}.pdf`
  );

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: {
        top: 40,
        bottom: 40,
        left: 42,
        right: 42
      },
      bufferPages: true
    });

    const output = fs.createWriteStream(filePath);

    doc.on("error", reject);
    output.on("error", reject);
    output.on("finish", resolve);

    doc.pipe(output);

    // --------------------------------
    // THEME
    // --------------------------------

    const C = {
      teal: "#0D4B50",
      dark: "#17383A",
      green: "#168477",
      sand: "#F2E9D8",
      background: "#F7F8F6",
      white: "#FFFFFF",
      text: "#293638",
      muted: "#718080",
      border: "#E2E9E6",
      lightGreen: "#E7F3EE"
    };

    const pageWidth = 595.28;
    const left = 42;
    const right = pageWidth - 42;
    const contentWidth = right - left;

    function money(value) {
      return `Rs. ${formatInvoiceAmount(value)}`;
    }

    function drawSectionTitle(title, x, y) {
      doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .fillColor(C.teal)
        .text(title.toUpperCase(), x, y);

      doc
        .moveTo(x, y + 17)
        .lineTo(x + 22, y + 17)
        .lineWidth(2)
        .strokeColor(C.green)
        .stroke();

      return y + 30;
    }

    function drawInfoCard(title, items, x, y, width) {
      const innerX = x + 14;
      const innerWidth = width - 28;

      let currentY = y + 15;

      currentY = drawSectionTitle(
        title,
        innerX,
        currentY
      );

      items.forEach(item => {
        doc
          .font("Helvetica")
          .fontSize(7.5)
          .fillColor(C.muted)
          .text(item.label.toUpperCase(), innerX, currentY);

        currentY += 11;

        const value = String(item.value ?? "-");

        doc
          .font("Helvetica-Bold")
          .fontSize(9)
          .fillColor(C.text);

        const valueHeight = doc.heightOfString(
          value,
          {
            width: innerWidth,
            lineGap: 2
          }
        );

        doc.text(value, innerX, currentY, {
          width: innerWidth,
          lineGap: 2
        });

        currentY += valueHeight + 11;
      });

      const cardHeight = currentY - y + 3;

      doc
        .roundedRect(x, y, width, cardHeight, 9)
        .lineWidth(0.8)
        .strokeColor(C.border)
        .stroke();

      return y + cardHeight;
    }

    // --------------------------------
    // PAGE BACKGROUND
    // --------------------------------

    doc
      .rect(0, 0, pageWidth, 842)
      .fill(C.background);

    // --------------------------------
    // PREMIUM HEADER
    // --------------------------------

    doc
      .rect(0, 0, pageWidth, 165)
      .fill(C.teal);

    // Brand icon
    doc
      .circle(69, 55, 22)
      .fill(C.sand);

    doc
      .font("Helvetica-Bold")
      .fontSize(17)
      .fillColor(C.teal)
      .text("G", 59, 43, {
        width: 20,
        align: "center"
      });

    // Brand name
    doc
      .font("Helvetica-Bold")
      .fontSize(19)
      .fillColor(C.white)
      .text("GAJANAN", 102, 37);

    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor(C.sand)
      .text("HOLIDAY Stay HOME", 103, 61, {
        characterSpacing: 2
      });

    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#D8E7E3")
      .text("Tarkarli, Malvan, Sindhudurg, Maharashtra", 103, 81);

    // Invoice heading
    doc
      .font("Helvetica-Bold")
      .fontSize(23)
      .fillColor(C.white)
      .text("BOOKING INVOICE", left, 119);

    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(C.sand)
      .text("YOUR STAY, OUR PRIORITY", left, 148);

    // Confirmed badge
    doc
      .roundedRect(435, 119, 118, 25, 12)
      .fill("#D8EEE4");

    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor(C.teal)
      .text("CONFIRMED", 435, 127, {
        width: 118,
        align: "center"
      });

    // --------------------------------
    // INVOICE META
    // --------------------------------

    let y = 185;

    doc
      .roundedRect(left, y, contentWidth, 66, 9)
      .fill(C.white);

    doc
      .font("Helvetica")
      .fontSize(7.5)
      .fillColor(C.muted)
      .text("INVOICE NUMBER", left + 15, y + 13);

    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor(C.dark)
      .text(invoiceNumber, left + 15, y + 28);

    doc
      .font("Helvetica")
      .fontSize(7.5)
      .fillColor(C.muted)
      .text("BOOKING ID", left + 195, y + 13);

    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor(C.dark)
      .text(String(booking.booking_id), left + 195, y + 28);

    doc
      .font("Helvetica")
      .fontSize(7.5)
      .fillColor(C.muted)
      .text("INVOICE DATE", left + 350, y + 13);

    doc
      .font("Helvetica-Bold")
      .fontSize(9)
      .fillColor(C.dark)
      .text(
        formatInvoiceDate(new Date().toISOString().slice(0, 10)),
        left + 350,
        y + 28
      );

    // --------------------------------
    // CUSTOMER + BOOKING CARDS
    // --------------------------------

    y = 272;

    const cardGap = 13;
    const cardWidth = (contentWidth - cardGap) / 2;

    const customerBottom = drawInfoCard(
      "Customer Details",
      [
        {
          label: "Customer Name",
          value: guestName
        },
        {
          label: "Contact Number",
          value: booking.phone
        },
        {
          label: "Email Address",
          value: booking.email
        },
        {
          label: "Address",
          value: booking.address
        }
      ],
      left,
      y,
      cardWidth
    );

    const bookingBottom = drawInfoCard(
      "Booking Details",
      [
        {
          label: "Room Type",
          value: booking.room_type
        },
        {
          label: "Room Number",
          value: booking.room_number
        },
        {
          label: "Room Category",
          value: booking.booking_ac_type
        },
        {
          label: "Check-in",
          value: formatInvoiceDate(booking.check_in_date)
        },
        {
          label: "Check-out",
          value: formatInvoiceDate(booking.check_out_date)
        },
        {
          label: "Total Nights",
          value: `${nights} Night(s)`
        },
        {
          label: "Guests",
          value: booking.guests
        },
        {
          label: "Room Count",
          value: "1"
        }
      ],
      left + cardWidth + cardGap,
      y,
      cardWidth
    );

    y = Math.max(customerBottom, bookingBottom) + 22;

    // --------------------------------
    // AMOUNT SUMMARY
    // --------------------------------

    const amountHeight = 143;

    doc
      .roundedRect(left, y, contentWidth, amountHeight, 10)
      .fill(C.white);

    drawSectionTitle(
      "Amount Summary",
      left + 16,
      y + 15
    );

    // Rate per night
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor(C.muted)
      .text("Rate Per Night", left + 17, y + 61);

    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor(C.text)
      .text(money(booking.Day_charge), left + 330, y + 59, {
        width: 145,
        align: "right"
      });

    doc
      .moveTo(left + 16, y + 82)
      .lineTo(right - 16, y + 82)
      .lineWidth(0.7)
      .strokeColor(C.border)
      .stroke();

    // Total amount highlight
    doc
      .roundedRect(left + 12, y + 91, contentWidth - 24, 40, 7)
      .fill(C.lightGreen);

    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor(C.teal)
      .text("TOTAL AMOUNT", left + 23, y + 106);

    doc
      .font("Helvetica-Bold")
      .fontSize(16)
      .fillColor(C.teal)
      .text(
        money(booking.Full_day_charge),
        left + 285,
        y + 101,
        {
          width: 190,
          align: "right"
        }
      );

    y += amountHeight + 17;

    // --------------------------------
    // PAYMENT INFORMATION
    // --------------------------------

    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor(C.text)
      .text("BOOKING STATUS", left + 2, y);

    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor(C.green)
      .text("CONFIRMED", left + 112, y);

    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor(C.text)
      .text("PAYMENT STATUS", left + 280, y);

    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(C.muted)
      .text("Not recorded", left + 390, y);

    // --------------------------------
    // FOOTER
    // --------------------------------

    const footerY = 773;

    doc
      .moveTo(left, footerY)
      .lineTo(right, footerY)
      .lineWidth(1)
      .strokeColor(C.border)
      .stroke();

    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor(C.teal)
      .text(
        "Thank You for Choosing Gajanan Holiday Stay Home!",
        left,
        footerY + 15,
        {
          width: contentWidth,
          align: "center"
        }
      );

    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(C.muted)
      .text(
        "We look forward to welcoming you to beautiful Tarkarli.",
        left,
        footerY + 33,
        {
          width: contentWidth,
          align: "center"
        }
      );

    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor(C.muted)
      .text(
        "Gajanan Holiday Stay Home | Tarkarli, Sindhudurg, Maharashtra",
        left,
        footerY + 51,
        {
          width: contentWidth,
          align: "center"
        }
      );

    doc.end();
  });

  return {
    filePath,
    invoiceNumber,
    customerEmail: booking.email,
    customerName: guestName
  };
}



const allowedRoomTypes = [
  "Cottage",
  "Deluxe",
  "Premium Deluxe"
];

const allowedAcTypes = [
  "AC",
  "Non-AC"
];



const ROOM_LIMITS = {
  "Cottage": 9,
  "Deluxe": 4,
  "Premium Deluxe": 4
};

const allowedExtensions = new Set([
  ".jpg", ".jpeg", ".png", ".webp"
]);

const allowedMimeTypes = new Set([
  "image/jpeg", "image/png", "image/webp"
]);

// function normalizeRoomType(value) {
//   if (typeof value !== "string") return "";

//   const map = {
//     cottage: "Cottage",
//     "cottage room": "Cottage",

//     normal: "Cottage",
//     "normal room": "Cottage",
//     standard: "Cottage",
//     "standard room": "Cottage",

//     deluxe: "Deluxe",
//     "deluxe room": "Deluxe",

//     "super deluxe": "Super Deluxe",
//     "super deluxe room": "Super Deluxe",
//     superdeluxe: "Super Deluxe",

//     superior: "Super Deluxe",
//     "superior room": "Super Deluxe",
//     "family room": "Super Deluxe"
//   };

//   return map[value.trim().toLowerCase()] || value.trim();
// }



function normalizeRoomType(value) {
  if (typeof value !== "string") return "";

  const key = value.trim().toLowerCase();

  const roomMap = {
    "cottage": "Cottage",
    "cottage room": "Cottage",
    "normal": "Cottage",
    "normal room": "Cottage",
    "standard": "Cottage",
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

  return roomMap[key] || "";
}


function normalizeAcType(value) {
  if (typeof value !== "string") return "";

  const key = value.trim().toLowerCase();

  if (["ac", "a/c", "with ac", "ac room", "ac-room"].includes(key)) {
    return "AC";
  }

  if ([
    "non-ac", "non ac", "nonac", "non a/c",
    "non-a/c", "without ac", "non-ac room", "non ac room"
  ].includes(key)) {
    return "Non-AC";
  }

  return value.trim();
}

function getBookingValues(source = {}) {
  return {
    firstName: source.firstName ?? source.first_name,
    middleName: source.middleName ?? source.middle_name ?? "",
    lastName: source.lastName ?? source.last_name,
    email: source.email ?? "",
    phone: source.phone ?? "",
    address: source.address ?? "",
    checkIn: source.checkIn ?? source.check_in_date ?? source.checkInDate,
    checkOut: source.checkOut ?? source.check_out_date ?? source.checkOutDate,
    roomType: normalizeRoomType(source.roomType ?? source.room_type),
    acType: normalizeAcType(source.acType ?? source.ac_type),
    guests: Number(source.guests ?? source.guestCount ?? 1),
    roomCount: Number(source.roomCount ?? source.room_count ?? 1)
  };
}

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

function getLocalToday() {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("-");
}

function getNights(checkIn, checkOut) {
  return (
    Date.parse(`${checkOut}T00:00:00.000Z`) -
    Date.parse(`${checkIn}T00:00:00.000Z`)
  ) / 86400000;
}

function requireAdmin(req, res, next) {
  if (!req.session || !req.session.adminId) {
    return res.status(401).json({
      success: false,
      message: "Please log in as admin."
    });
  }

  next();
}
/* ==========================================
   ADMIN: DOWNLOAD BOOKING INVOICE PDF
========================================== */

app.get(
  "/api/admin/bookings/:id/invoice.pdf",
  requireAdmin,
  async (req, res) => {
    const bookingId = Number(req.params.id);

    if (!Number.isInteger(bookingId) || bookingId < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID."
      });
    }

    try {
      const [rows] = await pool.execute(
        `SELECT booking_status
         FROM booking
         WHERE booking_id = ?
         LIMIT 1`,
        [bookingId]
      );

      if (!rows.length) {
        return res.status(404).json({
          success: false,
          message: "Booking not found."
        });
      }

      if (rows[0].booking_status !== "Confirmed") {
        return res.status(400).json({
          success: false,
          message: "Invoice is available only for confirmed bookings."
        });
      }

      let filePath = path.join(
        invoiceDir,
        `invoice-${bookingId}.pdf`
      );

      // Generate invoice if PDF does not exist
      if (!fs.existsSync(filePath)) {
        const invoice = await createInvoicePdf(bookingId);
        filePath = invoice.filePath;
      }

      return res.download(
        filePath,
        `Gajanan-Holiday-Home-Invoice-${bookingId}.pdf`
      );

    } catch (error) {
      console.error("Invoice download error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not download invoice."
      });
    }
  }
);

function validateDates(checkIn, checkOut) {
  return isValidDate(checkIn) &&
    isValidDate(checkOut) &&
    checkIn >= getLocalToday() &&
    checkOut > checkIn;
}

function validateRoomSelection(roomType, acType) {
  return allowedRoomTypes.includes(roomType) &&
    allowedAcTypes.includes(acType);
}

// All booking statuses other than these block availability.
const bookingConflictSql = `
  SELECT 1
  FROM booking b
  WHERE b.room_id = r.room_id
    AND b.check_in_date < ?
    AND b.check_out_date > ?
  AND LOWER(TRIM(COALESCE(b.booking_status, ''))) NOT IN
  ('cancelled', 'canceled', 'rejected')
`;

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.json({
      success: true,
      message: "Server and database are connected."
    });
  } catch (error) {
    console.error("Health check:", error.message);

    res.status(500).json({
      success: false,
      message: "Database connection failed."
    });
  }
});

// ==========================================
// ADMIN LOGIN / LOGOUT
// ==========================================

app.post("/api/admin/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (
      typeof username !== "string" ||
      !username.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required."
      });
    }

    const [rows] = await pool.execute(
      `SELECT admin_id, username, password_hash
       FROM admin_users
       WHERE username = ?
       LIMIT 1`,
      [username.trim()]
    );

    if (
      !rows.length ||
      !(await bcrypt.compare(password, rows[0].password_hash))
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password."
      });
    }

    req.session.regenerate((error) => {
      if (error) {
        console.error("Session error:", error.message);

        return res.status(500).json({
          success: false,
          message: "Could not create admin session."
        });
      }

      req.session.adminId = rows[0].admin_id;
      req.session.adminUsername = rows[0].username;

      req.session.save((saveError) => {
        if (saveError) {
          return res.status(500).json({
            success: false,
            message: "Could not save admin session."
          });
        }

        res.json({
          success: true,
          message: "Admin login successful."
        });
      });
    });
  } catch (error) {
    console.error("Admin login:", error.message);

    res.status(500).json({
      success: false,
      message: "Admin login failed."
    });
  }
});

app.post("/api/admin/logout", requireAdmin, (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      return res.status(500).json({
        success: false,
        message: "Could not log out."
      });
    }

    res.clearCookie("connect.sid");

    res.json({
      success: true,
      message: "Logged out successfully."
    });
  });
});

// ==========================================
// ADMIN SMTP TEST EMAIL
// ==========================================

app.post("/api/admin/test-email", requireAdmin, async (req, res) => {
  try {
    if (!emailConfigured) {
      return res.status(400).json({
        success: false,
        message: "SMTP configuration is incomplete. Check your .env file."
      });
    }

    const recipient =
      typeof req.body.to === "string"
        ? req.body.to.trim()
        : process.env.ADMIN_EMAIL;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid recipient email address."
      });
    }

    await transporter.verify();

    const sent = await sendEmail({
      to: recipient,
      subject: "SMTP Test - Gajanan Holiday Home",
      text:
        "Hello,\n\n" +
        "Your Gmail SMTP configuration is working successfully.\n\n" +
        "Gajanan Holiday Home"
    });

    if (!sent) {
      return res.status(500).json({
        success: false,
        message: "SMTP connection worked, but test email could not be sent."
      });
    }

    res.json({
      success: true,
      message: `Test email sent successfully to ${recipient}.`
    });

  } catch (error) {
    console.error("SMTP test error:", error.message);

    res.status(500).json({
      success: false,
      message: "SMTP test failed. Check Gmail App Password and SMTP settings."
    });
  }
});
// ==========================================
// ROOMS AND PRICES
// ==========================================

app.get("/api/rooms", async (req, res) => {
  try {
    const [rooms] = await pool.query(`
  SELECT
    room_id,
    room_number,
    room_type,
    ac_type,
    price_per_night,
    ac_price,
    non_ac_price,
    room_status
  FROM rooms
  ORDER BY room_id
`);

    res.json(rooms);
  } catch (error) {
    console.error("Get rooms:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not load rooms."
    });
  }
});


app.patch("/api/rooms/:id/price", requireAdmin, async (req, res) => {
  const roomId = Number(req.params.id);
  const acType = String(req.body.acType || "").trim();
  const price = Number(req.body.price);

  if (!Number.isInteger(roomId) || roomId < 1) {
    return res.status(400).json({
      success: false,
      message: "Invalid room ID."
    });
  }

  if (!["AC", "Non-AC"].includes(acType)) {
    return res.status(400).json({
      success: false,
      message: "Select AC or Non-AC."
    });
  }

  if (!Number.isFinite(price) || price <= 0 || price > 1000000) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid room price."
    });
  }

  try {
    const priceColumn = acType === "AC" ? "ac_price" : "non_ac_price";

    const [result] = await pool.execute(
      `UPDATE rooms SET ${priceColumn} = ? WHERE room_id = ?`,
      [price, roomId]
    );

    if (!result.affectedRows) {
      const [rows] = await pool.execute(
        "SELECT room_id FROM rooms WHERE room_id = ?",
        [roomId]
      );

      if (!rows.length) {
        return res.status(404).json({
          success: false,
          message: "Room not found."
        });
      }
    }

    res.json({
      success: true,
      message: `${acType} room price updated successfully.`
    });
  } catch (error) {
    console.error("Update price:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not update room price."
    });
  }
});


// ==========================================
// ADMIN: BULK ROOM PRICE UPDATE
// ==========================================


app.patch("/api/admin/rooms/bulk-price", requireAdmin, async (req, res) => {
  const roomType = req.body.roomType;
  const acType = req.body.acType;
  const price = Number(req.body.price);

  if (!Number.isFinite(price) || price <= 0 || price > 1000000) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid room price."
    });
  }

  if (
    roomType !== "all" &&
    !allowedRoomTypes.includes(roomType)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid room type."
    });
  }

  if (
    acType !== "all" &&
    !allowedAcTypes.includes(acType)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid AC type."
    });
  }

  try {
    const whereSql =
      roomType === "all" ? "" : "WHERE room_type = ?";

    const queryParams =
      roomType === "all" ? [] : [roomType];

    const [rooms] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM rooms
       ${whereSql}`,
      queryParams
    );

    const matchedRooms = Number(rooms[0].total);

    if (matchedRooms === 0) {
      return res.status(404).json({
        success: false,
        message: "No matching rooms found."
      });
    }

    let updateSql = "";

    if (acType === "AC") {
      updateSql = `
        UPDATE rooms
        SET ac_price = ?
        ${whereSql}
      `;
    } else if (acType === "Non-AC") {
      updateSql = `
        UPDATE rooms
        SET non_ac_price = ?
        ${whereSql}
      `;
    } else {
      updateSql = `
        UPDATE rooms
        SET ac_price = ?, non_ac_price = ?
        ${whereSql}
      `;
    }

    const updateParams =
      acType === "all"
        ? [price, price, ...queryParams]
        : [price, ...queryParams];

    await pool.execute(updateSql, updateParams);

    res.json({
      success: true,
      message: `Price updated successfully for ${matchedRooms} physical room(s).`,
      updatedRooms: matchedRooms,
      acType,
      price
    });

  } catch (error) {
    console.error("Bulk price update:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not update room prices."
    });
  }
});

 // ==========================================
 // ADMIN BOOKING LIST
 // ==========================================


// ==========================================
// ADMIN BOOKING LIST
// ==========================================


app.get("/api/admin/bookings", requireAdmin, async (req, res) => {
  try {
    const [bookings] = await pool.query(`
      SELECT
        b.booking_id,
        b.customer_id,
        b.room_id,
        b.booking_status,
        b.check_in_date,
        b.check_out_date,
        b.guests,
        b.Day_charge,
        b.Full_day_charge,
        b.booking_ac_type,

        c.first_name,
        c.middle_name,
        c.last_name,
        c.phone,
        c.email,
        c.address,

        r.room_number,
        r.room_type

      FROM booking b

      LEFT JOIN customer c
        ON c.customer_id = b.customer_id

      LEFT JOIN rooms r
        ON r.room_id = b.room_id

      ORDER BY b.booking_id DESC
    `);

    res.json({
      success: true,
      count: bookings.length,
      bookings
    });

  } catch (error) {
    console.error("Admin booking list error:", error);

    res.status(500).json({
      success: false,
      message: "Could not load booking requests."
    });
  }
});



// ==========================================
// ADMIN: TODAY'S CHECK-OUT NOTIFICATIONS
// ==========================================


app.get("/api/admin/todays-checkouts", requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        b.booking_id,
        b.customer_id,
        b.room_id,
        b.check_in_date,
        b.check_out_date,
        b.booking_status,
        b.booking_ac_type,
        b.guests,
        c.first_name,
        c.middle_name,
        c.last_name,
        c.phone,
        r.room_number,
        r.room_type
      FROM booking b
      INNER JOIN customer c
        ON c.customer_id = b.customer_id
      INNER JOIN rooms r
        ON r.room_id = b.room_id
      WHERE DATE(b.check_out_date) = CURDATE()
        AND LOWER(TRIM(COALESCE(b.booking_status, ''))) NOT IN (
          'cancelled',
          'canceled',
          'checked out',
          'completed',
          'rejected'
        )
      ORDER BY b.booking_id DESC
    `);

    const checkouts = rows.map((row) => ({
      ...row,
      guest_name: [
        row.first_name,
        row.middle_name,
        row.last_name
      ].filter(Boolean).join(" ")
    }));

    res.json({
      success: true,
      count: checkouts.length,
      checkouts
    });
  } catch (error) {
    console.error("Today's check-outs API error:", error);

    res.status(500).json({
      success: false,
      message: "Could not load today's check-outs."
    });
  }
});


// ==========================================
// AVAILABILITY
// ==========================================


app.get("/api/availability", async (req, res) => {
  const values = getBookingValues(req.query);
  const { checkIn, checkOut, roomType, acType, roomCount } = values;

  if (
    !validateRoomSelection(roomType, acType) ||
    !validateDates(checkIn, checkOut)
  ) {
    return res.status(400).json({
      success: false,
      available: false,
      availableCount: 0,
      message: "Select a valid room type, AC type and date range."
    });
  }

  const maxRooms = ROOM_LIMITS[roomType];

  if (
    !Number.isInteger(roomCount) ||
    roomCount < 1 ||
    roomCount > maxRooms
  ) {
    return res.status(400).json({
      success: false,
      available: false,
      availableCount: 0,
      message: `Room count must be between 1 and ${maxRooms}.`
    });
  }

  try {
    const priceColumn =
      acType === "AC" ? "ac_price" : "non_ac_price";

    const [rows] = await pool.execute(`
      SELECT COUNT(*) AS availableCount
      FROM rooms r
      WHERE r.room_type = ?
        AND LOWER(r.room_status) = 'available'
        AND r.${priceColumn} IS NOT NULL
        AND r.${priceColumn} > 0
        AND NOT EXISTS (${bookingConflictSql})
    `, [roomType, checkOut, checkIn]);

    const availableCount = Number(rows[0].availableCount);
    const available = availableCount >= roomCount;

    res.json({
      success: true,
      available,
      availableCount,
      requestedRooms: roomCount,
      roomType,
      acType,
      checkIn,
      checkOut,
      message: available
        ? `${availableCount} matching room(s) available.`
        : `Requested ${roomCount} room(s), but only ${availableCount} are available.`
    });
  } catch (error) {
    console.error("Availability:", error.message);

    res.status(500).json({
      success: false,
      available: false,
      availableCount: 0,
      message: "Could not check room availability."
    });
  }
});


// ==========================================
// BOOKINGS
// Uses the exact table names and columns you supplied.
// ==========================================

app.post("/api/bookings", async (req, res) => {
  const values = getBookingValues(req.body || {});

  const {
    firstName, middleName, lastName, email, phone, address,
    checkIn, checkOut, roomType, acType, guests, roomCount
  } = values;

  const clean = (value) =>
    typeof value === "string" ? value.trim() : "";

  const first = clean(firstName);
  const middle = clean(middleName);
  const last = clean(lastName);
  const customerEmail = clean(email);
  const customerPhone = clean(phone);
  const customerAddress = clean(address);

  if (!first || !last) {
    return res.status(400).json({
      success: false,
      message: "First name and last name are required."
    });
  }

  if (
    first.length > 100 ||
    middle.length > 100 ||
    last.length > 100 ||
    customerEmail.length > 100 ||
    customerPhone.length > 20 ||
    customerAddress.length > 200
  ) {
    return res.status(400).json({
      success: false,
      message: "One or more customer fields are too long."
    });
  }

  if (
    customerEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)
  ) {
    return res.status(400).json({
      success: false,
      message: "Please enter a valid email address."
    });
  }

  if (!validateRoomSelection(roomType, acType)) {
    return res.status(400).json({
      success: false,
      message: "Invalid room type or AC selection."
    });
  }

  if (!validateDates(checkIn, checkOut)) {
    return res.status(400).json({
      success: false,
      message: "Select valid check-in and check-out dates."
    });
  }

  if (
    !Number.isInteger(roomCount) ||
    roomCount < 1 ||
    roomCount > ROOM_LIMITS[roomType]
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid number of rooms."
    });
  }

  if (
    !Number.isInteger(guests) ||
    guests < 1 ||
    guests > roomCount * 4
  ) {
    return res.status(400).json({
      success: false,
      message: `Guest count must be between 1 and ${roomCount * 4}.`
    });
  }

  const nights = getNights(checkIn, checkOut);

  if (!Number.isInteger(nights) || nights < 1) {
    return res.status(400).json({
      success: false,
      message: "Invalid stay duration."
    });
  }

  const priceColumn =
  acType === "AC" ? "ac_price" : "non_ac_price";
let connection;
try {
  connection = await pool.getConnection();
  await connection.beginTransaction();

  // Lock candidate room rows while selecting rooms for this request.

    // Lock candidate room rows while selecting rooms for this request.
    const [rooms] = await connection.execute(`
      SELECT r.room_id, r.room_number, r.${priceColumn} AS selected_price
      FROM rooms r
      WHERE r.room_type = ?
        AND r.${priceColumn} IS NOT NULL
AND r.${priceColumn} > 0
        AND LOWER(r.room_status) = 'available'
        AND NOT EXISTS (
          SELECT 1
          FROM booking b
          WHERE b.room_id = r.room_id
            AND b.check_in_date < ?
            AND b.check_out_date > ?
            AND LOWER(TRIM(COALESCE(b.booking_status, ''))) NOT IN
  ('cancelled', 'canceled', 'rejected')
        )
      ORDER BY r.room_id
      LIMIT ?
      FOR UPDATE
    `, [roomType, checkOut, checkIn, roomCount]);

    if (rooms.length < roomCount) {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: "Not enough rooms are available for those dates. Please check availability again."
      });
    }

    const [customerResult] = await connection.execute(`
      INSERT INTO customer
        (first_name, middle_name, last_name, email, phone, address)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      first, middle || null, last,
      customerEmail || null, customerPhone || null,
      customerAddress || null
    ]);

    const customerId = customerResult.insertId;

    const flags = {
  deluxe_Room:
    roomType === "Deluxe" && acType === "Non-AC" ? "Yes" : "No",

  Normarl_room:
    roomType === "Cottage" && acType === "Non-AC" ? "Yes" : "No",

  Superior_Room:
    roomType === "Premium Deluxe" && acType === "Non-AC" ? "Yes" : "No",

  deluxe_Room_ac:
    roomType === "Deluxe" && acType === "AC" ? "Yes" : "No",

  Normarl_room_ac:
    roomType === "Cottage" && acType === "AC" ? "Yes" : "No",

  Superior_Room_ac:
    roomType === "Premium Deluxe" && acType === "AC" ? "Yes" : "No"
};

    const bookingIds = [];
    let remainingGuests = guests;
    let totalAmount = 0;

    for (const room of rooms) {
      const rate = Number(room.selected_price);
      const roomAmount = rate * nights;
      const roomGuests = Math.min(4, remainingGuests);

      remainingGuests -= roomGuests;
      totalAmount += roomAmount;

      const [bookingResult] = await connection.execute(`
        INSERT INTO booking (
          customer_id,
          room_id,
          Full_day_charge,
          Day_charge,
          deluxe_Room,
          Normarl_room,
          Superior_Room,
          deluxe_Room_ac,
          Normarl_room_ac,
                    Superior_Room_ac,
          booking_ac_type,
          booking_status,
          check_in_date,
          check_out_date,
          guests
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `, [
        customerId,
        room.room_id,
        roomAmount,
        rate,
        flags.deluxe_Room,
        flags.Normarl_room,
        flags.Superior_Room,
        flags.deluxe_Room_ac,
        flags.Normarl_room_ac,
        flags.Superior_Room_ac,
        acType,
        "Pending",
        checkIn,
        checkOut,
        roomGuests
      ]);

      bookingIds.push(bookingResult.insertId);
    }

    await connection.commit();

    

// ==========================================
// BOOKING EMAIL NOTIFICATIONS
// ==========================================

const guestName = [first, middle, last]
  .filter(Boolean)
  .join(" ");

const bookingDetails =
  `Booking ID(s): ${bookingIds.join(", ")}\n` +
  `Guest: ${guestName}\n` +
  `Phone: ${customerPhone}\n` +
  `Email: ${customerEmail || "Not provided"}\n` +
  `Room: ${roomType} (${acType})\n` +
  `Rooms: ${rooms.length}\n` +
  `Check-in: ${checkIn}\n` +
  `Check-out: ${checkOut}\n` +
  `Guests: ${guests}\n` +
  `Nights: ${nights}\n` +
  `Total amount: ₹${totalAmount}\n` +
  `Status: Pending`;

await Promise.all([
  sendEmail({
    to: process.env.ADMIN_EMAIL,
    subject: "New Booking Request - Gajanan Holiday Home",
    text: `A new booking request has been received.\n\n${bookingDetails}`
  }),

  sendEmail({
    to: customerEmail,
    subject: "Booking Request Received - Gajanan Holiday Home",
    text:
      `Hello ${guestName},\n\n` +
      `We have received your booking request.\n\n` +
      `${bookingDetails}\n\n` +
      `Your booking is currently Pending. The hotel will confirm it separately.\n\n` +
      `Thank you,\nGajanan Holiday Home`
  })
]);

    res.status(201).json({
      success: true,
      message: "Booking request submitted successfully. Please wait for confirmation.",
      customerId,
      bookingIds,
      roomCount: rooms.length,
      nights,
      totalAmount
    });
  } catch (error) {
  if (connection) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Booking rollback:", rollbackError.message);
    }
  }

  console.error("Create booking:", error.message);

  return res.status(500).json({
    success: false,
    message: "Could not submit booking request."
  });
  } finally {
  if (connection) {
    connection.release();
  }
  }
});



/* ==========================================
   ADMIN: UPDATE BOOKING STATUS
========================================== */


/* ==========================================
   ADMIN: UPDATE BOOKING STATUS + PDF INVOICE
========================================== */

app.patch(
  "/api/admin/bookings/:id/status",
  requireAdmin,
  async (req, res) => {
    const bookingId = Number(req.params.id);

    const status = String(
      req.body.status ?? req.body.booking_status ?? ""
    ).trim();

    const allowedStatuses = [
      "Pending",
      "Confirmed",
      "Cancelled"
    ];

    if (!Number.isInteger(bookingId) || bookingId < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID."
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Select a valid booking status."
      });
    }

    try {
      // Get existing booking status and customer details
      const [rows] = await pool.execute(
        `SELECT
           b.booking_status,
           c.email,
           c.first_name
         FROM booking b
         LEFT JOIN customer c
           ON c.customer_id = b.customer_id
         WHERE b.booking_id = ?
         LIMIT 1`,
        [bookingId]
      );

      if (!rows.length) {
        return res.status(404).json({
          success: false,
          message: "Booking not found."
        });
      }

      const previousStatus = rows[0].booking_status;
      const customerEmail = rows[0].email;
      const customerName = rows[0].first_name || "Customer";

      // Update booking status
      await pool.execute(
        `UPDATE booking
         SET booking_status = ?
         WHERE booking_id = ?`,
        [status, bookingId]
      );

      let invoiceReady = false;
      let emailSent = false;
      let invoiceError = null;

      // Generate invoice only when booking changes to Confirmed
      if (
        status === "Confirmed" &&
        previousStatus !== "Confirmed"
      ) {
        try {
          const invoice = await createInvoicePdf(bookingId);

          invoiceReady = true;

          if (customerEmail) {
            emailSent = await sendEmail({
              to: customerEmail,
              subject: `Booking Confirmed - Invoice ${invoice.invoiceNumber}`,
              text:
                `Dear ${customerName},\n\n` +
                `Your booking has been confirmed successfully.\n\n` +
                `Please find your booking invoice attached as a PDF.\n\n` +
                `Thank you for choosing Gajanan Holiday Home.\n\n` +
                `Regards,\nGajanan Holiday Home`,
              attachments: [
                {
                  filename: `Gajanan-Invoice-${bookingId}.pdf`,
                  path: invoice.filePath,
                  contentType: "application/pdf"
                }
              ]
            });
          }
        } catch (error) {
          console.error("Invoice generation error:", error);
          invoiceError = error.message;
        }
      }

      return res.json({
        success: true,
        message: `Booking status changed to ${status}.`,
        invoiceReady,
        emailSent,
        invoiceError
      });

    } catch (error) {
      console.error("Update booking status:", error);

      return res.status(500).json({
        success: false,
        message: "Could not update booking status."
      });
    }
  }
);


/* ==========================================
   ADMIN: BULK DELETE BOOKINGS
========================================== */

app.delete(
  "/api/admin/bookings/bulk-delete",
  requireAdmin,
  async (req, res) => {
    const bookingIds = req.body?.bookingIds;

    if (
      !Array.isArray(bookingIds) ||
      bookingIds.length === 0 ||
      bookingIds.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Select at least one booking to delete (maximum 100)."
      });
    }

    const ids = bookingIds.map(Number);

    if (
      ids.some(id => !Number.isSafeInteger(id) || id < 1) ||
      new Set(ids).size !== ids.length
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or duplicate booking IDs."
      });
    }

    try {
      const placeholders = ids.map(() => "?").join(", ");

      const [result] = await pool.execute(
        `DELETE FROM booking
         WHERE booking_id IN (${placeholders})`,
        ids
      );

      res.json({
        success: true,
        deletedCount: result.affectedRows,
        message: `${result.affectedRows} booking(s) deleted successfully.`
      });

    } catch (error) {
      console.error("Bulk delete bookings:", error.message);

      res.status(500).json({
        success: false,
        message: "Could not delete selected bookings."
      });
    }
  }
);



/* ==========================================
   ADMIN: DIRECT CONFIRMED BOOKING
========================================== */


/* ==========================================
   ADMIN: DIRECT BOOKING BY ROOM TYPE
========================================== */


app.post("/api/admin/bookings", requireAdmin, async (req, res) => {
  const body = req.body || {};
  const clean = (value) =>
    typeof value === "string" ? value.trim() : "";

  const first = clean(body.firstName);
  const middle = clean(body.middleName);
  const last = clean(body.lastName);
  const phone = clean(body.phone);
  const email = clean(body.email);
  const address = clean(body.address);

  const roomType = normalizeRoomType(body.roomType);
  const acType = normalizeAcType(body.acType);
  const checkIn = body.checkIn;
  const checkOut = body.checkOut;
  const guests = Number(body.guests);
  const roomCount = Number(body.roomCount ?? 1);

  if (!first || !last || !phone) {
    return res.status(400).json({
      success: false,
      message: "First name, last name and phone are required."
    });
  }

  if (
    first.length > 100 ||
    middle.length > 100 ||
    last.length > 100 ||
    phone.length > 20 ||
    email.length > 100 ||
    address.length > 200
  ) {
    return res.status(400).json({
      success: false,
      message: "One or more guest details are too long."
    });
  }

  if (
    email &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid email address."
    });
  }

  if (!validateRoomSelection(roomType, acType)) {
    return res.status(400).json({
      success: false,
      message: "Select a valid room type and AC type."
    });
  }

  if (!validateDates(checkIn, checkOut)) {
    return res.status(400).json({
      success: false,
      message: "Select valid check-in and check-out dates."
    });
  }

  const maxRooms = ROOM_LIMITS[roomType];

  if (
    !Number.isInteger(roomCount) ||
    roomCount < 1 ||
    roomCount > maxRooms
  ) {
    return res.status(400).json({
      success: false,
      message: `Room count must be between 1 and ${maxRooms}.`
    });
  }

  if (
    !Number.isInteger(guests) ||
    guests < 1 ||
    guests > roomCount * 4
  ) {
    return res.status(400).json({
      success: false,
      message: `Guests must be between 1 and ${roomCount * 4}.`
    });
  }

  const nights = getNights(checkIn, checkOut);

  if (!Number.isInteger(nights) || nights < 1) {
    return res.status(400).json({
      success: false,
      message: "Invalid stay duration."
    });
  }

  let connection;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Select the correct price column using the guest's AC choice.
    const priceColumn =
      acType === "AC" ? "ac_price" : "non_ac_price";

    // AC/Non-AC are options for the same physical rooms.
    const [rooms] = await connection.execute(`
      SELECT
        r.room_id,
        r.room_number,
        r.room_type,
        r.${priceColumn} AS selected_price
      FROM rooms r
      WHERE r.room_type = ?
        AND LOWER(r.room_status) = 'available'
        AND r.${priceColumn} IS NOT NULL
        AND r.${priceColumn} > 0
        AND NOT EXISTS (
          SELECT 1
          FROM booking b
          WHERE b.room_id = r.room_id
            AND b.check_in_date < ?
            AND b.check_out_date > ?
            AND LOWER(TRIM(COALESCE(b.booking_status, ''))) NOT IN
              ('cancelled', 'canceled', 'rejected')
        )
      ORDER BY r.room_id
      LIMIT ?
      FOR UPDATE
    `, [roomType, checkOut, checkIn, roomCount]);

    if (rooms.length < roomCount) {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: `Only ${rooms.length} matching room(s) are available for these dates and AC type.`
      });
    }

    const [customerResult] = await connection.execute(`
      INSERT INTO customer
        (first_name, middle_name, last_name, email, phone, address)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      first,
      middle || null,
      last,
      email || null,
      phone,
      address || null
    ]);

    const flags = {
      deluxe: roomType === "Deluxe" && acType === "Non-AC" ? "Yes" : "No",
      cottage: roomType === "Cottage" && acType === "Non-AC" ? "Yes" : "No",
      premium: roomType === "Premium Deluxe" && acType === "Non-AC" ? "Yes" : "No",
      deluxeAc: roomType === "Deluxe" && acType === "AC" ? "Yes" : "No",
      cottageAc: roomType === "Cottage" && acType === "AC" ? "Yes" : "No",
      premiumAc: roomType === "Premium Deluxe" && acType === "AC" ? "Yes" : "No"
    };

    const bookingIds = [];
    let totalAmount = 0;
    let remainingGuests = guests;

    for (const room of rooms) {
      const rate = Number(room.selected_price);

      if (!Number.isFinite(rate) || rate <= 0) {
        throw new Error(`Invalid ${acType} price for room ${room.room_number}.`);
      }

      const total = rate * nights;
      const roomGuests = Math.min(4, remainingGuests);

      remainingGuests -= roomGuests;
      totalAmount += total;

      const [result] = await connection.execute(`
        INSERT INTO booking (
          customer_id,
          room_id,
          Full_day_charge,
          Day_charge,
          deluxe_Room,
          Normarl_room,
          Superior_Room,
          deluxe_Room_ac,
          Normarl_room_ac,
          Superior_Room_ac,
          booking_ac_type,
          booking_status,
          check_in_date,
          check_out_date,
          guests
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        customerResult.insertId,
        room.room_id,
        total,
        rate,
        flags.deluxe,
        flags.cottage,
        flags.premium,
        flags.deluxeAc,
        flags.cottageAc,
        flags.premiumAc,
        acType,
        "Confirmed",
        checkIn,
        checkOut,
        roomGuests
      ]);

      bookingIds.push(result.insertId);
    }

    await connection.commit();

    // ==========================================
    // ADMIN DIRECT BOOKING CONFIRMATION EMAIL
    // ==========================================

    const guestName = [first, middle, last]
      .filter(Boolean)
      .join(" ");

    const roomNumbers = rooms.map((room) => room.room_number);

    const bookingDetails =
      `Booking ID(s): ${bookingIds.join(", ")}\n` +
      `Guest Name: ${guestName}\n` +
      `Phone: ${phone}\n` +
      `Email: ${email || "Not provided"}\n` +
      `Room Type: ${roomType}\n` +
      `AC Type: ${acType}\n` +
      `Room Numbers: ${roomNumbers.join(", ")}\n` +
      `Total Rooms: ${rooms.length}\n` +
      `Check-in: ${checkIn}\n` +
      `Check-out: ${checkOut}\n` +
      `Guests: ${guests}\n` +
      `Nights: ${nights}\n` +
      `Total Amount: ₹${totalAmount}\n` +
      `Booking Status: Confirmed`;

    if (email) {
  const invoiceAttachments = [];

  for (const bookingId of bookingIds) {
    const invoice = await createInvoicePdf(bookingId);

    invoiceAttachments.push({
      filename: `Gajanan-Holiday-Home-Invoice-${bookingId}.pdf`,
      path: invoice.filePath,
      contentType: "application/pdf"
    });
  }

  await sendEmail({
    to: email,
    subject: "Booking Confirmed - Gajanan Holiday Home",
    text:
      `Hello ${guestName},\n\n` +
      `Your booking has been successfully confirmed by Gajanan Holiday Home.\n\n` +
      `${bookingDetails}\n\n` +
      `Your PDF invoice(s) are attached to this email.\n\n` +
      `We look forward to welcoming you!\n\n` +
      `Thank you,\nGajanan Holiday Home`,
    attachments: invoiceAttachments
  });
}

    await sendEmail({
      to: process.env.ADMIN_EMAIL,
      subject: "New Direct Booking Confirmed - Gajanan Holiday Home",
      text:
        `A new direct booking has been created by admin.\n\n` +
        `${bookingDetails}`
    });

    return res.status(201).json({
      success: true,
      message: "Admin booking created and confirmed.",
      bookingIds,
      roomNumbers,
      roomCount: rooms.length,
      nights,
      totalAmount
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Admin direct booking:", error);

    return res.status(500).json({
      success: false,
      message: "Could not create admin booking. Check the server log."
    });
  } finally {
    if (connection) connection.release();
  }
});




// ==========================================
// PHOTO UPLOAD
// Uploads go to uploads-pending until approved.
// ==========================================

const storage = multer.diskStorage({
  destination: (req, file, callback) => {
    callback(null, pendingUploadDir);
  },
  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const filename =
      `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${extension}`;

    callback(null, filename);
  }
});

const photoUpload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 12
  },
  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();

    if (
      !allowedExtensions.has(extension) ||
      !allowedMimeTypes.has(file.mimetype)
    ) {
      return callback(
        new Error("Only JPG, JPEG, PNG and WebP images are allowed.")
      );
    }

    callback(null, true);
  }
});

function listPhotos(directory, urlPrefix) {
  return fs.readdirSync(directory, { withFileTypes: true })
    .filter((entry) =>
      entry.isFile() &&
      allowedExtensions.has(path.extname(entry.name).toLowerCase())
    )
    .map((entry) => ({
      filename: entry.name,
      url: `${urlPrefix}${encodeURIComponent(entry.name)}`
    }));
}

// Public gallery: approved photos only.
app.get("/api/photos", (req, res) => {
  try {
    res.json({
      success: true,
      photos: listPhotos(uploadDir, "/uploads/")
    });
  } catch (error) {
    console.error("Gallery:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not load gallery photos."
    });
  }
});

// Public submission, pending admin approval.
app.post("/api/photos", (req, res) => {
  photoUpload.array("photos", 12)(req, res, (error) => {
    if (error) {
      const status = error instanceof multer.MulterError ? 400 : 400;

      return res.status(status).json({
        success: false,
        message: error.message || "Photo upload failed."
      });
    }

    if (!req.files || !req.files.length) {
      return res.status(400).json({
        success: false,
        message: "Select at least one photo."
      });
    }

    res.status(201).json({
      success: true,
      message: "Photos submitted and waiting for admin approval.",
      count: req.files.length
    });
  });
});

// Admin: list photos waiting for approval.
app.get("/api/admin/photos/pending", requireAdmin, (req, res) => {
  try {
    res.json({
      success: true,
      photos: listPhotos(
        pendingUploadDir,
        "/api/admin/photos/pending/"
      )
    });
  } catch (error) {
    console.error("Pending photos:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not load pending photos."
    });
  }
});

// Admin: preview a pending photo.
app.get(
  "/api/admin/photos/pending/:filename",
  requireAdmin,
  (req, res) => {
    const filename = req.params.filename;

    if (
      filename !== path.basename(filename) ||
      !allowedExtensions.has(path.extname(filename).toLowerCase())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid filename."
      });
    }

    const filePath = path.join(pendingUploadDir, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: "Pending photo not found."
      });
    }

    res.sendFile(filePath);
  }
);

// Admin: approve and publish photo.
app.post(
  "/api/admin/photos/pending/:filename/approve",
  requireAdmin,
  (req, res) => {
    const filename = req.params.filename;

    if (
      filename !== path.basename(filename) ||
      !allowedExtensions.has(path.extname(filename).toLowerCase())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid filename."
      });
    }

    const source = path.join(pendingUploadDir, filename);
    const destination = path.join(uploadDir, filename);

    try {
      if (!fs.existsSync(source)) {
        return res.status(404).json({
          success: false,
          message: "Pending photo not found."
        });
      }

      fs.renameSync(source, destination);

      res.json({
        success: true,
        message: "Photo approved and published.",
        filename,
        url: `/uploads/${encodeURIComponent(filename)}`
      });
    } catch (error) {
      console.error("Approve photo:", error.message);

      res.status(500).json({
        success: false,
        message: "Could not approve photo."
      });
    }
  }
);

// Admin: reject/delete pending photo.
app.delete(
  "/api/admin/photos/pending/:filename",
  requireAdmin,
  (req, res) => {
    const filename = req.params.filename;

    if (
      filename !== path.basename(filename) ||
      !allowedExtensions.has(path.extname(filename).toLowerCase())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid filename."
      });
    }

    const filePath = path.join(pendingUploadDir, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: "Pending photo not found."
      });
    }

    fs.unlinkSync(filePath);

    res.json({
      success: true,
      message: "Pending photo rejected and deleted."
    });
  }
);

// Admin: delete an already published photo.
app.delete("/api/photos/:filename", requireAdmin, (req, res) => {
  const filename = req.params.filename;

  if (
    filename !== path.basename(filename) ||
    !allowedExtensions.has(path.extname(filename).toLowerCase())
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid filename."
    });
  }

  const filePath = path.join(uploadDir, filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({
      success: false,
      message: "Photo not found."
    });
  }

  fs.unlinkSync(filePath);

  res.json({
    success: true,
    message: "Photo deleted."
  });
});

// =====================================================
// EMPLOYEE MANAGEMENT API
// =====================================================

const employeePhotoDir = path.join(__dirname, "employee-photos");

if (!fs.existsSync(employeePhotoDir)) {
  fs.mkdirSync(employeePhotoDir, { recursive: true });
}

// Employee photos are stored OUTSIDE the public folder.
const employeePhotoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, employeePhotoDir);
  },

  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName =
      "employee-" +
      Date.now() +
      "-" +
      Math.random().toString(36).slice(2, 10) +
      ext;

    cb(null, uniqueName);
  }
});

const employeePhotoUpload = multer({
  storage: employeePhotoStorage,
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowed = {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp"
    };

    const ext = path.extname(file.originalname).toLowerCase();

    if (
      allowed[ext] &&
      allowed[ext] === file.mimetype
    ) {
      return cb(null, true);
    }

    cb(new Error("Only JPG, JPEG, PNG and WEBP photos are allowed."));
  }
});

const employeeDepartments = [
  "Front Office",
  "Housekeeping",
  "Kitchen",
  "Maintenance",
  "Accounts",
  "Security",
  "Management",
  "Other"
];

function employeeText(value) {
  if (value === undefined || value === null) return "";
  return String(value).trim();
}

function validateEmployee(body) {
  const firstName = employeeText(body.firstName);
  const middleName = employeeText(body.middleName);
  const lastName = employeeText(body.lastName);
  const mobile = employeeText(body.mobile);
  const department = employeeText(body.department);
  const designation = employeeText(body.designation);
  const joiningDate = employeeText(body.joiningDate);
  const salaryText = employeeText(body.monthlySalary);
  const status = employeeText(body.status || "Active");

  if (!firstName || !lastName) {
    return { error: "First name and last name are required." };
  }

  if (firstName.length > 100 || middleName.length > 100 ||
      lastName.length > 100) {
    return { error: "Name fields must be 100 characters or fewer." };
  }

  if (!/^[0-9+\-\s()]{7,20}$/.test(mobile)) {
    return { error: "Enter a valid mobile number." };
  }

  if (!employeeDepartments.includes(department)) {
    return { error: "Select a valid department." };
  }

  if (!designation || designation.length > 100) {
    return { error: "Designation is required (maximum 100 characters)." };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(joiningDate)) {
    return { error: "Joining date must be in YYYY-MM-DD format." };
  }

  const date = new Date(joiningDate + "T00:00:00Z");
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== joiningDate
  ) {
    return { error: "Enter a valid joining date." };
  }

  const salary = Number(salaryText);

  if (
    salaryText === "" ||
    !Number.isFinite(salary) ||
    salary < 0 ||
    salary > 100000000
  ) {
    return { error: "Enter a valid monthly salary." };
  }

  if (!["Active", "Inactive"].includes(status)) {
    return { error: "Status must be Active or Inactive." };
  }

  return {
    values: {
      firstName,
      middleName: middleName || null,
      lastName,
      mobile,
      department,
      designation,
      joiningDate,
      salary,
      status
    }
  };
}

async function removeEmployeePhoto(filename) {
  if (!filename) return;

  // Only allow a plain filename within the private photo directory.
  if (path.basename(filename) !== filename) return;

  const fullPath = path.join(employeePhotoDir, filename);

  try {
    await fs.promises.unlink(fullPath);
  } catch (err) {
    if (err.code !== "ENOENT") {
      console.error("Could not remove employee photo:", err.message);
    }
  }
}

function employeePhotoError(err, res) {
  if (!err) return false;

  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Photo must be 5 MB or smaller."
        : err.message;

    res.status(400).json({ success: false, message });
    return true;
  }

  res.status(400).json({
    success: false,
    message: err.message || "Photo upload failed."
  });

  return true;
}


// -----------------------------------------------------
// GET: LIST EMPLOYEES + COUNTS
// GET /api/admin/employees
// -----------------------------------------------------

app.get("/api/admin/employees", requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        employee_id,
        first_name,
        middle_name,
        last_name,
        mobile,
        department,
        designation,
        DATE_FORMAT(joining_date, '%Y-%m-%d') AS joining_date,
        monthly_salary,
        employee_status,
        photo_filename,
        created_at,
        updated_at
      FROM employees
      WHERE employee_status <> 'Archived'
      ORDER BY employee_id DESC
    `);

    const [countRows] = await pool.query(`
      SELECT
        COUNT(*) AS total,
        COALESCE(SUM(employee_status = 'Active'), 0) AS active,
        COALESCE(SUM(employee_status = 'Inactive'), 0) AS inactive
      FROM employees
      WHERE employee_status <> 'Archived'
    `);

    const employees = rows.map((employee) => ({
      ...employee,
      employee_code:
        "EMP-" + String(employee.employee_id).padStart(5, "0")
    }));

    res.json({
      success: true,
      employees,
      counts: {
        total: Number(countRows[0].total),
        active: Number(countRows[0].active),
        inactive: Number(countRows[0].inactive)
      }
    });
  } catch (err) {
    console.error("GET employees error:", err);
    res.status(500).json({
      success: false,
      message: "Unable to load employees."
    });
  }
});


// -----------------------------------------------------
// POST: ADD EMPLOYEE
// POST /api/admin/employees
// multipart photo field: photo
// -----------------------------------------------------

app.post(
  "/api/admin/employees",
  requireAdmin,
  (req, res, next) => {
    employeePhotoUpload.single("photo")(req, res, (err) => {
      if (employeePhotoError(err, res)) return;
      next();
    });
  },
  async (req, res) => {
    try {
      const validation = validateEmployee(req.body);

      if (validation.error) {
        if (req.file) await removeEmployeePhoto(req.file.filename);

        return res.status(400).json({
          success: false,
          message: validation.error
        });
      }

      const e = validation.values;

      const [result] = await pool.execute(
        `INSERT INTO employees (
          first_name,
          middle_name,
          last_name,
          mobile,
          department,
          designation,
          joining_date,
          monthly_salary,
          employee_status,
          photo_filename
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          e.firstName,
          e.middleName,
          e.lastName,
          e.mobile,
          e.department,
          e.designation,
          e.joiningDate,
          e.salary,
          e.status,
          req.file ? req.file.filename : null
        ]
      );

      res.status(201).json({
        success: true,
        message: "Employee added successfully.",
        employee_id: result.insertId,
        employee_code:
          "EMP-" + String(result.insertId).padStart(5, "0")
      });
    } catch (err) {
      if (req.file) await removeEmployeePhoto(req.file.filename);

      console.error("POST employee error:", err);
      res.status(500).json({
        success: false,
        message: "Unable to add employee."
      });
    }
  }
);


// -----------------------------------------------------
// PATCH: EDIT EMPLOYEE
// PATCH /api/admin/employees/:id
// multipart photo field: photo (optional)
// -----------------------------------------------------

app.patch(
  "/api/admin/employees/:id",
  requireAdmin,
  (req, res, next) => {
    employeePhotoUpload.single("photo")(req, res, (err) => {
      if (employeePhotoError(err, res)) return;
      next();
    });
  },
  async (req, res) => {
    let oldPhoto = null;

    try {
      const employeeId = Number(req.params.id);

      if (!Number.isInteger(employeeId) || employeeId < 1) {
        if (req.file) await removeEmployeePhoto(req.file.filename);

        return res.status(400).json({
          success: false,
          message: "Invalid employee ID."
        });
      }

      const validation = validateEmployee(req.body);

      if (validation.error) {
        if (req.file) await removeEmployeePhoto(req.file.filename);

        return res.status(400).json({
          success: false,
          message: validation.error
        });
      }

      const [existingRows] = await pool.execute(
        `SELECT employee_id, photo_filename
         FROM employees
         WHERE employee_id = ? AND employee_status <> 'Archived'
         LIMIT 1`,
        [employeeId]
      );

      if (existingRows.length === 0) {
        if (req.file) await removeEmployeePhoto(req.file.filename);

        return res.status(404).json({
          success: false,
          message: "Employee not found."
        });
      }

      oldPhoto = existingRows[0].photo_filename;

      const e = validation.values;
      const newPhoto = req.file ? req.file.filename : oldPhoto;

      await pool.execute(
        `UPDATE employees SET
          first_name = ?,
          middle_name = ?,
          last_name = ?,
          mobile = ?,
          department = ?,
          designation = ?,
          joining_date = ?,
          monthly_salary = ?,
          employee_status = ?,
          photo_filename = ?
        WHERE employee_id = ?`,
        [
          e.firstName,
          e.middleName,
          e.lastName,
          e.mobile,
          e.department,
          e.designation,
          e.joiningDate,
          e.salary,
          e.status,
          newPhoto,
          employeeId
        ]
      );

      if (req.file && oldPhoto && oldPhoto !== req.file.filename) {
        await removeEmployeePhoto(oldPhoto);
      }

      res.json({
        success: true,
        message: "Employee updated successfully."
      });
    } catch (err) {
      if (req.file) await removeEmployeePhoto(req.file.filename);

      console.error("PATCH employee error:", err);
      res.status(500).json({
        success: false,
        message: "Unable to update employee."
      });
    }
  }
);


// -----------------------------------------------------
// DELETE: ARCHIVE EMPLOYEE (SOFT DELETE)
// DELETE /api/admin/employees/:id
// -----------------------------------------------------

app.delete("/api/admin/employees/:id", requireAdmin, async (req, res) => {
  try {
    const employeeId = Number(req.params.id);

    if (!Number.isInteger(employeeId) || employeeId < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid employee ID."
      });
    }

    const [result] = await pool.execute(
      `UPDATE employees
       SET employee_status = 'Archived'
       WHERE employee_id = ? AND employee_status <> 'Archived'`,
      [employeeId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Employee not found or already archived."
      });
    }

    res.json({
      success: true,
      message: "Employee archived successfully."
    });
  } catch (err) {
    console.error("DELETE employee error:", err);
    res.status(500).json({
      success: false,
      message: "Unable to archive employee."
    });
  }
});


// -----------------------------------------------------
// GET: PROTECTED EMPLOYEE PHOTO
// GET /api/admin/employee-photos/:filename
// Admin session required
// -----------------------------------------------------

app.get(
  "/api/admin/employee-photos/:filename",
  requireAdmin,
  (req, res) => {
    const filename = req.params.filename;

    if (
      !filename ||
      path.basename(filename) !== filename ||
      !/^employee-[a-zA-Z0-9-]+\.(jpg|jpeg|png|webp)$/i.test(filename)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid photo filename."
      });
    }

    const fullPath = path.join(employeePhotoDir, filename);

    res.sendFile(fullPath, (err) => {
      if (err && !res.headersSent) {
        res.status(err.statusCode === 404 ? 404 : 500).json({
          success: false,
          message: err.statusCode === 404
            ? "Employee photo not found."
            : "Unable to open employee photo."
        });
      }
    });
  }
);
// ==========================================
// GUEST REVIEWS
// Assumes guest_reviews has the columns below.
// ==========================================


// ==========================================
// GUEST REVIEWS
// ==========================================

// GET: Load all guest reviews
app.get("/api/reviews", async (req, res) => {
  try {

    const [reviews] = await pool.query(`
      SELECT
        review_id,
        guest_name,
        rating,
        review_text,
        created_at
      FROM guest_reviews
      ORDER BY created_at DESC, review_id DESC
    `);

    res.status(200).json({
      success: true,
      reviews
    });

  } catch (error) {

    console.error("Get reviews error:", error);

    res.status(500).json({
      success: false,
      message: "Could not load reviews."
    });

  }
});


// POST: Submit a guest review
app.post("/api/reviews", async (req, res) => {

  const body = req.body || {};

  const name =
    typeof body.guest_name === "string"
      ? body.guest_name.trim()
      : "";

  const reviewText =
    typeof body.review_text === "string"
      ? body.review_text.trim()
      : "";

  const rating = Number(body.rating);

  // Name validation
  if (!name || name.length > 60) {

    return res.status(400).json({
      success: false,
      message: "Name is required and must be 60 characters or fewer."
    });

  }

  // Rating validation
  if (
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  ) {

    return res.status(400).json({
      success: false,
      message: "Please select a rating from 1 to 5."
    });

  }

  // Review validation
  if (
    reviewText.length < 10 ||
    reviewText.length > 1000
  ) {

    return res.status(400).json({
      success: false,
      message: "Review must contain between 10 and 1000 characters."
    });

  }

  try {

    const [result] = await pool.execute(`
      INSERT INTO guest_reviews (
        guest_name,
        rating,
        review_text
      )
      VALUES (?, ?, ?)
    `, [
      name,
      rating,
      reviewText
    ]);

    res.status(201).json({

      success: true,

      message: "Your review was submitted successfully.",

      reviewId: result.insertId

    });

  } catch (error) {

    console.error("Create review error:", error);

    res.status(500).json({
      success: false,
      message: "Could not submit your review. Please try again."
    });

  }

});

// ==========================================
// ERROR HANDLER
// ==========================================

app.use((error, req, res, next) => {
  console.error("Unhandled server error:", error.message);

  if (res.headersSent) return next(error);

  res.status(500).json({
    success: false,
    message: "Unexpected server error."
  });
});

// ==========================================
// START SERVER
// ==========================================

async function startServer() {
  try {
    await pool.query("SELECT 1");
    console.log("MySQL database connected.");

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Could not connect to MySQL:", error.message);
    process.exit(1);
  }
}

startServer();