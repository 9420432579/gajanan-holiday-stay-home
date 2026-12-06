GAJANAN HOLIDAY HOME — HOTEL MANAGEMENT WEBSITE

1. Install Node.js and MySQL Server / MySQL Workbench.
2. Open database/hotel_management.sql in MySQL Workbench and execute it.
   This creates database hotel_management, tables customer, Rooms, Booking, and six sample rooms.
3. Copy .env.example to a new file named .env.
4. Edit .env and set DB_PASSWORD to your MySQL password. Never share or commit .env.
5. Open this folder in VS Code.
6. Open Terminal > New Terminal and run:
     npm install
     npm start
7. Visit http://localhost:3000
8. Test the connection at http://localhost:3000/api/health
9. Submit a test booking and verify it in MySQL:
     USE hotel_management;
     SELECT * FROM customer;
     SELECT * FROM Booking;
     SELECT b.booking_id, c.first_name, c.last_name, r.room_number,
            r.room_type, r.ac_type, b.check_in_date, b.check_out_date
     FROM Booking b
     JOIN customer c ON c.customer_id = b.customer_id
     JOIN Rooms r ON r.room_id = b.room_id;

NOTES
- Website branding and location are customized for Gajanan Holiday Home, Tarkarli, Malvan, Sindhudurg.
- This is a learning/demo project. Room categories, room images, facilities and rates are illustrative; confirm all real property details with the owner before publishing. Sample rates are in database seed data.
- Room photos and Google Fonts require an internet connection.
- Bookings are stored locally in MySQL. It is not publicly deployed by this package.
- For public deployment, use a hosted MySQL database and deploy the Node/Express server;
  configure environment variables on the host, and do not expose .env or DB credentials.
- The six selection columns in Booking are retained to match the requested schema.
