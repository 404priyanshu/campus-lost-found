# 🔍 Campus Lost & Found Management System

A full-stack web application that digitizes and streamlines the lost-and-found process on campus — with smart attribute-based matching, image uploads, role-based access, and an admin dashboard.

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- npm

### 1. Install Dependencies

```bash
# From the root directory
cd server && npm install
cd ../client && npm install
```

### 2. Start the Backend (Terminal 1)

```bash
cd server
npm start
# Server runs on http://localhost:5000
```

### 3. Start the Frontend (Terminal 2)

```bash
cd client
npm start
# App opens on http://localhost:3000
```

---

## 🔑 Default Login Credentials

| Role  | Email               | Password  |
|-------|---------------------|-----------|
| Admin | admin@campus.edu    | admin123  |
| Demo  | (register yourself) | —         |

---

## 📦 Tech Stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 18, React Router v6, Axios |
| Styling  | Pure CSS (custom design system) |
| Backend  | Node.js, Express.js |
| Database | SQLite (via better-sqlite3) — zero config, file-based |
| Auth     | JWT + bcryptjs |
| Uploads  | Multer (local disk storage) |

---

## 📁 Project Structure

```
campus-lost-found/
├── server/
│   ├── index.js              # Express entry point
│   ├── db.js                 # SQLite setup & schema init
│   ├── .env                  # Environment variables
│   ├── uploads/              # Uploaded item photos
│   ├── middleware/
│   │   ├── auth.js           # JWT auth middleware
│   │   └── upload.js         # Multer config
│   ├── routes/
│   │   ├── auth.js           # /api/auth/*
│   │   ├── lost.js           # /api/lost/*
│   │   ├── found.js          # /api/found/*
│   │   ├── matches.js        # /api/matches/*
│   │   ├── claims.js         # /api/claims/*
│   │   ├── notifications.js  # /api/notifications/*
│   │   └── admin.js          # /api/admin/*
│   └── services/
│       └── matchingEngine.js # Smart matching algorithm
├── client/
│   ├── public/index.html
│   └── src/
│       ├── App.js
│       ├── index.js
│       ├── index.css         # Global design system
│       ├── contexts/
│       │   └── AuthContext.js
│       ├── components/
│       │   ├── Navbar.js
│       │   └── ItemCard.js
│       ├── pages/
│       │   ├── Home.js
│       │   ├── Login.js
│       │   ├── Register.js
│       │   ├── Browse.js
│       │   ├── ReportItem.js
│       │   ├── ItemDetail.js
│       │   ├── Dashboard.js
│       │   └── AdminDashboard.js
│       └── utils/
│           ├── api.js
│           └── constants.js
└── README.md
```

---

## 🤖 Smart Matching Algorithm

When a new item is reported (lost or found), the system automatically compares it against all open reports of the opposite type using a weighted scoring formula:

| Attribute        | Weight |
|------------------|--------|
| Category match   | 30 pts |
| Color match      | 20 pts |
| Location overlap | 20 pts |
| Date proximity   | 15 pts |
| Keyword overlap  | 15 pts |

Items with a **score ≥ 40** are flagged as potential matches and both users are notified.

---

## 🔌 API Endpoints

| Method | Endpoint                | Description                    |
|--------|-------------------------|--------------------------------|
| POST   | /api/auth/register      | Register new user              |
| POST   | /api/auth/login         | Login                          |
| GET    | /api/auth/me            | Get current user               |
| GET    | /api/lost               | Browse lost items              |
| POST   | /api/lost               | Create lost item report        |
| GET    | /api/lost/:id           | Get lost item + matches        |
| GET    | /api/found              | Browse found items             |
| POST   | /api/found              | Create found item report       |
| GET    | /api/found/:id          | Get found item + matches       |
| GET    | /api/matches/my         | User's matches                 |
| GET    | /api/matches            | All matches (admin)            |
| PUT    | /api/matches/:id        | Confirm/reject match (admin)   |
| POST   | /api/claims             | Submit a claim                 |
| GET    | /api/claims/my          | User's claims                  |
| GET    | /api/claims             | All claims (admin)             |
| PUT    | /api/claims/:id         | Approve/reject claim (admin)   |
| GET    | /api/notifications      | User notifications             |
| GET    | /api/admin/stats        | Dashboard stats (admin)        |
| GET    | /api/admin/users        | All users (admin)              |
