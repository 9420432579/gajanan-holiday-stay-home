CREATE DATABASE IF NOT EXISTS hotel_management;
USE hotel_management;

CREATE TABLE IF NOT EXISTS customer (
  customer_id INT PRIMARY KEY AUTO_INCREMENT,
  first_name VARCHAR(100) NOT NULL,
  middle_name VARCHAR(100),
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(100),
  phone VARCHAR(20),
  address VARCHAR(200)
);

CREATE TABLE IF NOT EXISTS Rooms (
  room_id INT PRIMARY KEY AUTO_INCREMENT,
  room_number VARCHAR(10) NOT NULL UNIQUE,
  room_type VARCHAR(30) NOT NULL,
  ac_type VARCHAR(10) NOT NULL,
  price_per_night DECIMAL(10,2) NOT NULL,
  room_status VARCHAR(20) NOT NULL DEFAULT 'Available',
  CONSTRAINT chk_room_type CHECK (room_type IN ('Normal','Deluxe','Superior')),
  CONSTRAINT chk_ac_type CHECK (ac_type IN ('AC','Non-AC')),
  CONSTRAINT chk_room_status CHECK (room_status IN ('Available','Occupied','Maintenance')),
  CONSTRAINT chk_price CHECK (price_per_night >= 0)
);

CREATE TABLE IF NOT EXISTS Booking (
  booking_id INT PRIMARY KEY AUTO_INCREMENT,
  customer_id INT NOT NULL,
  room_id INT NOT NULL,
  Full_day_charge DECIMAL(10,2),
  Day_charge DECIMAL(10,2),
  Night_charge DECIMAL(10,2),
  deluxe_Room VARCHAR(10) NOT NULL DEFAULT 'No',
  Normarl_room VARCHAR(10) NOT NULL DEFAULT 'No',
  Superior_Room VARCHAR(10) NOT NULL DEFAULT 'No',
  deluxe_Room_ac VARCHAR(10) NOT NULL DEFAULT 'No',
  Normarl_room_ac VARCHAR(10) NOT NULL DEFAULT 'No',
  Superior_Room_ac VARCHAR(10) NOT NULL DEFAULT 'No',
  booking_status VARCHAR(30) NOT NULL DEFAULT 'Confirmed',
  check_in_date DATE NOT NULL,
  check_out_date DATE NOT NULL,
  guests INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_booking_customer FOREIGN KEY (customer_id) REFERENCES customer(customer_id),
  CONSTRAINT fk_booking_room FOREIGN KEY (room_id) REFERENCES Rooms(room_id),
  CONSTRAINT chk_booking_dates CHECK (check_out_date > check_in_date),
  CONSTRAINT chk_guests CHECK (guests BETWEEN 1 AND 4),
  CONSTRAINT chk_booking_status CHECK (booking_status IN ('Pending','Confirmed','Cancelled','Checked-in','Completed'))
);

INSERT IGNORE INTO Rooms (room_number, room_type, ac_type, price_per_night) VALUES
('101','Normal','Non-AC',1000.00),
('102','Normal','AC',1500.00),
('201','Deluxe','Non-AC',1500.00),
('202','Deluxe','AC',2000.00),
('301','Superior','Non-AC',2500.00),
('302','Superior','AC',3000.00);

-- Verify schema and sample rooms
SHOW TABLES;
SELECT * FROM Rooms;
