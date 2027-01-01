# BookVibe — Interview Guide (Project Explanation)

> Ye file aapke interview ki tayyari ke liye hai. Isko padho, samjho, aur apne words mein bolne ki practice karo.
> Rata mat lagao — concept samjho, taake follow-up questions ka jawab de sako.

---

## 🎯 STEP 1 — 30 Second Intro (sabse pehle ye bolo)

> "My final year project is **BookVibe** — a full-stack property booking platform, similar to Airbnb,
> but designed for the Pakistani market. **Hosts** list their properties for rent, and **guests**
> can browse, book, and pay online.
>
> The two things that make it stand out are: a **CNIC-based identity verification system** built as a
> separate **Python microservice** — it does OCR on the CNIC, face matching, and liveness detection — and a
> **secure escrow payment system** using **Stripe**, where the platform holds the guest's money and releases
> it to the host after deducting a 10% commission.
>
> It has three types of users — **guest, host, and admin** — each with their own dashboard, plus real-time
> notifications, reviews, and a complaint system."

✅ Pause here. Let the interviewer ask for more.

---

## 🏗️ STEP 2 — Architecture (agar 'tell me more' bolein)

> "The project is built as **three independent services**:"

### 1. Backend — Node.js + Express + MongoDB
- **Express 5** REST API, **MongoDB** with **Mongoose 8** ODM.
- **JWT authentication** with a **dual-token system**: a short-lived access token (15 min) and a
  long-lived refresh token (7 days, stored as a SHA-256 hash). Tokens auto-refresh.
- **Role-based access control** — guest, host, admin.
- **Socket.io** for real-time notifications.
- **Stripe** for payments, **Cloudinary** for image storage, **Nodemailer** for emails.
- Security: **Helmet**, **express-rate-limit**, CORS allowlist.

### 2. Frontend — React 19 + Vite
- **React 19** single-page app, **Redux Toolkit** for state, **Tailwind CSS** for styling.
- **React Router 7** with protected routes per role.
- **Lazy loading** for all pages (faster load).
- Shared **Axios** instance with an interceptor that auto-refreshes tokens on a 401.
- **Leaflet maps**, **Framer Motion** animations, **Stripe.js** checkout.

### 3. Python Verification Microservice — FastAPI
- **FastAPI** service for KYC (Know Your Customer).
- Three endpoints: `/verify-cnic` (OCR), `/face-match`, `/liveness-check`.
- Uses **Google Cloud Vision** for OCR and **AWS Rekognition** for face matching.
- Built using the **Factory design pattern** — so I can swap between real providers and mock providers
  for development without changing the core code.
- Returns a **confidence score** and a status: `verified`, `pending_admin_review`, or `rejected`.

> "The Node backend talks to this Python service over HTTP during host verification."

---

## 💳 STEP 3 — The Payment / Escrow Flow (strong point — zaroor batao)

> "When a guest books with Stripe:
> 1. Backend creates a **Stripe Checkout Session** in PKR and returns the payment URL.
> 2. Guest pays → Stripe sends a **signed webhook** back to my server.
> 3. My webhook handler **verifies the signature** (using the raw request body) and marks the booking as paid.
> 4. The money is held by the platform — this is the **escrow** part.
> 5. At payout time, a **10% platform commission** is deducted, and the host gets the rest.
> 6. Hosts can also accept **cash on arrival** as an alternative."

**Important detail to mention:** "The Stripe webhook is mounted *before* the JSON body parser, because
Stripe needs the **raw body** to verify the signature — if I parse it as JSON first, verification breaks."

---

## 🔐 STEP 4 — Identity Verification (most unique feature)

> "Before a host can list a property, they must verify their identity:
> 1. They upload their **CNIC image** and a **selfie**.
> 2. The Python service runs **OCR** on the CNIC and extracts the CNIC number, name, father's name,
>    gender, and date of birth.
> 3. It does a **face match** between the selfie and the CNIC photo.
> 4. It runs a **liveness check** to make sure it's a real person, not a photo of a photo.
> 5. Each step returns a **confidence score**. Based on a threshold, the host is auto-verified,
>    sent for **manual admin review**, or rejected.
> 6. This updates a **trust score** on the host's profile."

---

## ⚡ STEP 5 — Other Features (quick mention)

- **Real-time notifications** via Socket.io + **Web Push** (alerts even when the site is closed).
- **Admin panel**: verify hosts, approve payouts, handle complaints, daily email digest at 8 AM (cron job).
- **Reviews & ratings** after a stay.
- **Complaint system** for guests.
- **Wishlist**, **smart pricing** (nightly/weekly/monthly tiers), **cancellation policies**.
- **Food menu / ordering** for properties.

---

## ❓ COMMON FOLLOW-UP QUESTIONS (ye yaad rakho)

**Q: Why three separate services / microservice?**
> "The OCR and face matching needs Python ML libraries like OpenCV, DeepFace, and cloud vision APIs —
> these work best in Python, not Node. Keeping it separate also makes the system modular: if verification
> goes down, bookings still work. It's loosely coupled."

**Q: Why MongoDB instead of SQL?**
> "My data is document-shaped — a property has nested images, pricing tiers, and house rules. MongoDB
> stores that naturally as documents. It's also flexible and scales well for a read-heavy app like bookings."

**Q: How did you handle security?**
> "Passwords are hashed with **bcrypt**. Auth uses JWT with short-lived access tokens and rotating refresh
> tokens stored as hashes. I use **Helmet** for secure headers, **rate limiting** to stop brute force,
> a **CORS allowlist**, and Stripe webhook **signature verification**."

**Q: What was the hardest part / biggest challenge?**
> "A **booking race condition** — two guests could book the same property for the same dates at the same
> moment. I fixed it using an **atomic database operation** so only one booking can succeed. The second
> challenge was the **Stripe webhook signature** — I had to mount it before the body parser to keep the raw body."

**Q: How does real-time work?**
> "Socket.io authenticates each connection with the JWT. Users join rooms like `user:<id>`, `host:<id>`,
> or `admin`. When an event happens — a new booking, a payment — the server emits to the right room.
> For offline users, I also send a **Web Push** notification."

**Q: What would you improve / add next?**
> "I'd add **automated testing** (unit + integration), **Docker** for easy deployment, and a **CI/CD**
> pipeline. I'd also add analytics dashboards for hosts."

**Q: Did you work alone? What was your role?**
> "Yes, I built all three services myself — the React frontend, the Node backend, and the Python
> verification microservice — and integrated them end to end." *(Adjust if it was a team.)*

---

## 🗣️ DELIVERY TIPS

1. **Pehle simple, phir technical.** Start with "It's like Airbnb for Pakistan." Then go deep.
2. **"I" use karo** — "I built", "I implemented", "I fixed". Shows ownership.
3. **Slow aur clear bolo.** Pause lena professional lagta hai, ghabrahat nahi.
4. **CNIC verification pe focus karo** — ye sabse unique aur yaadgaar feature hai.
5. **Honest raho** — kuch na aaye to: "I haven't done that yet, but I'd approach it like this..."
6. Har feature ke saath **ek reason** batao — "I used X *because* Y." Ye maturity dikhata hai.

---

## 📦 TECH STACK (ek line mein bolne ke liye)

> "**MERN-based stack**: MongoDB, Express, React, Node.js — plus a **Python FastAPI microservice**,
> **Stripe** payments, **Socket.io** real-time, **Cloudinary** storage, and **Google Vision + AWS
> Rekognition** for KYC."
