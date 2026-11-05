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

- **WhatsApp-first buyers** — a buyer's WhatsApp number is required and email is
  optional; numbers are stored in international format so incoming WhatsApp
  messages can be matched to buyers, and buyers can sign in with it
- **Role-based access control** — Admin, Staff, and Buyer roles with distinct
  permissions enforced at the API layer
- **Inventory dashboard** — live stock levels, low-stock alerts, pending
  order counts
- **Stock management** — view stock, manual quantity adjustment with a
  logged reason (e.g. AI count correction, physical recount)
- **Audit trail** — Stock History (every manual adjustment, AI stock-in and opname with
  who, when and why) and Order History (full status timeline and payment records per
  order), both filterable and exportable to CSV
- **Order management** — view, update, and publicly track order status
  through a Packaging → Ready for Collection → Sent pipeline
- **QR payment** — QRIS codes generated per order with the exact amount; buyers tap "I've paid", staff verify against their bank/e-wallet
- **Buyer portal** — buyers sign in to see their own orders, live status, and pay
- **AI Stock-In and Stock Opname** — photograph a delivery or a freezer shelf, a
  YOLOv8 service counts the pieces and draws boxes on the photo, and staff
  review and confirm the figure before stock changes. Every change is logged
- **WhatsApp-based ordering** *(in progress)* — order intake via the
  WhatsApp Business API

## Tech stack

**Frontend** — React 19, Vite, React Router, Axios, Barlow / Barlow
Condensed / JetBrains Mono

**Backend** — Node.js, Express 5, Mongoose, JWT authentication,
role-based middleware

**Database** — MongoDB Atlas

**AI module** — Python, FastAPI, YOLOv8 (Ultralytics), OpenCV — a separate
service in `ai-service/` that the backend calls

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
├── ai-service/             Python YOLOv8 counting service (FastAPI)
│   ├── app/                Detector, annotation, API
│   ├── training/           Dataset config, train + count-accuracy scripts
│   └── tests/
│
├── backend/                Express REST API
│   ├── config/             Database connection
│   ├── controllers/        Route handlers
│   ├── middleware/         Auth (JWT), role guards, image upload
│   ├── services/           Order, payment and AI-service logic
│   ├── utils/              QRIS builder, helpers
│   ├── models/             Mongoose schemas (User, Product, Order, Payment, StockLog)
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
| **2 — Integrations** 🚧 | Stock-In (AI Counting) · Stock Opname (AI) · Place Order via WhatsApp | Generate QR Payment · Verify Payment · View My Orders (Buyer Portal) | Connectivity: YOLO model and WhatsApp Business API |
| **3 — The Audit** ✅ | View Order History | View Stock History | Accountability: transaction logs and auditability |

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
| `AI_SERVICE_URL` | URL of the AI counting service, e.g. `http://localhost:8000` |
| `QRIS_STATIC` | *(optional)* The merchant's static QRIS string. With it, real dynamic QRIS codes are issued; without it, a non-payable demo QR is shown |

`frontend/.env` requires:

| Variable | Description |
|---|---|
| `VITE_API_URL` | Base URL of the backend API, e.g. `http://localhost:5000/api` |
| `VITE_ENABLE_AI` | `true` to show the AI Stock-In / Opname buttons (default `false` until a model is trained) |

### 3. Seed the database (optional)

```bash
cd backend
npm run seed           # admin + staff users
npm run seed:products  # products
npm run seed:orders    # demo buyer + sample orders (run after products)
npm test               # backend tests (no database needed)
```

Demo logins after seeding: `admin@spims.com / admin123`, `staff@spims.com / staff123`,
`buyer@spims.com / buyer123`. Buyers can also sign in with their WhatsApp number. Set product prices in **Stock List** (admin) before
generating payment QRs.

### 4. Run the app

```bash
# Terminal 1 — backend
cd backend && npm run dev

# Terminal 2 — frontend
cd frontend && npm run dev

# Terminal 3 — AI counting service (only needed for AI Stock-In / Opname)
cd ai-service
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

The frontend runs at `http://localhost:5173`, the backend at
`http://localhost:5000`, the AI service at `http://localhost:8000`.

The AI service starts in **demo mode** until you place trained weights at
`ai-service/models/best.pt` — counts are then placeholders and are flagged as
such everywhere. See [`ai-service/README.md`](ai-service/README.md) for how to
collect data, train, and measure counting accuracy.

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
| GET | `/api/orders/mine` | Buyer | View My Orders |
| PUT | `/api/products/:id/details` | Admin | Set price (IDR) and average weight per piece |
| POST | `/api/stock-ai/count` | Admin, Staff | AI count from photos (nothing saved) |
| POST | `/api/stock-ai/confirm` | Admin, Staff | Apply an AI Stock-In / Stock Opname |
| POST | `/api/payments/order/:orderId/qr` | Admin, Staff | Generate QR Payment |
| GET | `/api/payments/mine/:orderId` | Buyer | Generate QR Payment (own order) |
| POST | `/api/payments/mine/:orderId/submit` | Buyer | Mark "I've paid" |
| GET | `/api/payments` | Admin, Staff | Payment queue |
| PATCH | `/api/payments/:id/verify` | Admin, Staff | Verify Payment (approve / reject) |
| PUT | `/api/orders/:id/status` | Admin, Staff | Update order status |
| GET | `/api/orders/track/:orderId` | Public | Track order status |
| GET | `/api/history/stock` | Admin, Staff | Stock History (filters: product, type, dates; `all=true` for export) |
| GET | `/api/history/orders` | Admin, Staff | Order History with status timeline and payments (filters: search, status, payment, dates) |
| GET | `/api/health` | Public | Health check |

Orders can be opened directly by link: `/track/<orderId>` on the frontend.

## Design system

SPIMS's interface follows a **cold-chain operations console** visual
identity: a clear-blue palette (`#2C5EAD` primary, `#1591DC` / `#4BB8FA` accents,
`#C4E2F5` tints) with a sky-blue accent for live/active states, Barlow Condensed for display type, and JetBrains Mono for
quantities, IDs, and timestamps — reinforcing the feel of a warehouse data
console rather than a generic dashboard. Design tokens live in
`frontend/src/styles/tokens.css`.

## Roadmap

- [x] Iteration 1 — core RBAC, stock and order management
- [x] Iteration 2 — QR payment, payment verification, buyer portal
- [ ] Iteration 2 — WhatsApp Business API ordering
- [x] Iteration 2 — AI Stock-In and Stock Opname pipeline (service, API, UI)
- [ ] Iteration 2 — train and evaluate the YOLOv8 model on real freezer photos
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
