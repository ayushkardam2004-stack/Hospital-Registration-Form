/* Data layer. Same API for two storage back-ends:
   - "server": MongoDB through /api (used when the Node server + database are reachable)
   - "local" : browser LocalStorage (used when opened without a server/database) */
(function () {
    'use strict';
    const L = window.HMSLogic;
    const HMS = (window.HMS = window.HMS || {});
    const KEY = 'hms_data_v1';
    const RES = ['patients', 'doctors', 'appointments', 'invoices'];

    HMS.config = { hospitalName: 'City General Hospital', emergencyNumber: '108', hospitalPhone: '', opdTiming: 'Mon–Sat, 9:00 AM – 5:00 PM' };

    const store = (HMS.store = {
        mode: 'local',
        note: '',
        data: { patients: [], doctors: [], appointments: [], invoices: [] },
        listeners: [],
        meta: { seeded: false, counters: {} }
    });

    class ApiError extends Error {
        constructor(message, errors, status) { super(message); this.errors = errors || {}; this.status = status || 400; }
    }

    store.subscribe = fn => store.listeners.push(fn);
    const emit = ev => store.listeners.forEach(fn => { try { fn(ev); } catch (e) { console.error(e); } });

    const uid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 24) : Date.now().toString(16) + Math.random().toString(16).slice(2, 12));

    store.byId = (res, id) => store.data[res].find(x => x.id === id) || null;
    store.byCode = (res, code) => store.data[res].find(x => (x.code || '').toLowerCase() === String(code || '').toLowerCase()) || null;
    store.nextPatientCode = () => {
        const max = store.data.patients.reduce((m, p) => (p.code || '').startsWith('PAT-') ? Math.max(m, L.seqOf(p.code)) : m, 0);
        return L.formatCode('PAT', Math.max(max, store.meta.counters.PAT || 0) + 1);
    };

    /* ---------------- detect + load ---------------- */
    async function detect() {
        try {
            const ctl = new AbortController();
            const t = setTimeout(() => ctl.abort(), 2500);
            const r = await fetch('/api/health', { signal: ctl.signal });
            clearTimeout(t);
            if (!r.ok) return 'local';
            const h = await r.json();
            if (!h || h.ok !== true) return 'local';
            try { Object.assign(HMS.config, await (await fetch('/api/config')).json()); } catch (_) { /* keep defaults */ }
            if (!h.db) { store.note = 'Running in LocalStorage mode'; return 'local'; }
            return 'server';
        } catch (_) { return 'local'; }
    }

    store.init = async function () {
        store.mode = await detect();
        if (store.mode === 'server') {
            const r = await fetch('/api/all');
            if (!r.ok) throw new Error('Server se data load nahi hua');
            store.data = await r.json();
        } else {
            loadLocal();
        }
        return store.mode;
    };

    /* ---------------- LocalStorage driver ---------------- */
    function loadLocal() {
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { /* corrupt -> reseed */ }
        if (saved && saved.data) {
            RES.forEach(r => { store.data[r] = Array.isArray(saved.data[r]) ? saved.data[r] : []; });
            store.meta = saved.meta || store.meta;
        } else {
            seedDemo();
        }
    }
    function saveLocal() {
        try { localStorage.setItem(KEY, JSON.stringify({ data: store.data, meta: store.meta })); }
        catch (e) { throw new ApiError('Browser storage full hai. Kuch photos/records hata dein.', {}, 507); }
    }
    function localNext(prefix, res) {
        const max = store.data[res].reduce((m, x) => Math.max(m, L.seqOf(x.code)), 0);
        const n = Math.max(max, store.meta.counters[prefix] || 0) + 1;
        store.meta.counters[prefix] = n;
        return L.formatCode(prefix, n);
    }
    function localChecks(res, clean, selfId, changed, errors) {
        const d = store.data;
        if (res === 'patients' && clean.doctorId && !store.byId('doctors', clean.doctorId)) errors.doctorId = 'Doctor nahi mila';
        if (res === 'appointments') {
            Object.assign(errors, L.checkAppointment(clean, {
                patient: store.byId('patients', clean.patientId), doctor: store.byId('doctors', clean.doctorId),
                appointments: d.appointments, ignoreId: selfId, checkPast: changed
            }));
        }
        if (res === 'invoices') {
            if (!store.byId('patients', clean.patientId)) errors.patientId = 'Patient nahi mila';
            if (clean.appointmentId && !store.byId('appointments', clean.appointmentId)) errors.appointmentId = 'Appointment nahi mili';
        }
    }
    const fail = errors => new ApiError('Please correct the highlighted fields', errors, 400);

    const local = {
        async create(res, body) {
            const { errors, clean } = L.validate[res](body || {});
            if (!Object.keys(errors).length) localChecks(res, clean, null, true, errors);
            if (Object.keys(errors).length) throw fail(errors);
            const rec = { ...clean, id: uid(), code: localNext(L.PREFIX[res], res), createdAt: new Date().toISOString() };
            store.data[res].push(rec);
            saveLocal();
            return rec;
        },
        async update(res, id, body) {
            const i = store.data[res].findIndex(x => x.id === id);
            if (i < 0) throw new ApiError('Record not found', {}, 404);
            const existing = store.data[res][i];
            const { errors, clean } = L.validate[res]({ ...existing, ...(body || {}) });
            const changed = res === 'appointments' && (clean.date !== existing.date || clean.time !== existing.time || clean.doctorId !== existing.doctorId);
            if (!Object.keys(errors).length) localChecks(res, clean, id, changed, errors);
            if (Object.keys(errors).length) throw fail(errors);
            const rec = { ...existing, ...clean, id, code: existing.code };
            store.data[res][i] = rec;
            saveLocal();
            return rec;
        },
        async remove(res, id) {
            const rec = store.byId(res, id);
            if (!rec) throw new ApiError('Record not found', {}, 404);
            const removed = { appointments: [], invoices: [] };
            if (res === 'doctors' && L.doctorHasOpenAppointments(id, store.data.appointments)) {
                const n = store.data.appointments.filter(a => a.doctorId === id && (a.status === 'Pending' || a.status === 'Confirmed')).length;
                throw new ApiError(`Is doctor ki ${n} pending/confirmed appointment hain. Pehle unhe cancel ya complete karein.`, {}, 409);
            }
            if (res === 'patients') {
                removed.appointments = store.data.appointments.filter(a => a.patientId === id).map(a => a.id);
                removed.invoices = store.data.invoices.filter(a => a.patientId === id).map(a => a.id);
                store.data.appointments = store.data.appointments.filter(a => a.patientId !== id);
                store.data.invoices = store.data.invoices.filter(a => a.patientId !== id);
            }
            store.data[res] = store.data[res].filter(x => x.id !== id);
            saveLocal();
            return { ok: true, removed };
        }
    };

    /* ---------------- Server driver ---------------- */
    async function call(method, url, body) {
        let r;
        try {
            r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
        } catch (_) { throw new ApiError('Server se connection nahi ho paaya', {}, 0); }
        let j = null;
        try { j = await r.json(); } catch (_) { /* no body */ }
        if (!r.ok) throw new ApiError((j && j.message) || 'Request failed', j && j.errors, r.status);
        return j;
    }
    const remote = {
        create: (res, body) => call('POST', '/api/' + res, body),
        update: (res, id, body) => call('PUT', '/api/' + res + '/' + id, body),
        remove: (res, id) => call('DELETE', '/api/' + res + '/' + id)
    };
    const driver = () => (store.mode === 'server' ? remote : local);

    /* ---------------- Public CRUD (updates cache + notifies) ---------------- */
    store.create = async function (res, body) {
        const rec = await driver().create(res, body);
        // the local driver already stored it (it must, to save to LocalStorage); the server driver has not
        if (!store.data[res].some(x => x.id === rec.id)) store.data[res].push(rec);
        emit({ type: 'create', resource: res, record: rec });
        return rec;
    };
    store.update = async function (res, id, body) {
        const prev = store.byId(res, id);
        const rec = await driver().update(res, id, body);
        const i = store.data[res].findIndex(x => x.id === id);
        if (i >= 0) store.data[res][i] = rec; else store.data[res].push(rec);
        emit({ type: 'update', resource: res, record: rec, prev });
        return rec;
    };
    store.remove = async function (res, id) {
        const prev = store.byId(res, id);
        const out = await driver().remove(res, id);
        store.data[res] = store.data[res].filter(x => x.id !== id);
        if (res === 'patients' && out.removed) {
            store.data.appointments = store.data.appointments.filter(a => !out.removed.appointments.includes(a.id));
            store.data.invoices = store.data.invoices.filter(a => !out.removed.invoices.includes(a.id));
        }
        emit({ type: 'remove', resource: res, record: prev });
        return out;
    };

    /* ---------------- Local-mode maintenance ---------------- */
    store.resetDemo = function () {
        seedDemo();
        emit({ type: 'reset' });
    };
    store.clearAll = function () {
        RES.forEach(r => { store.data[r] = []; });
        store.meta = { seeded: true, counters: {} };
        saveLocal();
        emit({ type: 'reset' });
    };
    store.addSampleDoctors = async function () {
        const docs = demoDoctors();
        for (const d of docs) await store.create('doctors', d);
    };

    /* ---------------- Demo data (local mode only) ---------------- */
    function demoDoctors() {
        const all = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        return [
            { name: 'Dr. Anil Sharma', speciality: 'Physician', fees: 300, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], startTime: '10:00', endTime: '16:00', qualification: 'MBBS, MD (Medicine)', mobile: '9810011111' },
            { name: 'Dr. Priya Nair', speciality: 'Cardiologist', fees: 800, days: ['Mon', 'Wed', 'Fri', 'Sat'], startTime: '11:00', endTime: '17:00', qualification: 'MBBS, DM (Cardiology)', mobile: '9810022222' },
            { name: 'Dr. Sanjay Patil', speciality: 'Orthopedic', fees: 600, days: ['Tue', 'Thu', 'Sat', 'Mon'], startTime: '10:00', endTime: '15:00', qualification: 'MBBS, MS (Ortho)', mobile: '9810033333' },
            { name: 'Dr. Ritu Malhotra', speciality: 'Pediatrician', fees: 400, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], startTime: '09:00', endTime: '14:00', qualification: 'MBBS, DCH', mobile: '9810044444' },
            { name: 'Dr. Kavita Joshi', speciality: 'Dentist', fees: 500, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], startTime: '12:00', endTime: '18:00', qualification: 'BDS, MDS', mobile: '9810055555' },
            { name: 'Dr. Vikram Singh', speciality: 'Emergency', fees: 500, days: all, startTime: '08:00', endTime: '20:00', qualification: 'MBBS, MEM', mobile: '9810066666' }
        ];
    }

    function seedDemo() {
        const counters = {};
        const mkCode = (p, n) => { counters[p] = n; return L.formatCode(p, n); };
        const doctors = demoDoctors().map((d, i) => ({ ...L.validateDoctor(d).clean, id: 'demo-d' + (i + 1), code: mkCode('DOC', i + 1) }));
        const pRows = [
            ['Rahul Verma', 36, 'Male', '9810012345', 'B+', 'Chest pain, breathlessness', 2, 'demo-d2'],
            ['Sunita Devi', 58, 'Female', '9899023456', 'A+', 'Fever and body pain', 3, 'demo-d1'],
            ['Aarav Gupta', 6, 'Male', '9811034567', 'O+', 'Cough and cold', 3, 'demo-d4'],
            ['Mohit Sharma', 29, 'Male', '9717045678', 'AB+', 'Knee pain after fall', 4, 'demo-d3'],
            ['Priya Singh', 24, 'Female', '9910056789', 'O-', 'Tooth pain', 1, 'demo-d5'],
            ['Imran Khan', 45, 'Male', '9650067890', 'B-', 'Headache and dizziness', 1, 'demo-d1'],
            ['Kavita Rao', 33, 'Female', '9873078901', 'A-', 'Skin rash', 0, 'demo-d1'],
            ['Deepak Yadav', 41, 'Male', '9958089012', 'O+', 'Road accident, bleeding', 0, 'demo-d6']
        ];
        const patients = pRows.map((r, i) => ({
            ...L.validatePatient({ name: r[0], age: r[1], gender: r[2], mobile: r[3], bloodGroup: r[4], problem: r[5], doctorId: r[7], address: 'Delhi NCR', emergencyName: 'Family Member', emergencyPhone: '9000000000', regDate: L.today(-r[6]), emergency: r[0] === 'Deepak Yadav' }, { emergency: r[0] === 'Deepak Yadav' }).clean,
            id: 'demo-p' + (i + 1), code: mkCode('PAT', i + 1), createdAt: new Date().toISOString()
        }));
        const A = (n, pid, did, off, time, status, reason) => ({ ...L.validateAppointment({ patientId: pid, doctorId: did, date: L.today(off), time, status, reason }).clean, id: 'demo-a' + n, code: mkCode('APT', n), createdAt: new Date().toISOString() });
        const appointments = [
            A(1, 'demo-p1', 'demo-d2', -3, '11:00', 'Done', 'Chest pain'),
            A(2, 'demo-p2', 'demo-d1', -2, '10:30', 'Done', 'Fever'),
            A(3, 'demo-p3', 'demo-d4', -2, '09:30', 'Done', 'Cough and cold'),
            A(4, 'demo-p4', 'demo-d3', -1, '10:00', 'Done', 'Knee pain'),
            A(5, 'demo-p6', 'demo-d1', 0, '11:00', 'Confirmed', 'Headache'),
            A(6, 'demo-p5', 'demo-d5', 0, '14:00', 'Pending', 'Tooth pain'),
            A(7, 'demo-p7', 'demo-d1', 1, '10:00', 'Pending', 'Skin rash'),
            A(8, 'demo-p1', 'demo-d2', 2, '12:00', 'Confirmed', 'Follow-up')
        ];
        const I = (n, pid, aid, off, items, status, mode) => ({ ...L.validateInvoice({ patientId: pid, appointmentId: aid, date: L.today(off), items, status, paymentMode: mode, paidDate: L.today(off) }).clean, id: 'demo-i' + n, code: mkCode('INV', n), createdAt: new Date().toISOString() });
        const invoices = [
            I(1, 'demo-p1', 'demo-a1', -3, [{ desc: 'Consultation Fee — Dr. Priya Nair', amount: 800 }, { desc: 'ECG', amount: 350 }], 'Paid', 'UPI'),
            I(2, 'demo-p2', 'demo-a2', -2, [{ desc: 'Consultation Fee — Dr. Anil Sharma', amount: 300 }], 'Paid', 'Cash'),
            I(3, 'demo-p3', 'demo-a3', -2, [{ desc: 'Consultation Fee — Dr. Ritu Malhotra', amount: 400 }], 'Paid', 'Card'),
            I(4, 'demo-p4', 'demo-a4', -1, [{ desc: 'Consultation Fee — Dr. Sanjay Patil', amount: 600 }, { desc: 'X-Ray', amount: 500 }], 'Unpaid', '')
        ];
        store.data = { patients, doctors, appointments, invoices };
        store.meta = { seeded: true, counters };
        saveLocal();
    }

    store.ApiError = ApiError;
})();
