# ReClaim 360

**Lost Something? Let's Bring It Back.**

ReClaim 360 is an AI-powered intelligent lost-and-found management platform and **Digital Chain-of-Custody Network** built for colleges, universities, offices, transport hubs, and organisations.

## Key Features

- **Role-Based Dashboards** — Separate portals for Normal Users, Institution Staff, and Central Administrators.
- **AI-Powered Intelligent Matching** — Google Gemini API semantic matching with an automatic hybrid heuristic fallback when `GEMINI_API_KEY` is omitted.
- **Secure Ownership Verification** — Private verification questions and supporting proof hidden from public listings.
- **Append-Only Digital Chain-of-Custody** — Tamper-evident, SHA-256 hash-linked chronological ledger preventing silent modification or deletion of historical records.
- **Institution-to-Institution Transfers** — Multi-step transfer workflow (`Requested → Approved → In Transit → Received`).
- **One-Time QR Handover System** — Cryptographically random expiring collection tokens with server-side validation and atomic invalidation upon handover.
- **Fraud Risk Indicators** — Rule-based claim risk scoring that flags unusual activity for human review (never auto-rejects).
- **Real-Time Notifications** — Socket.io powered live alerts and dashboard refreshes.
- **Analytics** — Real MongoDB-backed Recharts visualisations on the Admin Dashboard.
- **Light & Dark Themes** — Modern SaaS UI built with React, Tailwind CSS, Framer Motion, and Lucide Icons.

## Project Structure

```
reclaim 360/
├── server/   # Node.js + Express + Mongoose + Socket.io + Gemini AI + QR
└── client/   # React + Vite + Tailwind CSS + Framer Motion + Recharts
```

## Quick Start (Local Development)

### 1. Configure Environment Variables

Copy the example env files:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Set `MONGODB_URI` to your MongoDB Atlas connection string (or local MongoDB).  
`GEMINI_API_KEY` and Cloudinary credentials are optional — the backend gracefully falls back to the hybrid attribute matching engine and local `/uploads` storage when unset.

### 2. Install Dependencies

```bash
npm run install:all
```

### 3. Seed Demo Data (Optional)

```bash
npm run seed
```

Demo accounts created by the seed script (password: `Demo@1234`):
- **Admin:** `admin@reclaim360.com`
- **Staff (NIT Campus):** `staff@nitcampus.edu`
- **Staff (Metro Central):** `staff@metrocentral.org`
- **User:** `user@reclaim360.com`

### 4. Run Backend & Frontend

In two terminals:

```bash
npm run dev:server
```

```bash
npm run dev:client
```

Open **http://localhost:5173**.

## Deployment

- **Frontend (Vercel):** Set root directory to `client`, build command `npm run build`, output directory `dist`, and configure `VITE_API_URL` and `VITE_SOCKET_URL`.
- **Backend (Render / Railway):** Set root directory to `server`, build command `npm install`, start command `npm start`, and configure `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CLIENT_URL`, and optional `GEMINI_API_KEY` / Cloudinary env vars.
