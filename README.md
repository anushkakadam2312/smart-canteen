# PCCOER Smart Canteen - Backend

## Tech Stack
- **Node.js + Express** — REST API
- **MongoDB Atlas** — Database (free tier works)
- **JWT** — Authentication
- **qrcode** npm package — QR code generation

---

## Setup Instructions

### Step 1 — Get a free MongoDB database
1. Go to https://mongodb.com/atlas and sign up (free)
2. Create a free cluster (M0)
3. Create a database user (username + password)
4. Click "Connect" → "Connect your application" → copy the URI
5. It looks like: `mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/`

### Step 2 — Configure .env
Open `.env` and fill in:
```
MONGODB_URI=mongodb+srv://YOUR_USER:YOUR_PASS@cluster0.xxxxx.mongodb.net/smart_canteen
JWT_SECRET=any_long_random_string_here
FRONTEND_URL=http://localhost:5000
```

### Step 3 — Install and run
```bash
npm install
npm start
```

The server will:
- Connect to MongoDB
- Auto-create the admin account (admin / admin@pccoer123)
- Start on http://localhost:5000

### Step 4 — Access the admin panel
Open: http://localhost:5000/admin.html
Login: admin / admin@pccoer123

---

## API Endpoints

### Auth
| Method | URL | Description |
|--------|-----|-------------|
| POST | /api/auth/signup | Register student/faculty |
| POST | /api/auth/login | Login student/faculty |
| POST | /api/auth/hostel-login | Login hostel student (Mess ID) |
| POST | /api/auth/admin-login | Admin login |

### Menu
| Method | URL | Description |
|--------|-----|-------------|
| GET | /api/menu | Get available items (public) |
| GET | /api/menu/all | Get all items (admin only) |
| POST | /api/menu | Add item (admin only) |
| PUT | /api/menu/:id | Edit item (admin only) |
| DELETE | /api/menu/:id | Delete item (admin only) |

### Orders
| Method | URL | Description |
|--------|-----|-------------|
| POST | /api/orders | Place order (logged in) |
| GET | /api/orders/today | Today's orders (admin) |
| PATCH | /api/orders/:id/status | Mark ready/collected (admin) |

### Meal Check-ins (QR)
| Method | URL | Description |
|--------|-----|-------------|
| GET | /api/meals/scan/:meal?token=JWT | **QR scan endpoint** |
| GET | /api/meals/today | Today's check-ins (admin) |
| GET | /api/meals/stats/:date | Stats for a date (admin) |

### QR Codes
| Method | URL | Description |
|--------|-----|-------------|
| GET | /api/qr/all | Get all 3 QR codes as base64 images (admin) |

---

## How the QR System Works

1. **Admin** opens `/admin.html` → QR Codes tab → sees 3 QR codes (Breakfast, Lunch, Dinner)
2. Admin **prints** these QR codes and sticks them at the mess counter
3. **Student** opens canteen app on phone, logs in (gets JWT token stored in localStorage)
4. Student **scans** the QR code with their phone camera
5. QR opens `scan.html?meal=breakfast` in the browser
6. `scan.html` reads the JWT token from localStorage, calls `/api/meals/scan/breakfast?token=JWT`
7. Backend checks MongoDB: has this student already scanned breakfast today?
   - **No** → creates a record → shows ✅ success page
   - **Yes** → shows ⚠️ "Already collected" page
8. The duplicate check is enforced by a **unique MongoDB index** on (userId + meal + date), so even if someone tries to scan twice simultaneously, only one will succeed.

---

## Deploying to production (free options)

### Option A — Render.com (recommended, free)
1. Push this folder to GitHub
2. Go to render.com → New Web Service → connect your repo
3. Add environment variables from .env in Render dashboard
4. Change FRONTEND_URL to your render.com URL

### Option B — Railway.app
Similar to Render, free tier available.

### Option C — Your college server
Copy files, run `npm install && npm start`, use PM2 for persistence.
