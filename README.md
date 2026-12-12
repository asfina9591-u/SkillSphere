# SkillSphere – Intelligent Hyperlocal Freelance Ecosystem

Full-stack MERN platform connecting clients with verified local freelancers, featuring Hugging Face AI job matching, Razorpay milestone escrow, Socket.IO real-time messaging & notifications, weighted reputation with fake-review detection, availability auto-scheduling, dispute resolution, project progress tracking, and role-based analytics dashboards.

---

## Tech Stack

- **Frontend (`/client`)**: React 18 (Vite), Redux Toolkit, TanStack React Query, Tailwind CSS, Socket.IO Client, Recharts, `@react-oauth/google`, Lucide Icons
- **Backend (`/server`)**: Node.js (CommonJS), Express.js, MongoDB Atlas (Mongoose), Socket.IO, JWT, `bcryptjs`, `speakeasy` + `qrcode` (TOTP 2FA), `google-auth-library`
- **Integrations**: Razorpay (Test Mode Escrow & Refunds), Cloudinary (Avatars, Portfolios, Resumes, Chat Files, Dispute Evidence), Nodemailer (Verification, Password Reset & Real-Time Email Alerts), Hugging Face Inference API (`sentence-transformers/all-MiniLM-L6-v2` embeddings)

---

## Implemented Modules (All 15)

1. **Multi-Role Authentication & Security**: Client / Freelancer / Admin RBAC, JWT, Google OAuth, Email Verification, Password Reset tokens, TOTP 2FA with QR code.
2. **AI-Powered Job Matching**: Hugging Face skill embeddings + cosine similarity + weighted rating + hyperlocal geospatial distance + trending skills detection.
3. **Freelancer Professional Profiles**: Skills with proficiency levels, portfolio gallery, resume upload, certifications, work experience timeline, availability calendar, hourly/milestone pricing, and verification badge system.
4. **Gig Marketplace**: Budget ranges, milestones, attached documents, direct freelancer invites, and admin approval workflow.
5. **Proposal & Bidding System**: Submit bids with estimated days, counter-offer price negotiation history, accept, reject, and withdraw.
6. **Real-Time Chat & Collaboration**: Socket.IO instant messaging, file attachments, online presence, typing indicators, and message read receipts.
7. **Secure Payment System (Razorpay)**: Order creation, HMAC-SHA256 signature verification, escrow hold, milestone release & payout calculation, refund handling, webhook verification, and transaction ledger.
8. **Smart Reputation & Review System**: Contract-verified reviews, gig-value weighted reputation score, sub-ratings breakdown, and automated fake-review fraud scoring.
9. **Admin Dashboard**: Platform revenue & category analytics, user suspension, freelancer badge verification, pending gig approval queue, payment monitoring, flagged review moderation, and audit logs.
10. **Advanced Search Engine**: Geospatial radius (`2dsphere`), city, skill, budget range, rating, experience level, and verification filters.
11. **Real-Time & Email Notifications**: Socket.IO push notifications + Nodemailer email notifications for invites, proposals, escrow, reviews, reminders, and disputes.
12. **Freelancer Availability Scheduler & Booking**: Weekly availability slots, conflict prevention, manual booking, and 14-day automatic earliest-slot scheduling.
13. **Dispute Resolution System**: Raise disputes, upload evidence, multi-party mediation messages, and admin resolution (full refund, full release, or percentage split).
14. **Project Progress Tracker**: Milestone task checklist with live completion percentage, work logs with hours & file attachments, and deadline reminders.
15. **Freelancer Analytics Dashboard**: Profile views, application conversion rate, earnings & escrow metrics, 6-month revenue chart, and client feedback analytics.

---

## Setup Instructions

### 1. Prerequisites
- Node.js `v18+` (tested on `v22.18.0`)
- MongoDB Atlas cluster URI
- Accounts/keys for Razorpay (Test Mode), Cloudinary, SMTP (Gmail App Password or Mailtrap), Google OAuth Client ID, and Hugging Face API token

### 2. Backend Setup (`/server`)
```bash
cd server
npm install
cp .env.example .env
```

Fill in **`server/.env`**:

| Key | Description |
| --- | --- |
| `PORT` | Backend server port (default `5000`) |
| `NODE_ENV` | `development` or `production` |
| `CLIENT_URL` | Frontend origin (default `http://localhost:5173`) |
| `MONGO_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Strong random secret (32+ chars) |
| `JWT_EXPIRE` | JWT expiry duration (e.g. `7d`) |
| `GOOGLE_CLIENT_ID` | Google Cloud OAuth 2.0 Client ID |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Nodemailer SMTP credentials |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary media upload credentials |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Razorpay Test Mode API keys & webhook secret |
| `PLATFORM_FEE_PERCENT` | Platform commission percentage (default `10`) |
| `HF_API_KEY` | Hugging Face Inference API token (`hf_...`) |
| `HF_EMBEDDING_MODEL` | Embedding model (default `sentence-transformers/all-MiniLM-L6-v2`) |

### 3. Frontend Setup (`/client`)
```bash
cd client
npm install
cp .env.example .env
```

Fill in **`client/.env`**:

| Key | Description |
| --- | --- |
| `VITE_API_URL` | Backend API base URL (`http://localhost:5000/api`) |
| `VITE_SOCKET_URL` | Backend Socket.IO URL (`http://localhost:5000`) |
| `VITE_GOOGLE_CLIENT_ID` | Same Google OAuth 2.0 Client ID |
| `VITE_RAZORPAY_KEY_ID` | Razorpay Test Mode Key ID (`rzp_test_...`) |

### 4. Seed Demo Data
From `/server`:
```bash
npm run seed
```
This seeds **1 admin, 3 freelancers, 2 clients, and 5 sample gigs** (plus sample proposals, escrow payments, progress tracker, review, booking, and chat thread).

**Demo Accounts (Password for all: `Password123!`):**
- **Admin**: `admin@skillsphere.com`
- **Freelancer 1 (Verified MERN)**: `riya@skillsphere.com`
- **Freelancer 2 (Verified UI/UX)**: `arjun@skillsphere.com`
- **Freelancer 3 (AI/Python)**: `neha@skillsphere.com`
- **Client 1**: `vikram@skillsphere.com`
- **Client 2**: `ananya@skillsphere.com`

### 5. Run Development Servers
In terminal 1 (`/server`):
```bash
npm run dev
```
In terminal 2 (`/client`):
```bash
npm run dev
```

### 6. Run End-to-End Automated Verification Suite
Runs all 15 modules against an isolated `mongodb-memory-server` instance:
```bash
cd server
npm test
```

---

## Postman / API Test Checklist

Base URL: `http://localhost:5000/api` (pass `Authorization: Bearer <token>` on protected routes)

- **Health**: `GET /health` → `200 OK`
- **Auth & 2FA**:
  - `POST /auth/register` (Client / Freelancer) → `201 Created`
  - `POST /auth/login` → `200 OK` (or `requires2FA: true` + `tempToken`)
  - `POST /auth/google` with `{ idToken }` → `200 OK`
  - `GET /auth/verify-email/:token` → `200 OK`
  - `POST /auth/forgot-password` → `POST /auth/reset-password/:token`
  - `POST /auth/2fa/setup` → scan QR → `POST /auth/2fa/enable` → `POST /auth/2fa/verify-login`
- **Profiles**:
  - `GET /profiles/freelancers` & `GET /profiles/freelancers/:userId`
  - `PUT /profiles/freelancer/me` (skills, experience, pricing, availability)
  - `POST /profiles/freelancer/portfolio` (multipart `image`) & `POST /profiles/freelancer/resume` (multipart `resume`)
  - `PUT /profiles/client/me`
- **Gigs, Proposals, Search & AI**:
  - `POST /gigs` (Client) → `PATCH /admin/gigs/:id/approve` (Admin) → `GET /gigs`
  - `GET /search/gigs?city=Bengaluru&skills=React&minBudget=5000`
  - `GET /search/freelancers?skill=React&minRating=4`
  - `GET /ai/gigs/:gigId/matches`, `GET /ai/recommendations`, `GET /ai/trending-skills`
  - `POST /proposals` (Freelancer) → `PATCH /proposals/:id/negotiate` → `PATCH /proposals/:id/accept` (Client)
- **Chat, Reviews & Notifications**:
  - `POST /chat/conversations` → `POST /chat/conversations/:id/messages` → `PATCH /chat/conversations/:id/read`
  - `POST /reviews` → `GET /reviews/analytics/:userId`
  - `GET /notifications` → `PATCH /notifications/read-all`
- **Payments, Admin & Analytics**:
  - `POST /payments/create-order` → `POST /payments/verify` → `POST /payments/release-milestone` / `POST /payments/refund`
  - `GET /admin/analytics`, `GET /admin/users`, `PATCH /admin/users/:id/suspend`, `PATCH /admin/freelancers/:userId/verify`, `GET /admin/reviews/flagged`
  - `GET /analytics/freelancer`
- **Scheduler, Disputes & Progress**:
  - `GET /bookings/slots/:freelancerId?date=YYYY-MM-DD` → `POST /bookings` / `POST /bookings/auto-schedule` → `PATCH /bookings/:id/status`
  - `POST /disputes` → `POST /disputes/:id/evidence` → `POST /disputes/:id/messages` → `PATCH /disputes/:id/resolve` (Admin)
  - `GET /progress/gig/:gigId` → `POST /progress/gig/:gigId/tasks` → `PATCH /progress/gig/:gigId/tasks/:taskId` → `POST /progress/gig/:gigId/logs` → `POST /progress/gig/:gigId/remind`
