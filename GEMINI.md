# Project Overview

This is a comprehensive food ordering system built as a Google Apps Script web application. It provides a customer-facing interface for browsing a menu and placing orders, and an administrative backend for managing orders and menu items. The application uses a Google Sheet as its database.

## Key Technologies

*   **Backend:** Google Apps Script (`Code.js`)
*   **Frontend:** HTML, CSS, JavaScript (served via Apps Script)
*   **Database:** Google Sheets
*   **Deployment:** Deployed as a Google Apps Script web app.

## Architecture

The project is structured as a web application with a distinct frontend and backend, all hosted within the Google Apps Script environment.

*   **`Code.js` (Backend):** This is the server-side logic. It handles all business logic, including:
    *   Serving the correct HTML file (`Index.html` for customers, `Admin.html` for admins) based on URL parameters.
    *   Providing a set of functions exposed to the frontend via `google.script.run`. These functions handle data retrieval, manipulation, and storage in the Google Sheet.
    *   Managing user authentication, order processing, and menu management.

*   **`Index.html` (Customer Frontend):** A single-page application that provides the user interface for customers. It allows users to:
    *   View the menu, filtered by category.
    *   View item details and customize orders.
    *   Add items to a shopping cart (state is managed in `localStorage`).
    *   Checkout and place an order.
    *   Register, log in, and manage their profile.
    *   View their order history.

*   **`Admin.html` (Admin Frontend):** A separate single-page application for restaurant staff. Its features include:
    *   A password-protected login.
    *   A dashboard with key metrics (e.g., revenue, order volume).
    *   A comprehensive order management view to track and update order statuses.
    *   A menu management interface to add, edit, and delete food items.

*   **Google Sheet (Database):** The application uses a Google Sheet with the ID `1AjP3TVI3AAQmfzDHbAl_S_rVFYCWeZUU1x5MQyGVR-o`. It contains the following sheets:
    *   `Menu`: Stores all food items, including details like price, category, and availability.
    *   `Users`: Stores customer information and credentials.
    *   `Orders`: A log of all placed orders.
    *   `Settings`: Key-value pairs for application settings like delivery fees and tax rates.

## Building and Running

This project is designed to be deployed and run using the Google Apps Script platform and `clasp`, the command-line interface for Apps Script.

1.  **Prerequisites:**
    *   `clasp` installed and configured (`npm install -g @google/clasp`).
    *   Authenticated with your Google account (`clasp login`).

2.  **Deployment:**
    *   To push the files to your Apps Script project, run:
        ```bash
        clasp push
        ```
    *   To deploy the project as a web app, run:
        ```bash
        clasp deploy
        ```
    This will provide a URL to access the web application.

3.  **Local Development:**
    *   While the backend logic must run on Google's servers, you can open the `Index.html` and `Admin.html` files in a local browser for UI development. However, backend calls via `google.script.run` will not work locally and will require a `clasp push` to test.

## Development Conventions

*   **Backend API:** The `Code.js` file acts as an API for the frontends. All functions intended to be called from the client-side are exposed globally.
*   **State Management:** The customer-facing application (`Index.html`) uses `localStorage` to persist the user's session (`fo_user`) and shopping cart (`fo_cart`).
*   **Styling:** The project uses a consistent, modern styling with custom CSS variables, indicating a design system approach. It leverages Font Awesome for icons.
*   **Routing:** Simple client-side routing is implemented by showing and hiding `div` elements with the class `page`. A `doGet(e)` function on the server handles the initial serving of either the customer or admin page based on the `page` URL parameter.
*   **Security:** Password hashing is performed on the server-side in `Code.js` for user registration. The admin panel has a simple password check.
