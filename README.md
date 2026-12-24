# CaterPro Backend API

Express.js REST API for the CaterPro Catering Service Management Platform.

## Features
- BetterAuth authentication with MongoDB.
- Customer, manager and admin role-based authorization.
- Catering package and category management.
- Booking creation and event progress management.
- SSLCommerz sandbox payment integration and server-side verification.
- Gemini AI catering assistant.
- User profiles and notifications.
- Admin user, package, category, booking and payment management.
- Input validation and centralized error handling.

## Technology Stack
- Node.js 24+
- Express.js
- MongoDB
- BetterAuth
- Zod
- SSLCommerz
- Google Gemini

## Installation

Requirements: Node.js 24+ and npm.

Install dependencies:
npm install

Create a private `.env` file using `.env.example` as a reference. Configure MongoDB, BetterAuth, frontend URL, Gemini and payment settings.

Start development:
npm run dev

Run tests:
npm test

Run syntax checks:
npm run check

## API Base URL
Production: https://caterpro-server-1.onrender.com

## Main API Routes
- `/api/health` – Server health.
- `/api/auth` – Authentication.
- `/api/packages` – Catering packages.
- `/api/categories` – Package categories.
- `/api/bookings` – Customer and manager bookings.
- `/api/payments` – Payment operations.
- `/api/assistant` – AI assistant.
- `/api/profiles` – User profiles.
- `/api/notifications` – Notifications.
- `/api/admin` – Admin operations.
- `/api/contact` – Contact messages.

## Environment Variables
See `.env.example` for the required configuration keys. Never commit actual secrets or credentials.

## Payment Security
Payment amounts are calculated by the backend. SSLCommerz callbacks are verified server-to-server before booking payment status is updated. Sandbox mode is used for testing.

## Testing
Run `npm test` to execute automated validation tests.

## Related Repository
Frontend: https://github.com/muntasirfahimgeorge/caterpro-client

## Project
CaterPro – Assignment 10