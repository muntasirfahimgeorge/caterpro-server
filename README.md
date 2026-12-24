# CaterPro — Catering Service Management API

**CaterPro** is a full-stack catering service management platform designed to simplify catering operations by connecting customers, catering managers, and administrators through a centralized digital system.

This repository contains the backend REST API, built with **Node.js, Express.js, and MongoDB**. It provides authentication, role-based access control, package management, booking workflows, payment processing, administrative operations, and AI-powered catering recommendations.

\<p align="center">   \*\*Live API:\*\* [https://caterpro-server-1.onrender.com](https://caterpro-server-1.onrender.com) \</p>

---

## Project Overview

| Information         | Details                                                                   |
| ------------------- | ------------------------------------------------------------------------- |
| Project Name        | CaterPro                                                                  |
| Project Type        | Catering Service Management Platform                                      |
| Backend Runtime     | Node.js                                                                   |
| Backend Framework   | Express.js                                                                |
| Database            | MongoDB                                                                   |
| Authentication      | Better Auth                                                               |
| Authorization       | Role-Based Access Control (RBAC)                                          |
| Payment Gateway     | SSLCommerz                                                                |
| AI Integration      | Google Gemini                                                             |
| Deployment          | Render                                                                    |
| Frontend            | Next.js                                                                   |
| Backend Repository  | [CaterPro Server](https://github.com/muntasirfahimgeorge/caterpro-server) |
| Frontend Repository | [CaterPro Client](https://github.com/muntasirfahimgeorge/caterpro-client) |

## Key Features

### 1. Authentication & Authorization

- Secure authentication using Better Auth.
- MongoDB-backed authentication.
- Three user roles: Customer, Catering Manager, and Admin.
- Customer assigned as the default registration role.
- Protected API routes and role-based access control.
- Server-side ownership and permission validation.

### 2. Catering Package Management

- Create, update, and manage catering packages.
- Organize packages by categories.
- Search and filter packages.
- Sort and paginate package results.
- Manage package availability and activation.
- Store package menu items and pricing information.

### 3. Booking Management

- Customers can request catering services.
- Managers can accept or reject booking requests.
- Customers can cancel eligible pending bookings.
- Booking progress tracking:
  - Confirmed
  - Preparation
  - In Progress
  - Completed
- Booking ownership and status transitions are validated on the backend.

### 4. Payment Integration

- SSLCommerz payment gateway integration.
- Secure payment initiation and gateway verification.
- Server-side payment amount calculation.
- Transaction ID and payment amount validation.
- Duplicate payment prevention.
- Payment and booking status synchronization.
- Payment eligibility based on booking status.

**Payment workflow:** Customers can make payment after their booking is completed. Payment verification is handled by the backend rather than trusting frontend payment status.

*Note: SSLCommerz sandbox integration is used for development and testing.*

### 5. AI-Powered Catering Assistant

- Integrated with Google Gemini.
- Provides catering-related assistance.
- Recommends packages based on actual available package data.
- Validates user messages and conversation inputs.
- Handles AI service errors gracefully.
- Keeps API credentials on the backend.

### 6. Admin Management

- Manage users and user roles.
- Monitor catering packages.
- Manage package categories.
- View and manage bookings.
- Monitor payment transactions.
- Access administrative dashboard statistics.

### 7. Additional Features

- Customer and manager profile management.
- Notification management.
- Contact message handling.
- Input validation and error handling.
- Centralized API middleware.

---

## Technology Stack

| Technology    | Purpose                       |
| ------------- | ----------------------------- |
| Node.js       | JavaScript runtime            |
| Express.js    | Backend REST API              |
| MongoDB       | Database                      |
| Better Auth   | Authentication                |
| Zod           | Data validation               |
| SSLCommerz    | Payment processing            |
| Google Gemini | AI assistant                  |
| Helmet        | HTTP security headers         |
| CORS          | Cross-origin resource sharing |
| Morgan        | HTTP request logging          |
| dotenv        | Environment configuration     |

---

## Project Structure

```text
server/
├── src/
│   ├── config/
│   │   ├── auth.js
│   │   ├── database.js
│   │   └── env.js
│   ├── middleware/
│   │   └── auth.middleware.js
│   ├── modules/
│   │   ├── admin/
│   │   ├── assistant/
│   │   ├── bookings/
│   │   ├── categories/
│   │   ├── contact/
│   │   ├── notifications/
│   │   ├── packages/
│   │   ├── payments/
│   │   └── profiles/
│   ├── scripts/
│   ├── app.js
│   └── server.js
├── scripts/
│   └── check-source.js
├── tests/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## Installation & Setup

### Prerequisites

Make sure you have installed:

- Node.js 24 or a compatible supported version
- npm
- MongoDB or MongoDB Atlas
- SSLCommerz sandbox credentials
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/muntasirfahimgeorge/caterpro-server.git
cd caterpro-server
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root and configure the variables using `.env.example` as a reference.

Required configuration includes:

- Server port and environment
- MongoDB connection URI
- Better Auth secret and configuration
- Frontend origin and CORS settings
- Google Gemini API key
- SSLCommerz sandbox credentials and gateway settings

Use the exact variable names defined in `.env.example` and the application environment configuration.

**Important:** Never commit `.env` files, database credentials, API keys, or authentication secrets to a public repository.

### 4. Run the Development Server

```bash
npm run dev
```

The backend will run at:

```text
http://localhost:5000
```

### 5. Run in Production

```bash
npm start
```

---

## Available Scripts

| Command         | Description                                 |
| --------------- | ------------------------------------------- |
| `npm run dev`   | Starts the development server using Nodemon |
| `npm start`     | Starts the production server                |
| `npm test`      | Runs automated tests                        |
| `npm run check` | Checks JavaScript source syntax             |

### Run Tests

```bash
npm test
```

### Check Source Syntax

```bash
npm run check
```

---

## API Endpoints Overview

The backend is organized into modular REST API resources.

| Endpoint             | Description                         |
| -------------------- | ----------------------------------- |
| `/api/health`        | Server health check                 |
| `/api/auth`          | Authentication                      |
| `/api/me`            | Current authenticated user          |
| `/api/packages`      | Catering package operations         |
| `/api/categories`    | Category management                 |
| `/api/bookings`      | Booking operations                  |
| `/api/payments`      | Payment processing and verification |
| `/api/assistant`     | AI catering assistant               |
| `/api/profiles`      | Profile management                  |
| `/api/notifications` | Notification operations             |
| `/api/contact`       | Contact messages                    |
| `/api/admin`         | Administrative operations           |

The corresponding route and controller modules define the supported HTTP methods, request payloads, validation rules, and authorization requirements.

---

## Booking & Payment Workflow

The platform follows a controlled booking and payment lifecycle:

1. A customer selects a catering package.
2. The customer submits a booking request with event details and guest count.
3. A catering manager reviews the request.
4. The manager accepts or rejects the booking.
5. Accepted bookings progress through the event preparation stages.
6. After the event is completed, the customer becomes eligible to pay.
7. The backend calculates the payable amount.
8. SSLCommerz processes the payment.
9. The backend verifies the gateway transaction.
10. A successfully verified payment updates the payment and booking records.

Payment status is controlled by backend verification to prevent unauthorized payment updates and duplicate transactions.

---

## Security & Validation

CaterPro applies multiple security and validation measures:

- Authentication using Better Auth.
- Role-based authorization for protected resources.
- Server-side ownership checks.
- Request validation before processing.
- Secure CORS configuration.
- HTTP security headers using Helmet.
- Backend-only storage of private API credentials.
- Server-side payment amount calculation.
- Gateway transaction verification.
- Duplicate payment protection.

---

## Deployment

The backend API is deployed on **Render**.

| Resource             | URL                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| Live Backend         | [https://caterpro-server-1.onrender.com](https://caterpro-server-1.onrender.com)                       |
| Health Check         | [https://caterpro-server-1.onrender.com/api/health](https://caterpro-server-1.onrender.com/api/health) |
| Frontend Application | [https://caterpro-client-eight.vercel.app/](https://caterpro-client-eight.vercel.app/)                 |

Production environment variables are configured through the hosting provider. Sensitive credentials are not included in the repository.

---

## Related Repository

CaterPro is maintained in two separate repositories:

- **Frontend:** [caterpro-client](https://github.com/muntasirfahimgeorge/caterpro-client)
- **Backend:** [caterpro-server](https://github.com/muntasirfahimgeorge/caterpro-server)

---

## Academic Project

CaterPro was developed as a full-stack software engineering project to demonstrate practical implementation of REST API development, database management, authentication, authorization, payment gateway integration, and AI-assisted application features.

---

\<p align="center">
&#x20; \*\*CaterPro — Making Catering Management Simpler.\*\*
\</p>
