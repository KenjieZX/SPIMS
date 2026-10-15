# SPIMS — Smart Poultry Inventory Management System

SPIMS is a web-based inventory management system for cold-storage frozen
chicken products, built for **BIT304 Final Year Project** at HELP University.
It combines a role-based MERN stack application with a YOLOv8-based computer
vision module that automatically counts frozen chicken products in cold
storage trays — replacing manual tray counts with AI-assisted detection.

> **Scope note:** SPIMS counts frozen chicken products in cold storage, not
> live poultry. That distinction is the identified research gap this project
> addresses.

## Project context

| | |
|---|---|
| **Course** | BIT304 — Final Year Project |
| **Institution** | HELP University (February 2026 intake) |
| **Team** | Kenjie Felix Ivander, Davian Elvigo |
| **Supervisor** | Mr. Yudi Agusta, Ph.D. |

## Features

- **Role-based access control** — Admin, Staff, and Buyer roles with distinct
  permissions enforced at the API layer
- **Inventory dashboard** — live stock levels, low-stock alerts, pending
  order counts
- **Stock management** — view stock, manual quantity adjustment with a
  logged reason (e.g. AI count correction, physical recount)
- **Order management** — view, update, and publicly track order status
  through a Packaging → Ready for Collection → Sent pipeline
- **AI-assisted stock counting** *(in progress)* — YOLOv8 + OpenCV object
  detection to count frozen product units in cold storage trays
- **WhatsApp-based ordering** *(in progress)* — order intake via the
  WhatsApp Business API
- **QR-based payment** *(in progress)*

## Tech stack

**Frontend** — React 19, Vite, React Router, Axios, Barlow / Barlow
Condensed / JetBrains Mono

**Backend** — Node.js, Express 5, Mongoose, JWT authentication,
role-based middleware

**Database** — MongoDB Atlas

**AI module** — Python, YOLOv8, OpenCV *(separate service, in progress)*

## Project structure

```
SPIMS/
├── frontend/               React + Vite web client
│   ├── public/
│   └── src/
│       ├── assets/         Images and static assets
│       ├── components/
│       │   ├── layout/     Sidebar, AppLayout
│       │   └── ui/         Button, Card, Badge, StatCard, etc.
│       ├── context/        AuthContext (session state)
│       ├── pages/          Route-level views
│       ├── services/       Axios API client
│       └── styles/         Design tokens and shared patterns
│
├── backend/                Express REST API
│   ├── config/             Database connection
│   ├── controllers/        Route handlers
│   ├── middleware/         Auth (JWT) and role-authorization guards
│   ├── models/             Mongoose schemas (User, Product, Order)
│   ├── routes/             Express routers
│   ├── seed.js             Seed script — users
│   └── seedProducts.js     Seed script — products
│
└── README.md
```

## Use cases

Work is split across three iterations between the two team members.

| Iteration | Kenjie | Davian | Goal |
|---|---|---|---|
| **1 — The Core** ✅ | Login · Manage Users · View Inventory Dashboard · Update Order Status · Track Order Status | Logout · Register Buyer · View Stock List · Update Stock Manually · View Order List | Stability: RBAC and basic CRUD for stock and orders |
| **2 — Integrations** | Stock-In (AI Counting) · Stock Opname (AI) · Place Order via WhatsApp | Generate QR Payment · Verify Payment · View My Orders (Buyer Portal) | Connectivity: YOLO model and WhatsApp Business API |
| **3 — The Audit** | View Order History | View Stock History | Accountability: transaction logs and auditability |

## Getting started

### Prerequisites

- Node.js 18+
- A MongoDB Atlas cluster (or a local MongoDB instance)

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/SPIMS.git
cd SPIMS

cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure environment variables

Each app has its own `.env.example`. Copy and fill in real values —
**never commit your actual `.env` files.**

```bash
# backend/.env
cp backend/.env.example backend/.env

# frontend/.env
cp frontend/.env.example frontend/.env
```

`backend/.env` requires:

| Variable | Description |
|---|---|
| `PORT` | Port the Express server listens on (default `5000`) |
| `MONGO_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Long, random string used to sign JWTs |
| `JWT_EXPIRES_IN` | Token expiry, e.g. `7d` |

`frontend/.env` requires:

| Variable | Description |
|---|---|
| `VITE_API_URL` | Base URL of the backend API, e.g. `http://localhost:5000/api` |

### 3. Seed the database (optional)

```bash
cd backend
npm run seed           # admin + staff users
npm run seed:products  # products
npm run seed:orders    # demo buyer + sample orders (run after products)
```

### 4. Run the app

```bash
# Terminal 1 — backend
cd backend
npm run dev

# Terminal 2 — frontend
cd frontend
npm run dev
```

The frontend runs at `http://localhost:5173` by default; the backend at
`http://localhost:5000`.

## API overview

All protected routes require `Authorization: Bearer <token>`.

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Login |
| POST | `/api/auth/logout` | Authenticated | Logout |
| POST | `/api/users/register-buyer` | Admin | Register Buyer |
| GET | `/api/users` | Admin | Manage Users — list |
| POST | `/api/users/staff` | Admin | Manage Users — add staff |
| PUT | `/api/users/:id` | Admin | Manage Users — edit |
| PATCH | `/api/users/:id/deactivate` | Admin | Manage Users — deactivate |
| GET | `/api/products/dashboard` | Admin, Staff | Inventory dashboard |
| GET | `/api/products` | Admin, Staff | Stock list |
| PUT | `/api/products/:id/stock` | Admin, Staff | Update stock manually (logged to `StockLog`) |
| GET | `/api/orders` | Admin, Staff | Order list |
| PUT | `/api/orders/:id/status` | Admin, Staff | Update order status |
| GET | `/api/orders/track/:orderId` | Public | Track order status |
| GET | `/api/health` | Public | Health check |

Orders can be opened directly by link: `/track/<orderId>` on the frontend.

## Design system

SPIMS's interface follows a **cold-chain operations console** visual
identity: a navy/steel-blue palette with an ice-cyan accent for live/active
states, Barlow Condensed for display type, and JetBrains Mono for
quantities, IDs, and timestamps — reinforcing the feel of a warehouse data
console rather than a generic dashboard. Design tokens live in
`frontend/src/styles/tokens.css`.

## Roadmap

- [x] Iteration 1 — core RBAC, stock and order management
- [ ] YOLOv8 tray-counting module integration
- [ ] WhatsApp Business API ordering flow
- [ ] QR code payment integration
- [ ] TypeScript migration — planned as a dedicated pass once Iteration 1
      is stable, ahead of Iteration 2
- [ ] Iteration 2 scope (Final Year Project 2)

## Academic AI usage disclosure

This project uses AI tooling (Claude) for code review, refactoring
assistance, and UI/UX design guidance, in accordance with HELP University's
AI policy. Where required, AI tool usage is cited in APA format in the
accompanying academic documentation.

## License

This is an academic project submitted for BIT304 Final Year Project at
HELP University. All rights reserved by the authors.
