require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const crypto = require("crypto");
const path = require("path");
const L = require("./public/js/logic.js"); // same validation rules as the browser

const app = express();

const CONFIG = {
    hospitalName: process.env.HOSPITAL_NAME || "City General Hospital",
    emergencyNumber: process.env.EMERGENCY_NUMBER || "108",
    hospitalPhone: process.env.HOSPITAL_PHONE || "",
    opdTiming: process.env.OPD_TIMING || "Mon–Sat, 9:00 AM – 5:00 PM"
};

/* ------------------------------------------------------------------ */
/* Middleware                                                          */
/* ------------------------------------------------------------------ */

app.use(express.json({ limit: "600kb" }));
app.get("/healthz", (req, res) => res.json({ ok: true }));

function safeEqual(a, b) {
    const ha = crypto.createHash("sha256").update(String(a)).digest();
    const hb = crypto.createHash("sha256").update(String(b)).digest();
    return crypto.timingSafeEqual(ha, hb);
}

// Optional Basic Auth: only active when ADMIN_PASSWORD is set in env.
app.use((req, res, next) => {
    const pass = process.env.ADMIN_PASSWORD;
    if (!pass) return next();
    const user = process.env.ADMIN_USER || "admin";
    const header = req.headers.authorization || "";
    if (header.startsWith("Basic ")) {
        const decoded = Buffer.from(header.slice(6), "base64").toString();
        const i = decoded.indexOf(":");
        if (i > -1 && safeEqual(decoded.slice(0, i), user) && safeEqual(decoded.slice(i + 1), pass)) return next();
    }
    res.set("WWW-Authenticate", 'Basic realm="Hospital"').status(401).send("Authentication required");
});

// Only /public is served (.env, app.js are NOT exposed)
app.use(express.static(path.join(__dirname, "public")));

/* ------------------------------------------------------------------ */
/* Database                                                            */
/* ------------------------------------------------------------------ */

// Flexible schemas (strict:false): old records that only have
// studentName / dateOfAdmission / rollno keep working untouched.
const model = (name, coll) =>
    mongoose.model(name, new mongoose.Schema({}, { strict: false, timestamps: true }), coll);

const Patient = model("Patient", "patients"); // SAME collection as before: old data stays
const Doctor = model("Doctor", "doctors");
const Appointment = model("Appointment", "appointments");
const Invoice = model("Invoice", "invoices");
const Counter = mongoose.model("Counter", new mongoose.Schema({ _id: String, seq: Number }), "counters");

async function nextCode(prefix) {
    const c = await Counter.findOneAndUpdate({ _id: prefix }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
    return L.formatCode(prefix, c.seq);
}

// Adds a `code` (PAT-001) to old records that have none. Old patientId (HOSP-xxxx) is kept as the code.
async function backfill() {
    const all = await Patient.find({}).select("code patientId").lean();
    const maxSeq = all.reduce((m, p) => ((p.code || "").startsWith("PAT-") ? Math.max(m, L.seqOf(p.code)) : m), 0);
    await Counter.updateOne({ _id: "PAT" }, { $max: { seq: maxSeq } }, { upsert: true });
    let n = 0;
    for (const p of all.filter(p => !p.code)) {
        await Patient.updateOne({ _id: p._id }, { $set: { code: p.patientId || (await nextCode("PAT")) } });
        n++;
    }
    if (n) console.log(`Added a code to ${n} existing patient record(s) (nothing was removed)`);
}

if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI is not set -> API unavailable. The web app will run in browser (LocalStorage) mode.");
} else {
    mongoose
        .connect(process.env.MONGODB_URI)
        .then(async () => {
            console.log("MongoDB connected");
            await backfill();
        })
        .catch(err => console.error("MongoDB connection error:", err.message));
}

const dbReady = () => mongoose.connection.readyState === 1;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function toClient(resource, d) {
    if (resource === "patients") return L.normalizePatient(d);
    const { _id, __v, ...rest } = d;
    return { ...rest, id: String(_id) };
}

const findById = (M, id) => (mongoose.isValidObjectId(id) ? M.findById(id) : null);
const clientOf = async (resource, M, id) => {
    const q = findById(M, id);
    const d = q ? await q.lean() : null;
    return d ? toClient(resource, d) : null;
};

const RES = {
    patients: {
        model: Patient,
        async check(clean, errors) {
            if (clean.doctorId && !(await findById(Doctor, clean.doctorId))) errors.doctorId = "Doctor nahi mila";
        }
    },
    doctors: { model: Doctor, async check() {} },
    appointments: {
        model: Appointment,
        async check(clean, errors, { selfId, changed }) {
            const [patient, doctor] = await Promise.all([clientOf("patients", Patient, clean.patientId), clientOf("doctors", Doctor, clean.doctorId)]);
            const appointments = doctor
                ? (await Appointment.find({ doctorId: clean.doctorId, date: clean.date }).lean()).map(a => toClient("appointments", a))
                : [];
            Object.assign(errors, L.checkAppointment(clean, { patient, doctor, appointments, ignoreId: selfId, checkPast: changed }));
        }
    },
    invoices: {
        model: Invoice,
        async check(clean, errors) {
            if (!(await findById(Patient, clean.patientId))) errors.patientId = "Patient nahi mila";
            if (clean.appointmentId && !(await findById(Appointment, clean.appointmentId))) errors.appointmentId = "Appointment nahi mili";
        }
    }
};

// Keep the ORIGINAL field names in sync so older versions of the app can still read these records
const legacyMirror = clean => ({
    studentName: clean.name,
    dateOfAdmission: clean.regDate,
    rollno: clean.problem,
    phone: clean.mobile
});

const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const invalid = (res, errors) => res.status(400).json({ message: "Please correct the highlighted fields", errors });

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */

app.get("/api/health", (req, res) => res.json({ ok: true, db: dbReady() }));
app.get("/api/config", (req, res) => res.json(CONFIG));

app.use("/api", (req, res, next) => {
    if (dbReady()) return next();
    res.status(503).json({ message: "Database connected nahi hai" });
});

app.get("/api/all", wrap(async (req, res) => {
    const names = Object.keys(RES);
    const lists = await Promise.all(names.map(n => RES[n].model.find({}).sort({ _id: 1 }).lean()));
    res.json(Object.fromEntries(names.map((n, i) => [n, lists[i].map(d => toClient(n, d))])));
}));

app.post("/api/:res", wrap(async (req, res) => {
    const name = req.params.res;
    const cfg = RES[name];
    if (!cfg) return res.status(404).json({ message: "Not found" });

    const { errors, clean } = L.validate[name](req.body || {});
    if (!Object.keys(errors).length) await cfg.check(clean, errors, { selfId: null, changed: true });
    if (Object.keys(errors).length) return invalid(res, errors);

    let doc;
    for (let attempt = 0; attempt < 3 && !doc; attempt++) {
        try {
            const code = await nextCode(L.PREFIX[name]);
            doc = await cfg.model.create({ ...clean, code, ...(name === "patients" ? { ...legacyMirror(clean), patientId: code } : {}) });
        } catch (err) {
            if (err.code !== 11000) throw err;
        }
    }
    if (!doc) return res.status(500).json({ message: "ID generate nahi ho saki, dobara try karein" });
    res.status(201).json(toClient(name, doc.toObject()));
}));

app.put("/api/:res/:id", wrap(async (req, res) => {
    const name = req.params.res;
    const cfg = RES[name];
    if (!cfg) return res.status(404).json({ message: "Not found" });
    const q = findById(cfg.model, req.params.id);
    const doc = q ? await q : null;
    if (!doc) return res.status(404).json({ message: "Record not found" });

    const existing = toClient(name, doc.toObject());
    const merged = { ...existing, ...(req.body || {}) };
    const { errors, clean } = L.validate[name](merged);
    const changed = name === "appointments" &&
        (clean.date !== existing.date || clean.time !== existing.time || clean.doctorId !== existing.doctorId);
    if (!Object.keys(errors).length) await cfg.check(clean, errors, { selfId: String(doc._id), changed });
    if (Object.keys(errors).length) return invalid(res, errors);

    doc.set({ ...clean, ...(name === "patients" ? legacyMirror(clean) : {}) });
    await doc.save();
    res.json(toClient(name, doc.toObject()));
}));

app.delete("/api/:res/:id", wrap(async (req, res) => {
    const name = req.params.res;
    const cfg = RES[name];
    if (!cfg) return res.status(404).json({ message: "Not found" });
    const q = findById(cfg.model, req.params.id);
    const doc = q ? await q : null;
    if (!doc) return res.status(404).json({ message: "Record not found" });
    const id = String(doc._id);
    const removed = { appointments: [], invoices: [] };

    if (name === "doctors") {
        const open = await Appointment.countDocuments({ doctorId: id, status: { $in: ["Pending", "Confirmed"] } });
        if (open) return res.status(409).json({ message: `Is doctor ki ${open} pending/confirmed appointment hain. Pehle unhe cancel ya complete karein.` });
    }
    if (name === "patients") {
        removed.appointments = (await Appointment.find({ patientId: id }).select("_id").lean()).map(x => String(x._id));
        removed.invoices = (await Invoice.find({ patientId: id }).select("_id").lean()).map(x => String(x._id));
        await Appointment.deleteMany({ patientId: id });
        await Invoice.deleteMany({ patientId: id });
    }
    await doc.deleteOne();
    res.json({ ok: true, removed });
}));

app.use("/api", (req, res) => res.status(404).json({ message: "Not found" }));

app.use((err, req, res, next) => {
    console.error(err);
    if (res.headersSent) return next(err);
    if (err.type === "entity.too.large") return res.status(413).json({ message: "Data (photo) bahut bada hai" });
    if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON" });
    res.status(500).json({ message: "Server par kuch galat hua" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server is running on http://localhost:${PORT}`));
