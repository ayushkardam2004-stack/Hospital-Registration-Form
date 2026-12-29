/* Shared business logic. Runs in the browser AND in Node (server) so that
   validation / slot rules are identical everywhere. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.HMSLogic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    const L = {};

    /* ---------------- constants ---------------- */
    L.SPECIALITIES = ['Physician', 'Cardiologist', 'Orthopedic', 'Pediatrician', 'Dentist', 'Dermatologist', 'ENT', 'Gynecologist', 'Neurologist', 'Ophthalmologist', 'Emergency'];
    L.DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    L.DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    L.BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    L.GENDERS = ['Male', 'Female', 'Other'];
    L.APPT_STATUS = ['Pending', 'Confirmed', 'Done', 'Cancelled'];
    L.PAY_MODES = ['Cash', 'UPI', 'Card'];
    L.PAY_STATUS = ['Paid', 'Unpaid'];
    L.SLOT_MIN = 30;
    L.PREFIX = { patients: 'PAT', doctors: 'DOC', appointments: 'APT', invoices: 'INV' };

    /* ---------------- small helpers ---------------- */
    const str = v => String(v == null ? '' : v).trim();
    const round2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
    const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
    const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
    L.DATE_RE = DATE_RE;
    L.round2 = round2;

    // "Now" in Indian time, regardless of where the code runs
    L.nowIST = function () {
        const s = new Date().toLocaleString('en-CA', { timeZone: 'Asia/Kolkata', hour12: false }); // 2026-12-03, 16:32:10
        const m = s.match(/(\d{4}-\d{2}-\d{2}),?\s+(\d{1,2}):(\d{2})/);
        return { date: m[1], minutes: (+m[2] % 24) * 60 + +m[3] };
    };
    L.addDays = function (dateStr, n) {
        const d = new Date(dateStr + 'T00:00:00Z');
        d.setUTCDate(d.getUTCDate() + n);
        return d.toISOString().slice(0, 10);
    };
    L.today = (offset = 0) => L.addDays(L.nowIST().date, offset);
    L.dow = dateStr => new Date(dateStr + 'T00:00:00Z').getUTCDay();
    L.toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    L.fromMin = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
    L.formatCode = (prefix, n) => prefix + '-' + String(n).padStart(3, '0');
    L.seqOf = code => { const m = /-(\d+)$/.exec(code || ''); return m ? parseInt(m[1], 10) : 0; };
    L.ageFromDob = function (dobStr) {
        if (!DATE_RE.test(dobStr || '')) return '';
        const [y, m, d] = dobStr.split('-').map(Number);
        const [Y, M, D] = L.today().split('-').map(Number);
        let a = Y - y;
        if (M < m || (M === m && D < d)) a--;
        return a < 0 ? 0 : a;
    };

    /* ---------------- validators ---------------- */
    // Each returns { errors, clean }
    L.validatePatient = function (b, opts = {}) {
        const e = {}, c = {};
        const emergency = !!(opts.emergency || b.emergency === true || b.emergency === 'true');
        const s = k => str(b[k]);
        c.emergency = emergency;

        c.name = s('name');
        if (c.name.length < 2 || c.name.length > 60) e.name = 'Name 2–60 characters ka hona chahiye';

        if (s('age') === '') e.age = 'Age zaroori hai';
        else if (!/^\d{1,3}$/.test(s('age')) || +s('age') > 120) e.age = 'Age 0–120 ke beech honi chahiye';
        else c.age = +s('age');

        c.gender = s('gender');
        if (!c.gender) { if (!emergency) e.gender = 'Gender chuniye'; }
        else if (!L.GENDERS.includes(c.gender)) e.gender = 'Invalid gender';

        c.mobile = s('mobile');
        if (!c.mobile) { if (!emergency) e.mobile = 'Mobile number zaroori hai'; }
        else if (!/^\d{10}$/.test(c.mobile)) e.mobile = 'Mobile exactly 10 digit ka hona chahiye';

        c.aadhar = s('aadhar');
        if (c.aadhar && !/^\d{12}$/.test(c.aadhar)) e.aadhar = 'Aadhar exactly 12 digit ka hona chahiye';

        c.bloodGroup = s('bloodGroup');
        if (c.bloodGroup && !L.BLOOD.includes(c.bloodGroup)) e.bloodGroup = 'Invalid blood group';

        c.emergencyName = s('emergencyName');
        if (c.emergencyName.length > 60) e.emergencyName = 'Maximum 60 characters';
        c.emergencyPhone = s('emergencyPhone');
        if (c.emergencyPhone && !/^\d{10}$/.test(c.emergencyPhone)) e.emergencyPhone = 'Emergency number 10 digit ka hona chahiye';

        c.address = s('address');
        if (c.address.length > 200) e.address = 'Maximum 200 characters';

        c.problem = s('problem');
        if (c.problem.length > 200) e.problem = 'Maximum 200 characters';
        if (emergency && !c.problem) e.problem = 'Problem likhna zaroori hai';

        c.doctorId = s('doctorId');

        const photo = b.photo ? String(b.photo) : '';
        if (photo) {
            if (!/^data:image\/(jpeg|png|webp);base64,/.test(photo)) e.photo = 'Sirf JPG / PNG / WEBP photo';
            else if (photo.length > 250000) e.photo = 'Photo bahut badi hai';
            else c.photo = photo;
        } else c.photo = '';

        c.regDate = DATE_RE.test(s('regDate')) ? s('regDate') : L.today();
        return { errors: e, clean: c };
    };

    L.validateDoctor = function (b) {
        const e = {}, c = {};
        const s = k => str(b[k]);
        const raw = s('name').replace(/^dr\.?\s*/i, '').trim();
        c.name = 'Dr. ' + raw;
        if (raw.length < 2 || raw.length > 60) e.name = 'Doctor ka naam 2–60 characters ka hona chahiye';

        c.speciality = s('speciality');
        if (!L.SPECIALITIES.includes(c.speciality)) e.speciality = 'Speciality chuniye';

        if (!/^\d+(\.\d{1,2})?$/.test(s('fees')) || +s('fees') > 100000) e.fees = 'Fees 0 se 1,00,000 ke beech ho';
        else c.fees = +s('fees');

        let days = Array.isArray(b.days) ? b.days : s('days').split(',');
        days = [...new Set(days.map(str).filter(d => L.DAYS.includes(d)))];
        if (!days.length) e.days = 'Kam se kam ek available day chuniye';
        c.days = days.sort((a, z) => L.DAYS.indexOf(a) - L.DAYS.indexOf(z));

        c.startTime = s('startTime') || '10:00';
        c.endTime = s('endTime') || '16:00';
        if (!TIME_RE.test(c.startTime)) e.startTime = 'Valid time chuniye';
        if (!TIME_RE.test(c.endTime)) e.endTime = 'Valid time chuniye';
        if (!e.startTime && !e.endTime && L.toMin(c.startTime) + L.SLOT_MIN > L.toMin(c.endTime)) e.endTime = 'End time start se kam se kam 30 min baad ho';

        c.mobile = s('mobile');
        if (c.mobile && !/^\d{10}$/.test(c.mobile)) e.mobile = 'Mobile 10 digit ka hona chahiye';
        c.qualification = s('qualification');
        if (c.qualification.length > 60) e.qualification = 'Maximum 60 characters';
        return { errors: e, clean: c };
    };

    L.validateAppointment = function (b) {
        const e = {}, c = {};
        const s = k => str(b[k]);
        c.patientId = s('patientId');
        if (!c.patientId) e.patientId = 'Patient chuniye';
        c.doctorId = s('doctorId');
        if (!c.doctorId) e.doctorId = 'Doctor chuniye';
        c.date = s('date');
        if (!DATE_RE.test(c.date)) e.date = 'Date chuniye';
        c.time = s('time');
        if (!TIME_RE.test(c.time)) e.time = 'Time slot chuniye';
        c.status = s('status') || 'Pending';
        if (!L.APPT_STATUS.includes(c.status)) e.status = 'Invalid status';
        c.reason = s('reason');
        if (c.reason.length > 200) e.reason = 'Maximum 200 characters';
        c.reminderSent = !!b.reminderSent;
        c.reminderAt = s('reminderAt');
        return { errors: e, clean: c };
    };

    L.validateInvoice = function (b) {
        const e = {}, c = {};
        const s = k => str(b[k]);
        c.patientId = s('patientId');
        if (!c.patientId) e.patientId = 'Patient chuniye';
        c.appointmentId = s('appointmentId');

        const items = Array.isArray(b.items) ? b.items : [];
        c.items = [];
        let bad = false;
        items.forEach(it => {
            const desc = str(it && it.desc), amt = str(it && it.amount);
            if (!desc && !amt) return; // blank row ignored
            if (!desc || desc.length > 80 || !/^\d+(\.\d{1,2})?$/.test(amt) || +amt > 10000000) { bad = true; return; }
            c.items.push({ desc, amount: round2(amt) });
        });
        if (bad) e.items = 'Har item ka naam aur valid amount chahiye';
        else if (!c.items.length) e.items = 'Kam se kam ek item jodiye';
        c.subtotal = round2(c.items.reduce((t, i) => t + i.amount, 0));

        const disc = s('discount') === '' ? 0 : s('discount');
        if (!/^\d+(\.\d{1,2})?$/.test(String(disc)) || +disc > c.subtotal) e.discount = 'Discount 0 se subtotal ke beech ho';
        else c.discount = round2(disc);
        c.total = round2(c.subtotal - (c.discount || 0));

        c.status = s('status') || 'Unpaid';
        if (!L.PAY_STATUS.includes(c.status)) e.status = 'Invalid status';
        c.paymentMode = c.status === 'Paid' ? (L.PAY_MODES.includes(s('paymentMode')) ? s('paymentMode') : 'Cash') : '';
        c.date = DATE_RE.test(s('date')) ? s('date') : L.today();
        c.paidDate = c.status === 'Paid' ? (DATE_RE.test(s('paidDate')) ? s('paidDate') : L.today()) : '';
        return { errors: e, clean: c };
    };

    L.validate = { patients: L.validatePatient, doctors: L.validateDoctor, appointments: L.validateAppointment, invoices: L.validateInvoice };

    /* ---------------- appointment slots ---------------- */
    L.slotsFor = function (doctor) {
        const out = [];
        const start = L.toMin(doctor.startTime || '10:00'), end = L.toMin(doctor.endTime || '16:00');
        for (let t = start; t + L.SLOT_MIN <= end; t += L.SLOT_MIN) out.push(L.fromMin(t));
        return out;
    };

    // appointments: every appointment (any doctor/date); function filters itself
    L.availableSlots = function (doctor, date, appointments, ignoreId) {
        if (!doctor || !DATE_RE.test(date || '')) return [];
        if (!(doctor.days || []).includes(L.DAYS[L.dow(date)])) return [];
        const taken = new Set(appointments
            .filter(a => a.doctorId === doctor.id && a.date === date && a.status !== 'Cancelled' && !(ignoreId && a.id === ignoreId))
            .map(a => a.time));
        const now = L.nowIST();
        return L.slotsFor(doctor).filter(t => !taken.has(t) && !(date < now.date) && !(date === now.date && L.toMin(t) <= now.minutes));
    };

    // ctx: { doctor, patient, appointments, ignoreId, checkPast }
    L.checkAppointment = function (c, ctx) {
        const e = {};
        if (!ctx.patient) e.patientId = 'Patient nahi mila';
        if (!ctx.doctor) { e.doctorId = 'Doctor nahi mila'; return e; }
        if (!DATE_RE.test(c.date) || !TIME_RE.test(c.time)) return e;
        const now = L.nowIST();
        if (ctx.checkPast) {
            if (c.date < now.date) { e.date = 'Date past me nahi ho sakti'; return e; }
        }
        const dayCode = L.DAYS[L.dow(c.date)];
        if (!(ctx.doctor.days || []).includes(dayCode)) {
            e.date = `${ctx.doctor.name} ${L.DAY_NAMES[L.dow(c.date)]} ko available nahi hain (${ctx.doctor.days.join(', ')})`;
            return e;
        }
        if (!L.slotsFor(ctx.doctor).includes(c.time)) { e.time = 'Yeh time slot doctor ke timing me nahi hai'; return e; }
        if (ctx.checkPast && c.date === now.date && L.toMin(c.time) <= now.minutes) { e.time = 'Yeh time nikal chuka hai'; return e; }
        const clash = (ctx.appointments || []).some(a =>
            a.doctorId === c.doctorId && a.date === c.date && a.time === c.time && a.status !== 'Cancelled' && !(ctx.ignoreId && a.id === ctx.ignoreId));
        if (clash && c.status !== 'Cancelled') e.time = 'Yeh slot pehle se booked hai';
        return e;
    };

    L.doctorHasOpenAppointments = (doctorId, appointments) =>
        appointments.some(a => a.doctorId === doctorId && (a.status === 'Pending' || a.status === 'Confirmed'));

    /* ---------------- smart suggestion ---------------- */
    const KEYWORDS = [
        ['Emergency', ['accident', 'bleeding', 'khoon', 'unconscious', 'behosh', 'burn', 'jal gaya', 'poison', 'zeher', 'heart attack', 'emergency', 'दुर्घटना', 'बेहोश']],
        ['Dentist', ['dant', 'daant', 'tooth', 'teeth', 'dental', 'gum', 'masude', 'cavity', 'दांत', 'दाँत']],
        ['Cardiologist', ['chest pain', 'seene', 'heart', 'dil ', 'bp', 'blood pressure', 'palpitation', 'dhadkan', 'cardio', 'सीने', 'दिल']],
        ['Orthopedic', ['bone', 'haddi', 'fracture', 'joint', 'jod ', 'knee', 'ghutna', 'back pain', 'kamar', 'shoulder', 'kandha', 'sprain', 'moch', 'हड्डी', 'घुटना', 'कमर']],
        ['Pediatrician', ['child', 'bacha', 'bachcha', 'baby', 'infant', 'vaccin', 'teeka', 'toddler', 'बच्चा', 'बच्चे']],
        ['Dermatologist', ['skin', 'rash', 'khujli', 'itch', 'pimple', 'acne', 'allergy', 'daad', 'fungal', 'hair fall', 'baal', 'त्वचा', 'खुजली']],
        ['Ophthalmologist', ['eye', 'aankh', 'ankh', 'vision', 'nazar', 'chashma', 'आंख', 'आँख']],
        ['ENT', ['ear', 'kaan', 'nose', 'naak', 'throat', 'gala', 'tonsil', 'sinus', 'कान', 'गला', 'नाक']],
        ['Gynecologist', ['pregnan', 'garbh', 'periods', 'mahawari', 'gynae', 'gynec', 'delivery']],
        ['Neurologist', ['headache', 'sir dard', 'sar dard', 'migraine', 'seizure', 'daura', 'chakkar', 'dizzy', 'paralysis', 'numbness', 'सिर दर्द', 'चक्कर']],
        ['Physician', ['fever', 'bukhar', 'cold', 'jukam', 'zukam', 'cough', 'khansi', 'body pain', 'badan dard', 'weakness', 'kamzori', 'vomit', 'ulti', 'loose motion', 'dast', 'pet dard', 'stomach', 'acidity', 'gas', 'diabetes', 'sugar', 'typhoid', 'dengue', 'malaria', 'infection', 'thakan', 'बुखार', 'खांसी', 'जुकाम', 'कमज़ोरी']]
    ];
    const escRe = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    L.suggestSpeciality = function (text) {
        const t = ' ' + String(text || '').toLowerCase() + ' ';
        for (const [spec, words] of KEYWORDS) {
            for (const w of words) {
                const shortAscii = w.length <= 3 && /^[a-z]+$/.test(w);
                const re = new RegExp('(^|[^a-z])' + escRe(w) + (shortAscii ? '([^a-z]|$)' : ''), 'i');
                if (re.test(t)) return { speciality: spec, matched: w.trim() };
            }
        }
        return null;
    };

    /* ---------------- analytics ---------------- */
    L.rangeSummary = function (data, from, to) {
        const inR = d => !!d && d >= from && d <= to;
        const patients = data.patients.filter(p => inR(p.regDate));
        const appointments = data.appointments.filter(a => inR(a.date));
        const invoices = data.invoices.filter(i => inR(i.date));
        const sum = list => round2(list.reduce((t, i) => t + (i.total || 0), 0));
        const byStatus = Object.fromEntries(L.APPT_STATUS.map(s => [s, appointments.filter(a => a.status === s).length]));
        const apptDoctor = Object.fromEntries(data.appointments.map(a => [a.id, a.doctorId]));
        const byDoctor = data.doctors.map(d => {
            const mine = appointments.filter(a => a.doctorId === d.id);
            const revenue = round2(invoices.filter(i => i.status === 'Paid' && apptDoctor[i.appointmentId] === d.id).reduce((t, i) => t + i.total, 0));
            return { doctor: d, appointments: mine.filter(a => a.status !== 'Cancelled').length, done: mine.filter(a => a.status === 'Done').length, revenue };
        });
        const busiest = byDoctor.filter(x => x.appointments > 0).sort((a, b) => b.appointments - a.appointments)[0] || null;
        return {
            from, to, patients, appointments, invoices, byStatus, byDoctor, busiest,
            paid: sum(invoices.filter(i => i.status === 'Paid')),
            unpaid: sum(invoices.filter(i => i.status === 'Unpaid'))
        };
    };

    /* ---------------- legacy record support (server) ---------------- */
    // Old records only have studentName / dateOfAdmission / rollno (+ optional dob/phone from v2)
    L.normalizePatient = function (d) {
        const dateOf = v => { try { return v ? new Date(v).toISOString().slice(0, 10) : ''; } catch (_) { return ''; } };
        const dob = d.dob ? dateOf(d.dob) : '';
        return {
            id: String(d._id),
            code: d.code || d.patientId || '',
            name: d.name || d.studentName || '',
            age: d.age != null ? d.age : (dob ? L.ageFromDob(dob) : ''),
            gender: d.gender || '',
            mobile: d.mobile || d.phone || '',
            aadhar: d.aadhar || d.aadhaar || '',
            bloodGroup: d.bloodGroup || '',
            emergencyName: d.emergencyName || '',
            emergencyPhone: d.emergencyPhone || '',
            address: d.address || '',
            problem: d.problem || d.rollno || '',
            doctorId: d.doctorId || '',
            photo: d.photo || '',
            emergency: !!d.emergency,
            regDate: d.regDate || d.dateOfAdmission || dateOf(d.createdAt) || '',
            legacyDoctor: !d.doctorId && typeof d.doctor === 'string' ? d.doctor : '',
            legacyDepartment: d.department || '',
            legacyVisits: Array.isArray(d.visits) ? d.visits.map(v => ({
                date: v.date ? new Date(v.date).toISOString() : '', department: v.department || '', doctor: v.doctor || '',
                diagnosis: v.diagnosis || '', status: v.status || '', fees: v.fees || 0
            })) : [],
            createdAt: d.createdAt || null
        };
    };

    return L;
});
