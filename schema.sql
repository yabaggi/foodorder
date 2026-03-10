-- This file defines the database schema.
-- Use `npx wrangler d1 execute food-order-db --file=./schema.sql` to apply it.

DROP TABLE IF EXISTS Settings;
DROP TABLE IF EXISTS Orders;
DROP TABLE IF EXISTS Users;
DROP TABLE IF EXISTS Menu;

CREATE TABLE Menu (
  ID TEXT PRIMARY KEY,
  Category TEXT,
  Category_ar TEXT,
  Name TEXT NOT NULL,
  Name_ar TEXT,
  Description TEXT,
  Description_ar TEXT,
  Price REAL NOT NULL,
  ImageURL TEXT,
  ImageURL_ar TEXT,
  Available INTEGER DEFAULT 1, -- 1 for TRUE, 0 for FALSE
  Customizations TEXT         -- Storing as a JSON string
);

CREATE TABLE Users (
  ID TEXT PRIMARY KEY,
  Name TEXT NOT NULL,
  Name_ar TEXT,
  Email TEXT NOT NULL UNIQUE,
  Phone TEXT,
  PasswordHash TEXT NOT NULL,
  Address TEXT,
  Address_ar TEXT,
  CreatedAt TEXT NOT NULL
);

CREATE TABLE Orders (
  ID TEXT PRIMARY KEY,
  UserID TEXT,
  UserName TEXT NOT NULL,
  UserEmail TEXT NOT NULL,
  UserPhone TEXT,
  Items TEXT NOT NULL,          -- Storing as a JSON string of items
  Subtotal REAL NOT NULL,
  DeliveryFee REAL,
  Tax REAL,
  Total REAL NOT NULL,
  Status TEXT NOT NULL,
  OrderType TEXT,
  Address TEXT,
  Notes TEXT,
  CreatedAt TEXT NOT NULL,
  UpdatedAt TEXT NOT NULL
);

CREATE TABLE Settings (
  Key TEXT PRIMARY KEY,
  Value TEXT,
  Value_ar TEXT
);
