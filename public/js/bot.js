/* MediBot - rule-based assistant (no external AI service). It reads and writes the
   SAME data as the rest of the app, so bookings / searches are real. */
(function () {
    'use strict';
    const L = window.HMSLogic;
    const HMS = window.HMS;
    const ui = HMS.ui, S = HMS.store;
    const { $, esc, icon, fmtDate, fmtTime, money } = ui;
    const D = () => S.data;

    let ctx = { flow: null, slots: {}, await: null, choices: [] };
    let open = false, busy = Promise.resolve();

    /* ---------------- UI ---------------- */
    function build() {
        const root = document.createElement('div');
        root.id = 'bot-root';
        root.innerHTML = `
            <button id="bot-fab" class="bot-fab" aria-label="MediBot chat kholein" aria-expanded="false">
                <span class="bot-ring"></span>${icon('bot', 'h-7 w-7')}
            </button>
            <section id="bot-win" class="bot-win glass-strong" role="dialog" aria-label="MediBot chat" hidden>
                <header class="flex items-center gap-3 bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-3 text-white">
                    <span class="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">${icon('bot', 'h-6 w-6')}</span>
                    <div class="min-w-0 flex-1"><p class="font-extrabold leading-tight">MediBot</p><p class="flex items-center gap-1 text-xs text-white/85"><i class="inline-block h-2 w-2 rounded-full bg-emerald-300"></i> Online · Hospital Assistant</p></div>
                    <button id="bot-clear" class="rounded-lg p-1.5 text-white/85 hover:bg-white/15" title="Chat saaf karein" aria-label="Clear chat">${icon('trash', 'h-4 w-4')}</button>
                    <button id="bot-close" class="rounded-lg p-1.5 text-white/85 hover:bg-white/15" aria-label="Close chat">${icon('x', 'h-5 w-5')}</button>
                </header>
                <div id="bot-msgs" class="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite"></div>
                <div id="bot-chips" class="flex flex-wrap gap-2 px-4 pb-2"></div>
                <form id="bot-form" class="flex items-center gap-2 border-t border-line/70 p-3" autocomplete="off">
                    <input id="bot-input" class="inp !rounded-full" placeholder="Poochiye… (Hindi / English)" maxlength="200" aria-label="Message">
                    <button class="btn btn-primary !rounded-full !px-3.5" aria-label="Send">${icon('send', 'h-4 w-4')}</button>
                </form>
            </section>`;
        document.body.appendChild(root);
        $('#bot-fab').addEventListener('click', toggle);
        $('#bot-close').addEventListener('click', toggle);
        $('#bot-clear').addEventListener('click', () => { $('#bot-msgs').innerHTML = ''; ctx = { flow: null, slots: {}, await: null, choices: [] }; greet(); });
        $('#bot-form').addEventListener('submit', e => { e.preventDefault(); const i = $('#bot-input'); const v = i.value; i.value = ''; send(v); });
        $('#bot-msgs').addEventListener('click', e => {
            const n = e.target.closest('[data-nav]');
            if (n) { HMS.go(n.dataset.nav.replace(/^#/, '')); if (window.innerWidth < 640) toggle(); }
        });
        greet();
    }

    function toggle() {
        open = !open;
        $('#bot-win').hidden = !open;
        $('#bot-fab').setAttribute('aria-expanded', String(open));
        $('#bot-fab').classList.toggle('bot-fab-open', open);
        if (open) setTimeout(() => $('#bot-input').focus(), 120);
    }
    HMS.openBot = () => { if (!open) toggle(); };

    const scroll = () => { const m = $('#bot-msgs'); m.scrollTop = m.scrollHeight; };
    function addMsg(role, html) {
        const el = document.createElement('div');
        el.className = `bot-msg ${role === 'user' ? 'bot-user' : 'bot-bot'}`;
        el.innerHTML = html;
        $('#bot-msgs').appendChild(el);
        scroll();
    }
    function setChips(list) {
        $('#bot-chips').innerHTML = (list || []).slice(0, 8).map(c => `<button type="button" class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join('');
        document.querySelectorAll('#bot-chips [data-chip]').forEach(b => b.addEventListener('click', () => send(b.dataset.chip)));
        scroll();
    }
    // typing animation, then message
    function botSay(html, chips) {
        busy = busy.then(() => new Promise(res => {
            const t = document.createElement('div');
            t.className = 'bot-msg bot-bot typing';
            t.innerHTML = '<span></span><span></span><span></span>';
            $('#bot-msgs').appendChild(t);
            scroll();
            const plain = html.replace(/<[^>]+>/g, '');
            setTimeout(() => { t.remove(); addMsg('bot', html); if (chips) setChips(chips); res(); }, Math.min(1100, 450 + plain.length * 4));
        }));
        return busy;
    }

    function greet() {
        botSay(`Namaste! 🙏 Main <b>MediBot</b> hoon, ${esc(HMS.config.hospitalName)} ka assistant.<br>Main doctor timing, fees, OPD timing bata sakta hoon, <b>appointment book</b> kar sakta hoon aur <b>patient record</b> dhoondh sakta hoon.`,
            ['Doctor timing', 'Doctor fees', 'OPD timing', 'Emergency number', 'Appointment book karo']);
    }

    /* ---------------- text helpers ---------------- */
    const norm = t => String(t).toLowerCase().replace(/[?!,]/g, ' ').replace(/(?<!\d)\.|\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
    const has = (t, ...w) => w.some(x => t.includes(x));
    const pad = (n, w) => String(n).padStart(w, '0');

    const WEEK = { sunday: 0, ravivar: 0, sun: 0, monday: 1, somvar: 1, somwar: 1, mon: 1, tuesday: 2, mangalvar: 2, mangalwar: 2, tue: 2, wednesday: 3, budhvar: 3, budhwar: 3, wed: 3, thursday: 4, guruvar: 4, brihaspativar: 4, thu: 4, friday: 5, shukravar: 5, shukrawar: 5, fri: 5, saturday: 6, shanivar: 6, shaniwar: 6, sat: 6 };
    const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

    function parseDate(t) {
        let m;
        if ((m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) return { date: m[0], used: m[0] };
        if (/\bparso(n)?\b|day after|परसों/.test(t)) return { date: L.today(2), used: (t.match(/\bparso(n)?\b|day after|परसों/) || [''])[0] };
        if (/\bkal\b|tomorrow|कल/.test(t)) return { date: L.today(1), used: (t.match(/\bkal\b|tomorrow|कल/) || [''])[0] };
        if (/\baaj\b|\baj\b|today|आज/.test(t)) return { date: L.today(), used: (t.match(/\baaj\b|\baj\b|today|आज/) || [''])[0] };
        if ((m = t.match(/\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/))) {
            const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : +L.today().slice(0, 4);
            const iso = `${y}-${pad(m[2], 2)}-${pad(m[1], 2)}`;
            if (+m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) return { date: iso, used: m[0] };
        }
        if ((m = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/))) {
            const mo = MONTHS.indexOf(m[2]) + 1;
            let y = +L.today().slice(0, 4), iso = `${y}-${pad(mo, 2)}-${pad(m[1], 2)}`;
            if (iso < L.today()) iso = `${y + 1}-${pad(mo, 2)}-${pad(m[1], 2)}`;
            return { date: iso, used: m[0] };
        }
        const wk = t.match(new RegExp('\\b(' + Object.keys(WEEK).join('|') + ')\\b'));
        if (wk) {
            const now = L.dow(L.today());
            let diff = (WEEK[wk[1]] - now + 7) % 7;
            if (diff === 0) diff = 7;
            return { date: L.today(diff), used: wk[0] };
        }
        return null;
    }

    function parseTime(t, doc, bare) {
        let h, mi = 0, mer = null, used = '', m;
        if ((m = t.match(/\b(\d{1,2}):(\d{2})\s*(am|pm)?/))) { h = +m[1]; mi = +m[2]; mer = m[3] || null; used = m[0]; }
        else if ((m = t.match(/\b(\d{1,2})(?:\.(\d{2}))?\s*(am|pm|baje|bje|o'?clock|बजे)/))) { h = +m[1]; mi = m[2] ? +m[2] : 0; mer = /^(am|pm)$/.test(m[3]) ? m[3] : null; used = m[0]; }
        else if (bare && (m = t.match(/^\s*(\d{1,2})\s*$/))) { h = +m[1]; used = m[0]; }
        else return null;
        if (h > 23 || mi > 59) return null;
        if (!mer) {
            if (/subah|savere|morning|सुबह/.test(t)) mer = 'am';
            else if (/shaam|sham|evening|raat|night|dopahar|afternoon|शाम|दोपहर|रात/.test(t)) mer = 'pm';
        }
        let H = h;
        if (h <= 12 && mer) H = mer === 'pm' ? (h % 12) + 12 : h % 12;
        else if (h >= 1 && h <= 12) {
            const c = [h % 12, (h % 12) + 12];
            const inWin = doc ? c.filter(x => x * 60 + mi >= L.toMin(doc.startTime) && x * 60 + mi < L.toMin(doc.endTime)) : [];
            H = inWin.length ? inWin[0] : (h >= 7 && h <= 11) ? h : h === 12 ? 12 : h + 12;
        }
        return { time: `${pad(H, 2)}:${pad(mi, 2)}`, used };
    }

    function findDoctors(t) {
        const docs = D().doctors;
        const byName = docs.filter(d => d.name.toLowerCase().replace(/^dr\.?\s*/, '').split(/\s+/).some(p => p.length >= 3 && new RegExp('(^|[^a-z])' + p + '([^a-z]|$)').test(t)));
        if (byName.length) return byName;
        const s = L.suggestSpeciality(t) || (L.SPECIALITIES.find(x => t.includes(x.toLowerCase())) ? { speciality: L.SPECIALITIES.find(x => t.includes(x.toLowerCase())) } : null);
        return s ? docs.filter(d => d.speciality === s.speciality) : [];
    }

    function findPatients(t, allowName) {
        const P = D().patients;
        let m;
        if ((m = t.match(/\b(pat|hosp)[-\s]?(\d{1,5})\b/))) {
            const n = +m[2], pre = m[1].toUpperCase();
            const f = P.filter(p => p.code.toUpperCase().startsWith(pre + '-') && L.seqOf(p.code) === n);
            return { list: f, token: m[0] };
        }
        if ((m = t.match(/\b\d{10}\b/))) return { list: P.filter(p => p.mobile === m[0]), token: m[0] };
        if (allowName) {
            const words = t.split(' ').filter(w => w.length >= 3 && !/^(patient|record|dikhao|dikha|search|mera|meri|naam|name|ka|ki|ke|hai|mujhe|kar|karo|do|history|details|appointment|book)$/.test(w));
            if (!words.length) return { list: [], token: '' };
            const scored = P.map(p => ({ p, s: words.filter(w => p.name.toLowerCase().includes(w)).length })).filter(x => x.s > 0);
            const best = Math.max(0, ...scored.map(x => x.s));
            return { list: scored.filter(x => x.s === best).map(x => x.p), token: '' };
        }
        return { list: [], token: '' };
    }

    /* ---------------- reply builders ---------------- */
    const card = inner => `<div class="mt-2 rounded-xl border border-line/70 bg-panel/70 p-3 text-[13px] leading-relaxed">${inner}</div>`;

    function patientCard(p) {
        const doc = ui.patientDoctor(p);
        const last = D().appointments.filter(a => a.patientId === p.id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))[0];
        return card(`<div class="flex items-center gap-3">${ui.avatar(p, 'h-11 w-11 text-sm')}<div class="min-w-0"><b class="block truncate">${esc(p.name)}</b><span class="text-xs text-muted">${esc(p.code)} · ${esc(p.age)} yrs${p.gender ? ' · ' + esc(p.gender) : ''}${p.bloodGroup ? ' · 🩸' + esc(p.bloodGroup) : ''}</span></div></div>
            <div class="mt-2 space-y-0.5">${p.mobile ? `📞 ${esc(p.mobile)}<br>` : ''}${p.problem ? `🩺 ${esc(p.problem)}<br>` : ''}${doc ? `👨‍⚕️ ${esc(doc.name)}<br>` : ''}📅 Registered: ${fmtDate(p.regDate)}${last ? `<br>🕐 Last appt: ${fmtDate(last.date)} ${fmtTime(last.time)} (${esc(last.status)})` : ''}</div>
            <button class="btn btn-primary mt-3 !py-1.5 text-xs" data-nav="/patients/${esc(p.code)}">Open full profile</button>`);
    }

    function doctorLine(d) {
        return `<b>${esc(d.name)}</b> (${esc(d.speciality)})<br><span class="text-muted">${esc(d.days.join(', '))} · ${fmtTime(d.startTime)} – ${fmtTime(d.endTime)} · Fees ${money(d.fees)}</span>`;
    }

    /* ---------------- general intents ---------------- */
    function general(t) {
        const docs = findDoctors(t);
        const P = findPatients(t, false);

        if (/^(hi|hii+|hello|hey|namaste|namaskar|नमस्ते)\b/.test(t)) return [{ html: 'Namaste! 😊 Aap kya jaanna chahte hain?', chips: ['Doctor timing', 'Doctor fees', 'Appointment book karo'] }];
        if (has(t, 'thanks', 'thank', 'shukriya', 'dhanyavad', 'धन्यवाद')) return [{ html: 'Aapka swagat hai! 🙏 Aur kuch madad chahiye?', chips: ['OPD timing', 'Emergency number'] }];
        if (has(t, 'help', 'madad', 'kya kar sakte', 'options', 'kya kya')) return [{ html: 'Main ye kar sakta hoon:<br>• Doctor timing &amp; fees<br>• OPD timing, Emergency number<br>• <b>"Mujhe Dr. Sharma se kal 10 baje appointment chahiye"</b><br>• <b>"PAT-001 ka record dikhao"</b>', chips: ['Doctor timing', 'Appointment book karo', 'PAT-001 ka record dikhao'] }];

        if (has(t, 'emergency', 'ambulance', 'helpline', 'urgent', 'आपातकाल', 'एम्बुलेंस')) {
            const c = HMS.config;
            return [{ html: `🚨 <b>Emergency Number: <a class="underline" href="tel:${esc(c.emergencyNumber)}">${esc(c.emergencyNumber)}</a></b>${c.hospitalPhone ? `<br>Hospital: <a class="underline" href="tel:${esc(c.hospitalPhone)}">${esc(c.hospitalPhone)}</a>` : ''}<br>Emergency 24x7 khuli hai. Upar laal <b>Emergency</b> button se turant patient register kar sakte hain.`, chips: ['OPD timing', 'Doctor timing'] }];
        }
        if (has(t, 'opd', 'hospital timing', 'clinic timing', 'hospital kab', 'kab tak khula', 'opening')) {
            return [{ html: `🕘 <b>OPD Timing:</b> ${esc(HMS.config.opdTiming)}<br>Emergency: 24x7 (${esc(HMS.config.emergencyNumber)})`, chips: ['Doctor timing', 'Appointment book karo'] }];
        }

        if (has(t, 'kitne patient', 'total patient', 'how many', 'kitne mareez', 'revenue', 'kamai', 'collection', 'aaj kitne')) {
            const today = L.today(), s = L.rangeSummary(D(), today, today), all = L.rangeSummary(D(), '0000-01-01', '9999-12-31');
            return [{ html: `📊 <b>Hospital snapshot</b><br>Total patients: <b>${D().patients.length}</b><br>Aaj ke naye patients: <b>${s.patients.length}</b><br>Aaj ki appointments: <b>${s.appointments.filter(a => a.status !== 'Cancelled').length}</b><br>Total revenue (paid): <b>${money(all.paid)}</b>`, chips: ['Doctor timing'] }];
        }

        // patient lookup (code / mobile) or name + record words
        const recordWords = has(t, 'record', 'dikhao', 'dikha do', 'dikhaiye', 'search', 'khojo', 'dhundo', 'ढूंढो', 'details', 'history');
        if (P.list.length || (recordWords && !docs.length)) {
            const r = P.list.length ? P : findPatients(t, true);
            if (r.list.length === 1) return [{ html: 'Ye raha patient ka record:' + patientCard(r.list[0]), chips: [`Appointment book karo ${r.list[0].code}`] }];
            if (r.list.length > 1) return [{ html: `${r.list.length} patients mile. Kaun sa?`, chips: r.list.slice(0, 6).map(p => `${p.code} ka record dikhao`) }];
            if (recordWords) return [{ html: 'Is naam/ID/mobile se koi patient nahi mila. 🔍 Patient ID (jaise <b>PAT-001</b>), 10 digit mobile ya poora naam try karein.', chips: ['Patient list kholo'] }];
        }

        if (has(t, 'fees', 'fee', 'charge', 'kitne paise', 'rate', 'फीस', 'शुल्क', 'kitna lagega')) {
            if (!D().doctors.length) return [{ html: 'Abhi system me koi doctor add nahi hai.' }];
            const list = docs.length ? docs : D().doctors;
            return [{ html: '💰 <b>Consultation Fees</b>' + card(list.map(d => `${esc(d.name)} <span class="text-muted">(${esc(d.speciality)})</span> — <b>${money(d.fees)}</b>`).join('<br>')), chips: ['Doctor timing', 'Appointment book karo'] }];
        }
        if (has(t, 'timing', 'time', 'kab', 'available', 'schedule', 'samay', 'baithte', 'टाइम', 'समय', 'doctor') || docs.length) {
            if (!D().doctors.length) return [{ html: 'Abhi system me koi doctor add nahi hai.' }];
            if (docs.length || has(t, 'doctor', 'timing', 'time', 'available', 'schedule')) {
                const list = docs.length ? docs : D().doctors;
                return [{ html: '👨‍⚕️ <b>Doctor Timing</b>' + card(list.map(doctorLine).join('<hr class="my-2 border-line/60">')), chips: ['Doctor fees', 'Appointment book karo'] }];
            }
        }
        return null;
    }

    /* ---------------- booking flow ---------------- */
    const YES = /^(haan|han|ha|yes|y|yep|confirm|ok|okay|kar do|book kar do|theek hai|thik hai|sahi hai|done|हाँ|हां)\b/;
    const NO = /^(nahi|nahin|no|n|cancel|rehne do|mat karo|stop|band karo|नहीं)\b/;

    function startFlow() { ctx = { flow: 'book', slots: {}, await: null, choices: [] }; }

    // fills slots from text; returns true if anything new was understood
    function extract(raw, t, overwrite) {
        const s = ctx.slots;
        let work = t, found = false;

        if (!s.patientId || overwrite) {
            const r = findPatients(work, ctx.await === 'patient');
            if (r.token) work = work.replace(r.token, ' ');
            if (r.list.length === 1) { s.patientId = r.list[0].id; found = true; }
            else if (r.list.length > 1) { ctx.choices = r.list.slice(0, 6); found = true; ctx.ambiguous = 'patient'; }
        }
        if (!s.doctorId || overwrite) {
            if (ctx.await !== 'patient') {
                const docs = findDoctors(work);
                if (docs.length === 1) { s.doctorId = docs[0].id; found = true; }
                else if (docs.length > 1) { ctx.choices = docs.slice(0, 6); ctx.ambiguous = 'doctor'; found = true; }
            }
        }
        if (!s.date || overwrite) {
            const d = parseDate(work);
            if (d) { s.date = d.date; work = work.replace(d.used, ' '); found = true; }
        }
        if (!s.time || overwrite) {
            const tm = parseTime(work, S.byId('doctors', s.doctorId), ctx.await === 'time');
            if (tm) { s.time = tm.time; found = true; }
        }
        return found;
    }

    async function next(raw) {
        const s = ctx.slots, out = [];
        const doc = S.byId('doctors', s.doctorId), pat = S.byId('patients', s.patientId);

        if (ctx.ambiguous === 'doctor' && !s.doctorId) {
            ctx.ambiguous = null; ctx.await = 'doctor';
            return [{ html: 'Kaun se doctor? 👨‍⚕️', chips: ctx.choices.map(d => d.name) }];
        }
        if (ctx.ambiguous === 'patient' && !s.patientId) {
            ctx.ambiguous = null; ctx.await = 'patient';
            return [{ html: 'Kai patients mile. Kaun sa?', chips: ctx.choices.map(p => p.code) }];
        }
        if (!doc) {
            ctx.await = 'doctor';
            if (!D().doctors.length) { ctx = { flow: null, slots: {}, await: null, choices: [] }; return [{ html: 'Abhi system me koi doctor nahi hai. Pehle Doctors page par doctor add karein.' }]; }
            return [{ html: 'Kis doctor se appointment chahiye? 👨‍⚕️<br><span class="text-xs text-muted">Naam ya problem (jaise "bukhar", "dant dard") bata dein.</span>', chips: D().doctors.map(d => d.name) }];
        }
        if (!s.date) {
            ctx.await = 'date';
            return [{ html: `<b>${esc(doc.name)}</b> ${esc(doc.days.join(', '))} ko ${fmtTime(doc.startTime)}–${fmtTime(doc.endTime)} baithte hain.<br>Kis din chahiye? 📅`, chips: ['Aaj', 'Kal', 'Parso'] }];
        }
        if (!doc.days.includes(L.DAYS[L.dow(s.date)]) || s.date < L.today()) {
            const msg = s.date < L.today() ? 'Ye date nikal chuki hai.' : `${esc(doc.name)} ${L.DAY_NAMES[L.dow(s.date)]} ko available nahi hain (${esc(doc.days.join(', '))}).`;
            s.date = ''; s.time = ''; ctx.await = 'date';
            return [{ html: `${msg}<br>Koi aur din batayein.`, chips: ['Kal', 'Parso'] }];
        }
        const free = L.availableSlots(doc, s.date, D().appointments);
        if (!free.length) {
            s.date = ''; s.time = ''; ctx.await = 'date';
            return [{ html: 'Us din koi slot khali nahi hai. Koi aur din batayein.', chips: ['Kal', 'Parso'] }];
        }
        if (!s.time || !free.includes(s.time)) {
            const wasTime = s.time;
            s.time = ''; ctx.await = 'time';
            const near = free.slice(0, 8).map(fmtTime);
            return [{ html: `${wasTime ? `${fmtTime(wasTime)} available nahi hai.<br>` : ''}${fmtDate(s.date)} ko ye slots khali hain ⏰<br><span class="text-xs text-muted">Kaun sa time chahiye?</span>`, chips: near }];
        }
        if (!pat) {
            ctx.await = 'patient';
            return [{ html: 'Kis patient ke liye? 🧑‍⚕️<br><span class="text-xs text-muted">Patient ID (PAT-001), mobile number ya naam likhein.</span>', chips: [] }];
        }
        ctx.await = 'confirm';
        return [{
            html: 'Please confirm karein ✅' + card(`👤 <b>${esc(pat.name)}</b> (${esc(pat.code)})<br>👨‍⚕️ ${esc(doc.name)} — ${esc(doc.speciality)}<br>📅 ${fmtDate(s.date)} · 🕐 ${fmtTime(s.time)}<br>💰 Fees: ${money(doc.fees)}`),
            chips: ['Haan, book karo', 'Nahi, cancel']
        }];
    }

    async function book() {
        const s = ctx.slots;
        try {
            const rec = await S.create('appointments', { patientId: s.patientId, doctorId: s.doctorId, date: s.date, time: s.time, status: 'Confirmed', reason: 'Booked via MediBot' });
            ctx = { flow: null, slots: {}, await: null, choices: [] };
            const doc = S.byId('doctors', rec.doctorId), pat = S.byId('patients', rec.patientId);
            setTimeout(() => ui.showReminder(rec), 900);
            return [{ html: `🎉 <b>Appointment book ho gayi!</b>` + card(`🆔 ${esc(rec.code)}<br>👤 ${esc(pat.name)}<br>👨‍⚕️ ${esc(doc.name)}<br>📅 ${fmtDate(rec.date)} · 🕐 ${fmtTime(rec.time)}`) + '<span class="text-xs text-muted">WhatsApp reminder bhej diya gaya (demo).</span>', chips: ['Doctor timing', 'Emergency number'] }];
        } catch (e) {
            const errs = e.errors || {};
            if (errs.time || errs.date) { if (errs.time) s.time = ''; if (errs.date) s.date = ''; const r = await next(''); return [{ html: `⚠️ ${esc(errs.time || errs.date)}` }, ...r]; }
            ctx = { flow: null, slots: {}, await: null, choices: [] };
            return [{ html: `⚠️ Booking nahi ho saki: ${esc(e.message)}` }];
        }
    }

    async function respond(raw) {
        const t = norm(raw);
        const bookWords = /appointment|apointment|appoinment|book|booking|slot|milna|dikhana|dikhwana|check ?up|अपॉइंटमेंट|अपॉइन्टमेंट|बुक/.test(t);

        if (ctx.flow === 'book') {
            if (NO.test(t) || has(t, 'cancel', 'rehne do', 'छोड़ो')) { ctx = { flow: null, slots: {}, await: null, choices: [] }; return [{ html: 'Theek hai, appointment cancel kar di. Aur kuch?', chips: ['Doctor timing', 'Appointment book karo'] }]; }
            if (ctx.await === 'confirm' && YES.test(t)) return book();
            const filled = extract(raw, t, ctx.await === 'confirm');
            if (!filled) {
                if (ctx.await === 'patient' || ctx.await === 'doctor') {
                    const r = ctx.await === 'patient' ? findPatients(t, true) : null;
                    if (r && !r.list.length) return [{ html: 'Is naam/ID se patient nahi mila. Pehle <a class="underline" href="#/register">register karein</a> ya sahi ID likhein (jaise PAT-001).' }];
                }
                const g = general(t);
                if (g && !bookWords) { const n = await next(raw); return [...g, ...n]; }
            }
            return next(raw);
        }

        if (bookWords) {
            startFlow();
            extract(raw, t, false);
            return next(raw);
        }
        const g = general(t);
        if (g) return g;

        // problem words -> suggest doctor
        const sug = L.suggestSpeciality(t);
        if (sug) {
            const docs = D().doctors.filter(d => d.speciality === sug.speciality);
            return [{ html: `💡 "${esc(sug.matched)}" ke liye <b>${esc(sug.speciality)}</b> ko dikhana chahiye.` + (docs.length ? card(docs.map(doctorLine).join('<hr class="my-2 border-line/60">')) : '<br>Abhi is speciality ka doctor add nahi hai.'), chips: docs.length ? [`${docs[0].name} se appointment`] : [] }];
        }
        return [{ html: 'Maaf kijiye, main samajh nahi paaya 🙏<br>Aap ye try kar sakte hain:', chips: ['Doctor timing', 'Doctor fees', 'OPD timing', 'Emergency number', 'Appointment book karo', 'PAT-001 ka record dikhao'] }];
    }

    async function send(text) {
        text = String(text || '').trim();
        if (!text) return;
        addMsg('user', esc(text));
        setChips([]);
        let replies;
        try { replies = await respond(text); }
        catch (e) { console.error(e); replies = [{ html: '⚠️ Kuch gadbad ho gayi, dobara try karein.' }]; }
        for (const r of replies) await botSay(r.html, r.chips);
    }
    HMS.botSend = send;

    function init() { build(); }
    HMS.initBot = init;
})();
