# FoodWise – Food Waste Prediction and Prevention Platform

> A little more mindful, every day.

FoodWise helps canteens, hostels and restaurants reduce avoidable food waste. It provides expiry-aware inventory management, daily food records, historical demand estimation, recipe-based stock management, financial impact tracking and practical waste-prevention recommendations.

FoodWise uses transparent, rule-based calculations rather than machine learning. It helps users understand what is happening to their food inventory and make better preparation decisions.

## How FoodWise Works

1. Add ingredients with quantities, costs and expiry dates.
2. Create recipes using available ingredients.
3. Review historical demand estimates and Action Centre recommendations.
4. Confirm recipe preparation and deduct stock using FEFO.
5. Record prepared, consumed, discarded, donated and repurposed food.
6. Review financial impact and analytics to understand food waste.

## Screenshots

### Overview

![FoodWise Overview](docs/screenshots/overview.png)

### Inventory Management

![FoodWise Inventory](docs/screenshots/inventory.png)

### Stock & Alerts

![FoodWise Stock and Alerts](docs/screenshots/stock-alerts.png)

### Food Records

![FoodWise Food Records](docs/screenshots/records.png)

### Demand Estimation

![FoodWise Demand Estimation](docs/screenshots/estimation.png)

## Features

- **Authentication** – User registration and login, bcrypt password hashing, JWT authentication and protected routes.
- **Inventory Management** – Add, edit and delete ingredients, manage categories and units, track expiry dates and view inventory summaries.
- **Expiry Tracking** – Identify fresh, expiring and expired inventory batches.
- **Daily Food Records** – Record prepared, consumed, discarded, donated and repurposed quantities with meal slots and quantity validation.
- **Demand Estimation** – Estimate demand using historical consumption records for the same weekday, with a fallback to recent records when history is limited.
- **Overview Dashboard** – View preparation, consumption, waste rate, recent trends, frequently wasted meals and inventory attention items.
- **Waste Prevention Guidance** – Identify expiry risks, over-preparation and meals with higher waste.
- **Recipe Management** – Create recipes with ingredient quantities per portion and calculate requirements for planned portions.
- **FEFO Stock Deduction** – Deduct ingredients from the batch with the earliest expiry date first. Expired batches are excluded from usable stock.
- **Preparation Validation** – Check required ingredients and available quantities before confirming recipe preparation.
- **Use-It-Up Recommendations** – Recommend recipes that can use ingredients approaching expiry.
- **Stock & Alerts** – Configure minimum stock levels, identify low-stock ingredients and view stock movement history.
- **Action Centre** – Bring expiry risks, low-stock alerts, over-preparation warnings and recipe recommendations together in one place.
- **Financial Impact** – Separate recorded discarded-food and expired-stock costs from estimated savings and diverted-food values.
- **Analytics Dashboard** – Display waste trends, financial impact, meal-wise waste, meal-slot data, inventory usage and prevention performance.
- **Demo Data Seeder** – Generate sample data using `npm run seed`.
- **Responsive Interface** – A clean interface with consistent visual design, sidebar navigation and a restrained green and warm-neutral colour palette.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, JavaScript, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| Testing | Node.js built-in test runner (`node:test`) |
| Charts | SVG and CSS |

## Architecture

FoodWise follows a modular client-server architecture.

```text
React + Vite Frontend
        |
        | HTTP requests
        v
Express.js API
        |
        v
Controllers
        |
        v
Validation and Services
        |
        v
Mongoose Models
        |
        v
MongoDB
```

Frontend modules are organised under `client/src/features/`. Backend functionality is separated into modules under `server/src/modules/`.

Controllers handle HTTP requests, validation checks input, services contain business logic, and Mongoose models manage database operations.

## Installation and Setup

### Prerequisites

- Node.js and npm
- MongoDB (local installation or a MongoDB connection URI)
- Git

### 1. Clone the repository

```bash
git clone https://github.com/MirudulaS/FoodWise.git
cd FoodWise
```

### 2. Configure the backend environment

The environment template is located in the project root. Create the backend environment file inside the `server` directory.

Using PowerShell:

```powershell
cd server
Copy-Item ..\.env.example .env
```

Using a Bash terminal:

```bash
cd server
cp ../.env.example .env
```

Open `server/.env` and configure the following values:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=your_mongodb_connection_uri
JWT_SECRET=your_unique_secret
JWT_EXPIRES_IN=1d
```

Replace the MongoDB URI and JWT secret with your own values. Never commit the actual `.env` file.

### 3. Install backend dependencies

Run from the `server` directory:

```bash
npm install
```

### 4. Install frontend dependencies

Open another terminal from the project root:

```bash
cd client
npm install
```

### 5. Optional: Load Demo Data

Open a terminal in the project root, navigate to the `server` directory, and run:

```bash
npm run seed
```

The seed script creates:

- 7 inventory items.
- 2 sample recipes.
- 3 minimum-stock thresholds.
- 17 stock movements.
- 87 daily food records.
- 1 demo user account.

**Demo Login Credentials**

| Field    | Value               |
|----|-----|                     |
| Email    | `demo@foodwise.app` |
| Password | `Demo@12345`        |

**Note:** The seed script deletes and recreates the existing demo user with this email. Run it only when you intend to reset the demo account and its sample data.


### 6. Start the application

Start the backend from the `server` directory:

```bash
npm run dev
```

Start the frontend from the `client` directory in another terminal:

```bash
npm run dev
```

Open the frontend URL displayed in the terminal, usually:

`http://localhost:5173`

## Testing and Build

### Backend automated tests

Run from the `server` directory:

```bash
npm test
```
### Backend automated tests

Run from the `server` directory:

```bash
npm test
```

### Frontend production build

Run from the `client` directory:

```bash
npm run build
```

During development, 59 backend automated tests were reported as passing, and the frontend production build completed successfully.

The automated backend tests use mocked database models. Manual integration testing was also performed using the configured MongoDB application.

## Dashboard and Analytics

The Overview dashboard provides:

- Preparation and consumption summaries.
- Waste rate and inventory attention indicators.
- A seven-day consumption and waste chart.
- Frequently wasted meals.
- Expiry and waste-prevention recommendations.

The Analytics section provides:

- Weekly waste trends.
- Weekly financial impact.
- Meal-wise and meal-slot-wise waste.
- Inventory usage.
- Diversion and waste performance.

Reporting periods are fixed by the individual dashboard views rather than controlled by a single global date-range selector.

## Demand Estimation

FoodWise uses historical consumption to estimate future demand.

1. It searches for previous records matching the meal and unit.
2. It first uses up to five recent records from the same weekday.
3. If fewer than three same-weekday records are available, it falls back to up to seven recent previous records.
4. At least three records are required to calculate an estimate.
5. If sufficient history is unavailable, the application indicates that more data is needed.

The estimate is an average of historical consumption. Potential surplus is calculated by comparing planned preparation with estimated demand.

These values are estimates, not guaranteed demand.

## Recipes and FEFO

Recipes contain ingredients and their required quantities per portion.

Before preparation, FoodWise checks:

- Required ingredient quantities.
- Available usable stock.
- Any ingredient shortage.
- Estimated recipe cost, when pricing information is available.

When preparation is confirmed, inventory is deducted using **FEFO (First Expiry, First Out)**. This means the batch with the earliest expiry date is used first.

Expired batches are excluded from usable inventory.


## Stock Management
### Alert Rules

- **Expiring Soon:** The Action Centre flags ingredients with expiry dates within the next 3 days.
- **Expired Stock:** Ingredients past their expiry date are identified separately and excluded from usable stock.
- **Low Stock:** An alert appears when usable stock falls below the minimum quantity configured for that ingredient and unit.

Minimum stock thresholds are configurable rather than fixed globally.


## Financial Impact

Financial Impact distinguishes recorded costs from estimates.

**Actual costs:**

- Discarded food valued using the saved recipe cost.
- Expired priced inventory.
- Total actual loss.

**Estimates:**

- Donated-food value.
- Repurposed-food value.
- Potential savings from better preparation planning.

Meals without a matching priced recipe are not included in the valued discarded-food total. The application explains these assumptions so users can interpret the figures correctly.


## API Reference

All application API endpoints use the `/api` prefix. Except for registration and login, the endpoints below require JWT authentication.

### 1. Health API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Checks server health |

### 2. Authentication API

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Registers a new user |
| POST | `/api/auth/login` | Authenticates a user |
| GET | `/api/auth/me` | Returns the authenticated user's details |

### 3. Inventory API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/inventory` | Lists inventory items |
| GET | `/api/inventory/summary` | Returns inventory summary |
| POST | `/api/inventory` | Adds an inventory item |
| PUT | `/api/inventory/:id` | Updates an inventory item |
| DELETE | `/api/inventory/:id` | Deletes an inventory item |

### 4. Daily Food Records API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/records` | Lists daily food records |
| POST | `/api/records` | Creates a food record |
| POST | `/api/records/estimate` | Estimates demand and surplus |
| PUT | `/api/records/:id` | Updates a food record |
| DELETE | `/api/records/:id` | Deletes a food record |

### 5. Recipes API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/recipes` | Lists recipes |
| GET | `/api/recipes/recommendations` | Returns recipe recommendations |
| POST | `/api/recipes` | Creates a recipe |
| PUT | `/api/recipes/:id` | Updates a recipe |
| DELETE | `/api/recipes/:id` | Deletes a recipe |
| POST | `/api/recipes/:id/check` | Checks ingredient availability |
| POST | `/api/recipes/:id/prepare` | Prepares a recipe and deducts inventory using FEFO |

### 6. Dashboard and Analytics API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/dashboard/overview` | Returns dashboard overview data |
| GET | `/api/dashboard/ledger` | Returns financial ledger data |
| GET | `/api/dashboard/analytics` | Returns analytics data |
| GET | `/api/dashboard/actions` | Returns action centre recommendations |

### 7. Stock Management API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/stock/movements` | Lists stock movement history |
| GET | `/api/stock/alerts` | Returns stock alerts |
| GET | `/api/stock/thresholds` | Lists minimum-stock thresholds |
| PUT | `/api/stock/thresholds` | Creates or updates a stock threshold |
| DELETE | `/api/stock/thresholds/:id` | Removes a stock threshold |


### Authentication

- `POST /api/auth/register` – Register a user.
- `POST /api/auth/login` – Authenticate a user.
- `GET /api/auth/me` – Retrieve the authenticated user's profile.

Passwords are hashed using bcryptjs. Authentication middleware verifies JWTs and provides the authenticated user ID to protected routes.

### Inventory

- `GET /api/inventory` – List inventory.
- `POST /api/inventory` – Add an inventory item.
- `PUT /api/inventory/:id` – Update an inventory item.
- `DELETE /api/inventory/:id` – Delete an inventory item.
- `GET /api/inventory/summary` – Retrieve inventory summaries.

### Daily Records

- `GET /api/records` – Retrieve food records.
- `POST /api/records` – Create a food record.
- `PUT /api/records/:id` – Update a food record.
- `DELETE /api/records/:id` – Delete a food record.
- `POST /api/records/estimate` – Estimate demand.

Daily records support:

- `mealName`
- `date`
- `mealSlot`
- `preparedQuantity`
- `consumedQuantity`
- `wastedQuantity`
- `donatedQuantity`
- `repurposedQuantity`
- `unit`

The quantity validation rule is:

```text
consumedQuantity
+ wastedQuantity
+ donatedQuantity
+ repurposedQuantity
<= preparedQuantity
```

Remaining quantity is derived from preparation minus consumption and all recorded leftover classifications.

### Recipes

- `GET /api/recipes` – List recipes.
- `POST /api/recipes` – Create a recipe.
- `PUT /api/recipes/:id` – Update a recipe.
- `DELETE /api/recipes/:id` – Delete a recipe.
- `GET /api/recipes/recommendations` – Retrieve recipe recommendations.
- `POST /api/recipes/:id/check` – Check ingredient availability.
- `POST /api/recipes/:id/prepare` – Confirm recipe preparation.

### Dashboard and Insights

- `GET /api/dashboard/overview` – Retrieve dashboard summaries.
- `GET /api/dashboard/ledger` – Retrieve financial impact information.
- `GET /api/dashboard/analytics` – Retrieve analytics data.
- `GET /api/dashboard/actions` – Retrieve Action Centre recommendations.

### Stock

- `GET /api/stock/movements` – Retrieve stock movement history.
- `GET /api/stock/alerts` – Retrieve stock alerts.
- `GET /api/stock/thresholds` – Retrieve minimum stock thresholds.
- `PUT /api/stock/thresholds` – Configure a minimum stock threshold.
- `DELETE /api/stock/thresholds/:id` – Remove a threshold.


## AI Development Experience – Code0

I used the Code0 VS Code extension during the development of FoodWise to assist with application understanding, feature implementation, frontend development, debugging and testing.

Code0 helped me work through different parts of the MERN application. I reviewed the suggested changes, verified the implementation and tested the application workflows to ensure the features worked as expected.

### Development Activities and Independent Verification

#### 1. User Authentication

- **Task:** Implemented user authentication for the FoodWise application.
- **Code0 Assistance:** Used Code0 to assist with authentication-related frontend and backend implementation.
- **Independent Verification:** Reviewed the authentication workflow and manually tested user registration and login.
- **Final Outcome:** Implemented an authentication workflow that allows registered users to access the application.

#### 2. Inventory Management

- **Task:** Developed the inventory management functionality.
- **Code0 Assistance:** Used Code0 to assist with inventory features and integration between the React frontend, Express APIs and MongoDB.
- **Independent Verification:** Manually tested inventory operations and checked whether changes were correctly reflected in the application.
- **Final Outcome:** Implemented functionality to manage food ingredients and track their quantities, prices and expiry dates.

#### 3. Daily Records and Demand Estimation

- **Task:** Implemented daily food records and demand estimation.
- **Code0 Assistance:** Used Code0 to assist with the daily records workflow and historical-data-based demand estimation.
- **Independent Verification:** Reviewed the calculation logic and manually tested the relevant workflows using food record data.
- **Final Outcome:** Enabled users to record food preparation, consumption and wastage, and estimate future demand using a rule-based approach.

#### 4. Analytics Section

- **Task:** Developed the FoodWise analytics functionality.
- **Code0 Assistance:** Used Code0 to assist with analytics implementation and data handling.
- **Independent Verification:** Reviewed the calculations and checked whether the displayed analytics were consistent with the underlying application data.
- **Final Outcome:** Added analytics functionality to help users understand food management activities and waste-related information.

#### 5. Frontend UI Redesign

- **Task:** Redesigned the existing React/Vite frontend.
- **Code0 Assistance:** Used Code0 to improve dashboard visuals, SVG icons, responsive layouts and the presentation of inventory, records and estimation pages.
- **Independent Verification:** Checked the redesigned frontend in the browser and tested existing application workflows to ensure authentication, API integration and core functionality were preserved.
- **Final Outcome:** Improved the application's visual consistency, usability and responsive presentation while preserving its existing functionality.

### Independent Testing and Verification

I independently verified the implementation rather than relying only on Code0-generated changes.

- **Manual Testing:** Personally tested the major application workflows through the browser, including user registration, login, inventory management, recipe management, daily food records, demand estimation, analytics and financial impact.
- **Functional Verification:** Checked whether user actions produced the expected results and whether data was correctly displayed and updated in the application.
- **Automated Testing:** Ran the backend automated test suite to check application functionality and identify potential issues. During development, 59 backend automated tests passed.
- **Code Review:** Reviewed the implementation and verified that authentication, API integration, calculations and core application functionality were preserved.

I used Code0 as a development assistant while taking responsibility for reviewing, testing and verifying the final implementation.

### Debugging Example

During UI verification, a broad CSS selector was affecting icon elements inside dashboard summary cards. This caused icons to appear grey, become misaligned and receive unwanted spacing.

The styling rule was narrowed to target only the relevant detail text. The updated interface was then checked to confirm that the icons displayed correctly.

## Known Limitations

- Demand estimation uses historical averages and is not a machine-learning forecast.
- Estimation accuracy depends on the quality and quantity of recorded data.
- Quantities are grouped by unit; automatic conversion between units such as kilograms and grams is not supported.
- Analytics reporting periods are fixed by individual views.
- Browser and responsive UI testing is manual; automated UI tests are not included.
- Stock deductions are applied batch by batch without a database transaction.
- Stock movement logging is best-effort.
- Movement history covers changes made after the movement-history feature was introduced.
- Financial values depend on entered inventory costs and matching saved recipe prices.
- Meals without a matching recipe price are not valued in discarded-food costs.
- The application is designed for individual user accounts and does not currently provide multi-kitchen roles or permissions.

## Future Improvements

- Automated frontend and end-to-end testing.
- Transaction-based inventory updates.
- Configurable analytics reporting periods.
- More advanced demand estimation using additional historical factors.
- Multi-kitchen and role-based access support.

## Repository

GitHub: https://github.com/MirudulaS/FoodWise