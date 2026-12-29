# 🏥 Hospital Management System (HMS) — AI Powered

Full hospital management web app: patients, doctors, appointments, billing, reports, plus **MediBot** (chat assistant), voice search, QR codes, print slips and a WhatsApp reminder demo.
Stack: **Node.js · Express 5 · MongoDB Atlas (Mongoose) · Tailwind CSS · Chart.js**. Hindi + English labels, Dark/Light mode, mobile responsive.

## 🚀 Run

```bash
npm install
npm run dev        # auto-restart (node --watch)      |  npm start  -> normal
```
Open **http://localhost:3000**

### Two storage modes (automatic)

| Mode | When | Where data lives |
|---|---|---|
| **MongoDB** | `MONGODB_URI` set and database reachable | MongoDB Atlas (shared, permanent) |
| **Local** | no server / no `MONGODB_URI` / DB unreachable | Browser **LocalStorage** (refresh par data nahi udta) |

The sidebar shows which mode is active. In Local mode the app starts with demo data (Profile menu → *Reset demo data* / *Clear all data*). You can even open `public/index.html` directly in a browser — it works in Local mode (internet needed for the CDN libraries).
Local data is **not** copied into MongoDB automatically — they are separate stores.

## 📄 The 7 pages

| Page | Route | Highlights |
|---|---|---|
| Dashboard | `#/dashboard` | Total Patients, Aaj ke Patients, Total Doctors, Total Revenue, live chart, recent patients, Aaj vs Kal comparison, busiest doctor, live clock |
| Patient Registration | `#/register` | Photo upload, Aadhar, blood group, emergency contact, auto ID `PAT-001`, smart doctor suggestion |
| Patient List / OPD | `#/patients` | Search, filter (doctor / department / date), sorting, pagination |
| Doctors | `#/doctors` | Add / Edit / Delete, speciality, fees, available days & timing |
| Appointments | `#/appointments` | Date + time slots, status (Pending / Confirmed / Done / Cancelled), **calendar view** |
| Billing | `#/billing` | Create invoice, Paid / Unpaid, mark paid (Cash/UPI/Card), print invoice |
| Reports | `#/reports` | Daily / Monthly, export **Excel** and **PDF**, print |

Plus: patient profile (`#/patients/PAT-001`) with **history timeline**, QR code and **ID card print**.
Every delete asks **"Are you sure?"**. Deleting a patient also removes their appointments and bills; a doctor with Pending/Confirmed appointments cannot be deleted.

## ✨ Smart features

* **MediBot** (floating button, every page) — rule-based assistant (no external AI service) that works on your real data:
  * "Dr. Sharma ki timing / fees", "OPD timing", "Emergency number"
  * "Mujhe Dr. Sharma se kal 10 baje appointment chahiye" → asks missing details, checks free slots, confirms, books
  * "PAT-001 ka record dikhao" (ID, mobile or name)
* **Voice search** — mic in the top search bar (Chrome / Edge; needs `localhost` or HTTPS + mic permission)
* **WhatsApp reminder (demo)** — after every booking a "Reminder Sent" popup with the message preview; *Open in WhatsApp* opens a real `wa.me` chat. No WhatsApp API is used.
* **QR code** per patient (name, ID, age, blood group, mobile, link)
* **Emergency mode** — red button on top: only Name, Age, Problem
* **Smart suggestion** — "bukhar" → Physician, "dant dard" → Dentist, … (also in appointment form)
* **Notification bell** — new patient / appointment / payment / emergency
* **Print** — registration ID card, invoice, report (PDF via browser "Save as PDF" or the PDF export)

## ✅ Validation (client + server, same rules)
Mobile exactly 10 digits · Aadhar (optional) exactly 12 digits · name required · slot cannot be double-booked or in the past.

## ♻️ Old data
* Same collection (`patients`) and same model name — **nothing is deleted or overwritten**.
* Old records keep their fields (`studentName`, `dateOfAdmission`, `rollno`); the app reads them as name / registration date / problem.
* On start, old records get a `code` added: ones that already had `HOSP-xxxx` keep it; the rest get `PAT-001…`. New patients continue from the highest `PAT-` number.
* New patients also write the old field names, so older app versions can still read them.
* Old records have no mobile/gender: open **Edit** and complete them.
* New collections: `doctors`, `appointments`, `invoices`, `counters`.

## 🔌 API (MongoDB mode)

| Method | Route |
|---|---|
| GET | `/api/health`, `/api/config`, `/api/all` |
| POST | `/api/patients` · `/api/doctors` · `/api/appointments` · `/api/invoices` |
| PUT | `/api/<resource>/:id` (partial updates allowed) |
| DELETE | `/api/<resource>/:id` |

## 🔒 Environment variables
See `.env.example`. `MONGODB_URI` is used exactly as before. Optional: `PORT`, `HOSPITAL_NAME`, `EMERGENCY_NUMBER`, `HOSPITAL_PHONE`, `OPD_TIMING`, and `ADMIN_PASSWORD` (+ `ADMIN_USER`) to protect the whole site with Basic Auth — **recommended for production**, because the app has no login of its own.
Do not upload `.env` to GitHub (it is in `.gitignore`).

## ☁️ Render
Build: `npm install` · Start: `npm start` · Env: `MONGODB_URI` (+ optional ones). No new dependencies were added.

## 📁 Structure
```text
app.js                 Express server + MongoDB models + API
public/index.html      App shell (sidebar, navbar, theme)
public/js/logic.js     Shared validation / slots / reports (browser + server)
public/js/store.js     Data layer (MongoDB driver + LocalStorage driver)
public/js/ui.js        Toasts, modals, print templates, notifications
public/js/pages1.js    Dashboard, registration, patient list, profile
public/js/pages2.js    Doctors, appointments, billing, reports
public/js/bot.js       MediBot
public/js/main.js      Router, search, voice, emergency, bell, theme
```

**Author:** Ayush Kardam · Educational / learning purpose
