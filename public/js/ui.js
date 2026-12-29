(function () {
    'use strict';
    const L = window.HMSLogic;
    const HMS = (window.HMS = window.HMS || {});
    const ui = (HMS.ui = {});

    /* ---------------- basics ---------------- */
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
    Object.assign(ui, { $, $$, esc, debounce });

    const ICONS = {
        grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
        users: 'M17 20v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M10 10a4 4 0 100-8 4 4 0 000 8zM21 20v-2a4 4 0 00-3-3.9M16 2.1a4 4 0 010 7.8',
        userPlus: 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM19 8v6M22 11h-6',
        userCheck: 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM17 11l2 2 4-4',
        calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z',
        receipt: 'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8',
        chart: 'M12 20V10M18 20V4M6 20v-4',
        bell: 'M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0',
        mic: 'M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3zM19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8',
        sun: 'M12 17a5 5 0 100-10 5 5 0 000 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
        moon: 'M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z',
        alert: 'M12 9v4M12 17h.01M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
        send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
        download: 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3',
        eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
        menu: 'M3 12h18M3 6h18M3 18h18',
        drop: 'M12 2.7l5.7 5.6a8 8 0 11-11.4 0z',
        chat: 'M21 11.5a8.4 8.4 0 01-12.4 7.4L3 21l2.1-5.5A8.4 8.4 0 1121 11.5z',
        bot: 'M12 8V4H8M4 8h16a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2v-8a2 2 0 012-2zM2 14h2M20 14h2M15 13v2M9 13v2',
        qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v3M14 20h3M20 20h1',
        print: 'M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6z',
        edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z',
        trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6',
        plus: 'M12 5v14M5 12h14',
        x: 'M6 6l12 12M18 6L6 18',
        search: 'M21 21l-4.3-4.3M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z',
        check: 'M5 13l4 4L19 7',
        left: 'M15 18l-6-6 6-6',
        right: 'M9 18l6-6-6-6',
        down: 'M6 9l6 6 6-6',
        up: 'M18 15l-6-6-6 6',
        clock: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2',
        rupee: 'M6 3h12M6 8h12M6 13l8.5 8M6 13h3a4 4 0 000-8',
        activity: 'M22 12h-4l-3 9L9 3l-3 9H2',
        user: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z',
        phone: 'M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8a2 2 0 01-.5 2.1L8 9.9a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.8.7a2 2 0 011.7 2z',
        file: 'M13 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V9zM13 2v7h7',
        star: 'M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3L5.8 21l1.2-6.8-5-4.9 6.9-1z'
    };
    ui.icon = (n, cls = 'h-5 w-5') =>
        `<svg viewBox="0 0 24 24" class="${cls}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n] || ''}"/></svg>`;
    const icon = ui.icon;

    /* ---------------- formatting ---------------- */
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    ui.fmtDate = v => {
        if (!v) return '—';
        const s = String(v);
        if (L.DATE_RE.test(s)) return `${s.slice(8, 10)} ${MONTHS[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`;
        const d = new Date(s);
        return isNaN(d) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
    };
    ui.fmtTime = t => {
        if (!t) return '—';
        const [h, m] = t.split(':').map(Number);
        return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
    };
    ui.fmtDateTime = v => {
        const d = new Date(v);
        return isNaN(d) ? '—' : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
    };
    ui.money = n => '₹' + Number(n || 0).toLocaleString('en-IN');
    ui.initials = n => (String(n || '?').replace(/^dr\.?\s*/i, '').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('') || '?').toUpperCase();

    ui.avatar = (o, size = 'h-10 w-10 text-sm') => {
        const name = o.name || '?';
        if (o.photo) return `<img src="${esc(o.photo)}" alt="" class="${size} shrink-0 rounded-full object-cover ring-2 ring-white/60 dark:ring-white/10">`;
        return `<span class="${size} flex shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 font-bold shadow-sm">${esc(ui.initials(name))}</span>`;
    };

    const BADGE = {
        Pending: 'bg-emerald-100 text-emerald-800',
        Confirmed: 'bg-emerald-100 text-emerald-800',
        Done: 'bg-emerald-100 text-emerald-800',
        Cancelled: 'bg-slate-200 text-slate-700',
        Paid: 'bg-emerald-100 text-emerald-800',
        Unpaid: 'bg-red-100 text-red-800',
        Emergency: 'bg-red-100 text-red-800'
    };
    ui.badge = s => s ? `<span class="badge ${BADGE[s] || 'bg-slate-500/15 text-muted'}">${esc(s)}</span>` : '';

    /* ---------------- lookups used everywhere ---------------- */
    const D = () => HMS.store.data;
    ui.patientDoctor = p => {
        const d = D();
        let doc = p.doctorId ? HMS.store.byId('doctors', p.doctorId) : null;
        if (!doc) {
            const last = d.appointments.filter(a => a.patientId === p.id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))[0];
            if (last) doc = HMS.store.byId('doctors', last.doctorId);
        }
        return doc;
    };
    ui.docLabel = d => d ? `${d.name} — ${d.speciality}` : '';

    /* ---------------- toast ---------------- */
    ui.toast = function (msg, type = 'ok') {
        const el = document.createElement('div');
        const color = type === 'err' ? 'bg-red-500' : type === 'info' ? 'bg-slate-800' : 'bg-emerald-600';
        el.className = `toast pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-xl bg-${color} px-4 py-3 text-sm font-semibold text-white shadow`;
        el.setAttribute('role', 'status');
        el.innerHTML = `${icon(type === 'err' ? 'alert' : 'check', 'h-5 w-5 shrink-0')}<span>${esc(msg)}</span>`;
        $('#toasts').appendChild(el);
        setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(-8px)'; setTimeout(() => el.remove(), 250); }, 3600);
    };

    /* ---------------- modal + confirm ---------------- */
    ui.closeModal = () => { $('#modal-root').innerHTML = ''; };
    ui.openModal = function (html, o = {}) {
        ui.closeModal();
        const root = $('#modal-root');
        root.innerHTML = `
            <div class="modal-back fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-4" data-backdrop>
                <div role="dialog" aria-modal="true" class="modal-box glass-strong max-h-[92vh] w-full overflow-y-auto rounded-t-3xl shadow-2xl sm:rounded-3xl ${o.wide ? 'sm:max-w-3xl' : o.narrow ? 'sm:max-w-sm' : 'sm:max-w-xl'}">${html}</div>
            </div>`;
        root.firstElementChild.addEventListener('mousedown', e => { if (e.target.hasAttribute('data-backdrop')) ui.closeModal(); });
        $$('[data-close]', root).forEach(b => b.addEventListener('click', ui.closeModal));
        return root;
    };
    ui.modalHead = (title, sub = '') => `
        <div class="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line/70 bg-panel/80 px-5 py-4 backdrop-blur">
            <div><h2 class="text-lg font-extrabold">${title}</h2>${sub ? `<p class="text-xs text-muted">${sub}</p>` : ''}</div>
            <button type="button" class="rounded-lg p-1.5 text-muted hover:bg-line/60" data-close aria-label="Close">${icon('x')}</button>
        </div>`;

    ui.confirm = function ({ title = 'Are you sure?', text = '', confirmLabel = 'Yes, delete', danger = true } = {}) {
        return new Promise(resolve => {
            const root = $('#confirm-root');
            root.innerHTML = `
                <div class="modal-back fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
                    <div role="alertdialog" aria-modal="true" class="modal-box glass-strong w-full max-w-sm rounded-3xl p-6 shadow-2xl">
                        <div class="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl ${danger ? 'bg-red-500/15 text-red-500' : 'bg-blue-500/15 text-blue-500'}">${icon(danger ? 'trash' : 'alert', 'h-6 w-6')}</div>
                        <h2 class="text-lg font-extrabold">${esc(title)}</h2>
                        <p class="mt-1 text-sm text-muted">${text}</p>
                        <div class="mt-6 flex justify-end gap-2">
                            <button class="btn btn-ghost" data-no>Cancel</button>
                            <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes>${esc(confirmLabel)}</button>
                        </div>
                    </div>
                </div>`;
            const done = v => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); resolve(v); };
            const onKey = e => { if (e.key === 'Escape') done(false); };
            document.addEventListener('keydown', onKey);
            $('[data-yes]', root).addEventListener('click', () => done(true));
            $('[data-no]', root).addEventListener('click', () => done(false));
            $('[data-no]', root).focus();
        });
    };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#confirm-root').innerHTML) ui.closeModal(); });

    /* ---------------- form helpers ---------------- */
    ui.field = (label, hi, name, control, o = {}) =>
        `<div class="${o.cls || ''}"><label class="lbl" for="f_${name}">${label}${o.req ? '<span class="text-red-500"> *</span>' : ''}</label>${control}${o.hint || ''}<p class="err" data-err="${name}"></p></div>`;
    ui.input = (name, v, attrs = '') => `<input id="f_${name}" name="${name}" class="inp" value="${esc(v == null ? '' : v)}" ${attrs}>`;
    ui.select = (name, list, sel, placeholder = 'Select') =>
        `<select id="f_${name}" name="${name}" class="inp"><option value="">${esc(placeholder)}</option>${list.map(o => {
            const val = typeof o === 'object' ? o.value : o, lab = typeof o === 'object' ? o.label : o;
            return `<option value="${esc(val)}" ${val === sel ? 'selected' : ''}>${esc(lab)}</option>`;
        }).join('')}</select>`;
    ui.readForm = form => Object.fromEntries(new FormData(form).entries());
    ui.showErrors = function (root, errors) {
        $$('[data-err]', root).forEach(p => (p.textContent = ''));
        $$('.inp.invalid', root).forEach(i => i.classList.remove('invalid'));
        let first = null;
        Object.entries(errors || {}).forEach(([k, msg]) => {
            const p = $(`[data-err="${k}"]`, root), inp = $(`[name="${k}"]`, root);
            if (p) p.textContent = msg;
            if (inp) { inp.classList.add('invalid'); first = first || inp; }
        });
        if (first) { first.focus(); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
        return !!first;
    };
    ui.digitsOnly = root => $$('[data-digits]', root).forEach(i => i.addEventListener('input', () => { i.value = i.value.replace(/\D/g, ''); }));

    ui.resizePhoto = (file, max = 260) => new Promise((resolve, reject) => {
        if (!file || !/^image\//.test(file.type)) return reject(new Error('Only image files are allowed'));
        const fr = new FileReader();
        fr.onerror = () => reject(new Error('Unable to read photo'));
        fr.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('Unable to open this image file'));
            img.onload = () => {
                const s = Math.min(1, max / Math.max(img.width, img.height));
                const c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(img.width * s));
                c.height = Math.max(1, Math.round(img.height * s));
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                resolve(c.toDataURL('image/jpeg', 0.82));
            };
            img.src = fr.result;
        };
        fr.readAsDataURL(file);
    });

    /* ---------------- QR + print ---------------- */
    ui.qrText = function (p) {
        const base = /^https?:/.test(location.protocol) ? location.href.split('#')[0] + '#/patients/' + p.code : '';
        const lines = [`ID: ${p.code}`, `Name: ${String(p.name).slice(0, 30)}`, `Age: ${p.age}${p.gender ? ' ' + p.gender : ''}`, p.bloodGroup ? `Blood: ${p.bloodGroup}` : '', p.mobile ? `Mobile: ${p.mobile}` : '', base].filter(Boolean);
        return lines.join('\n');
    };
    ui.qrInto = function (el, p, size = 120) {
        if (!el) return;
        el.innerHTML = '';
        if (!window.QRCode) { el.innerHTML = `<div style="font-size:10px;color:#64748b;text-align:center">${esc(p.code)}</div>`; return; }
        try { new QRCode(el, { text: ui.qrText(p), width: size, height: size, correctLevel: QRCode.CorrectLevel.L }); }
        catch (_) {
            try { new QRCode(el, { text: `${p.code} | ${p.name}`.slice(0, 120), width: size, height: size, correctLevel: QRCode.CorrectLevel.L }); } catch (__) { /* skip */ }
        }
    };

    ui.printHtml = function (html, after) {
        const root = $('#print-root');
        root.innerHTML = html;
        if (after) after(root);
        document.body.classList.add('printing');
        const cleanup = () => { document.body.classList.remove('printing'); root.innerHTML = ''; window.removeEventListener('afterprint', cleanup); };
        window.addEventListener('afterprint', cleanup);
        setTimeout(() => { try { window.print(); } catch (_) { cleanup(); } }, 250);
    };

    ui.printIdCard = function (p) {
        const doc = ui.patientDoctor(p);
        const html = `
        <div style="width:86mm;height:54mm;border:1px solid #0b2545;border-radius:3mm;overflow:hidden;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#0f172a;background:#fff;display:flex;flex-direction:column">
            <div style="background:linear-gradient(90deg,#1d4ed8,#0891b2);color:#fff;padding:2mm 3mm;display:flex;justify-content:space-between;align-items:center">
                <b style="font-size:9pt">${esc(HMS.config.hospitalName)}</b><span style="font-size:7pt;letter-spacing:.5px">PATIENT ID CARD</span>
            </div>
            <div style="flex:1;display:flex;gap:3mm;padding:2.5mm 3mm">
                <div style="width:20mm;flex:none">
                    ${p.photo ? `<img src="${esc(p.photo)}" style="width:20mm;height:24mm;object-fit:cover;border-radius:1.5mm;border:1px solid #cbd5e1">`
                        : `<div style="width:20mm;height:24mm;border-radius:1.5mm;background:#dbeafe;color:#1d4ed8;font-weight:800;font-size:16pt;display:flex;align-items:center;justify-content:center">${esc(ui.initials(p.name))}</div>`}
                    <div style="margin-top:1mm;text-align:center;font-weight:800;font-size:8pt;color:#1d4ed8">${esc(p.code)}</div>
                </div>
                <div style="flex:1;font-size:7.5pt;line-height:1.45;min-width:0">
                    <div style="font-size:10pt;font-weight:800">${esc(p.name)}</div>
                    <div>Age/Sex: <b>${esc(p.age)}${p.gender ? ' / ' + esc(p.gender) : ''}</b> &nbsp; Blood: <b style="color:#dc2626">${esc(p.bloodGroup || '—')}</b></div>
                    <div>Mobile: <b>${esc(p.mobile || '—')}</b></div>
                    <div>Emergency: <b>${esc(p.emergencyName || '—')} ${esc(p.emergencyPhone || '')}</b></div>
                    ${doc ? `<div>Doctor: <b>${esc(doc.name)}</b></div>` : ''}
                    <div>Reg: <b>${esc(ui.fmtDate(p.regDate))}</b></div>
                </div>
                <div class="qr-slot" style="width:20mm;flex:none"></div>
            </div>
        </div>`;
        ui.printHtml(html, root => ui.qrInto($('.qr-slot', root), p, 72));
    };

    ui.invoiceHtml = function (inv) {
        const p = HMS.store.byId('patients', inv.patientId) || { name: 'Deleted patient', code: '' };
        const apt = inv.appointmentId ? HMS.store.byId('appointments', inv.appointmentId) : null;
        const doc = apt ? HMS.store.byId('doctors', apt.doctorId) : null;
        const paid = inv.status === 'Paid';
        return `
        <div style="width:148mm;max-width:100%;margin:auto;background:#fff;color:#0f172a;font-family:'Plus Jakarta Sans',Arial,sans-serif;border:1px solid #cbd5e1;border-radius:3mm;padding:8mm;position:relative;font-size:10pt">
            <div style="display:flex;justify-content:space-between;border-bottom:2px solid #1d4ed8;padding-bottom:3mm">
                <div><div style="font-size:15pt;font-weight:800;color:#1d4ed8">${esc(HMS.config.hospitalName)}</div>
                <div style="font-size:8pt;color:#64748b">${esc(HMS.config.hospitalPhone ? 'Phone: ' + HMS.config.hospitalPhone + ' · ' : '')}Emergency: ${esc(HMS.config.emergencyNumber)}</div></div>
                <div style="text-align:right"><div style="font-size:13pt;font-weight:800">INVOICE</div><div style="font-size:9pt">${esc(inv.code)}</div><div style="font-size:8pt;color:#64748b">${esc(ui.fmtDate(inv.date))}</div></div>
            </div>
            <div style="display:flex;justify-content:space-between;margin:4mm 0;font-size:9pt">
                <div><div style="color:#64748b">Billed to</div><b>${esc(p.name)}</b><div>${esc(p.code)}${p.mobile ? ' · ' + esc(p.mobile) : ''}</div></div>
                ${doc ? `<div style="text-align:right"><div style="color:#64748b">Doctor</div><b>${esc(doc.name)}</b><div>${esc(doc.speciality)}</div></div>` : ''}
            </div>
            <table style="width:100%;border-collapse:collapse;font-size:9.5pt">
                <thead><tr style="background:#eff6ff"><th style="text-align:left;padding:2mm;border-bottom:1px solid #bfdbfe">#</th><th style="text-align:left;padding:2mm;border-bottom:1px solid #bfdbfe">Description</th><th style="text-align:right;padding:2mm;border-bottom:1px solid #bfdbfe">Amount</th></tr></thead>
                <tbody>${inv.items.map((it, i) => `<tr><td style="padding:2mm;border-bottom:1px solid #e2e8f0">${i + 1}</td><td style="padding:2mm;border-bottom:1px solid #e2e8f0">${esc(it.desc)}</td><td style="padding:2mm;border-bottom:1px solid #e2e8f0;text-align:right">${esc(ui.money(it.amount))}</td></tr>`).join('')}</tbody>
            </table>
            <div style="margin-top:3mm;margin-left:auto;width:55%;font-size:9.5pt">
                <div style="display:flex;justify-content:space-between;padding:1mm 0"><span>Subtotal</span><span>${esc(ui.money(inv.subtotal))}</span></div>
                ${inv.discount ? `<div style="display:flex;justify-content:space-between;padding:1mm 0"><span>Discount</span><span>- ${esc(ui.money(inv.discount))}</span></div>` : ''}
                <div style="display:flex;justify-content:space-between;padding:2mm 0;border-top:2px solid #0f172a;font-weight:800;font-size:11.5pt"><span>Total</span><span>${esc(ui.money(inv.total))}</span></div>
            </div>
            <div style="margin-top:3mm;display:flex;justify-content:space-between;align-items:center;font-size:9pt">
                <div>Payment: <b>${paid ? 'Paid via ' + esc(inv.paymentMode || 'Cash') : 'Unpaid'}</b></div>
                <div style="border:2px solid ${paid ? '#059669' : '#dc2626'};color:${paid ? '#059669' : '#dc2626'};padding:1mm 4mm;border-radius:2mm;font-weight:800;letter-spacing:2px;transform:rotate(-6deg)">${paid ? 'PAID' : 'UNPAID'}</div>
            </div>
            <div style="margin-top:6mm;border-top:1px dashed #94a3b8;padding-top:2mm;text-align:center;font-size:8pt;color:#64748b">Thank you · धन्यवाद — Get well soon!</div>
        </div>`;
    };
    ui.printInvoice = inv => ui.printHtml(ui.invoiceHtml(inv));

    /* ---------------- notifications ---------------- */
    const NKEY = 'hms_notifs_v1';
    const notifs = (HMS.notifs = {
        list() { try { return JSON.parse(localStorage.getItem(NKEY) || '[]'); } catch (_) { return []; } },
        save(l) { try { localStorage.setItem(NKEY, JSON.stringify(l.slice(0, 40))); } catch (_) { /* ignore */ } },
        add(kind, title, text) {
            const l = notifs.list();
            l.unshift({ id: Date.now() + Math.random(), ts: new Date().toISOString(), kind, title, text, read: false });
            notifs.save(l);
            if (notifs.onChange) notifs.onChange();
        },
        unread() { return notifs.list().filter(n => !n.read).length; },
        markAllRead() { notifs.save(notifs.list().map(n => ({ ...n, read: true }))); if (notifs.onChange) notifs.onChange(); },
        clear() { notifs.save([]); if (notifs.onChange) notifs.onChange(); }
    });

    HMS.store.subscribe(ev => {
        const S = HMS.store, r = ev.record;
        if (!r || ev.type === 'reset') return;
        if (ev.resource === 'patients' && ev.type === 'create') {
            notifs.add(r.emergency ? 'emergency' : 'patient', r.emergency ? '🚨 Emergency patient' : 'New patient registered', `${r.name} (${r.code})${r.problem ? ' — ' + r.problem : ''}`);
        } else if (ev.resource === 'appointments') {
            const p = S.byId('patients', r.patientId), d = S.byId('doctors', r.doctorId);
            const who = `${p ? p.name : 'Patient'} → ${d ? d.name : 'Doctor'}, ${ui.fmtDate(r.date)} ${ui.fmtTime(r.time)}`;
            if (ev.type === 'create') notifs.add('appointment', 'New appointment', who);
            else if (ev.type === 'update' && ev.prev && ev.prev.status !== r.status) notifs.add('appointment', `Appointment ${r.status}`, who);
        } else if (ev.resource === 'invoices') {
            const p = S.byId('patients', r.patientId);
            if (ev.type === 'create') notifs.add('billing', `Invoice ${r.code} created`, `${p ? p.name : ''} — ${ui.money(r.total)} (${r.status})`);
            else if (ev.type === 'update' && ev.prev && ev.prev.status !== 'Paid' && r.status === 'Paid') notifs.add('billing', 'Payment received', `${r.code} — ${ui.money(r.total)} via ${r.paymentMode}`);
        }
    });

    /* ---------------- WhatsApp reminder (demo) ---------------- */
    ui.reminderText = function (a) {
        const p = HMS.store.byId('patients', a.patientId), d = HMS.store.byId('doctors', a.doctorId);
        return [
            `🏥 *${HMS.config.hospitalName}*`,
            `Hello ${p ? p.name : ''}, your appointment has been booked.`,
            '',
            `👨‍⚕️ ${d ? d.name + ' (' + d.speciality + ')' : ''}`,
            `📅 ${ui.fmtDate(a.date)}   🕐 ${ui.fmtTime(a.time)}`,
            `🆔 Patient ID: ${p ? p.code : ''}`,
            '',
            'Please arrive 10 minutes early.',
            `Emergency: ${HMS.config.emergencyNumber}`
        ].join('\n');
    };
    ui.showReminder = function (a) {
        const p = HMS.store.byId('patients', a.patientId);
        const text = ui.reminderText(a);
        const to = p && /^\d{10}$/.test(p.mobile || '') ? '91' + p.mobile : '';
        ui.openModal(`
            <div class="p-6 text-center">
                <div class="pop mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">${icon('check', 'h-9 w-9')}</div>
                <h2 class="text-xl font-extrabold">Reminder Sent ✓</h2>
                <p class="text-sm text-muted">WhatsApp reminder (demo) sent${p ? ' to ' + esc(p.name) + ' at ' + esc(p.mobile) : ''}.</p>
                <div class="mx-auto mt-4 max-w-sm rounded-2xl bg-[#e7ffdb] p-4 text-left text-[13px] leading-relaxed text-slate-800 shadow-inner dark:bg-[#0f3d2e] dark:text-emerald-50"><div class="mb-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Message preview</div><div class="whitespace-pre-line">${esc(text).replace(/\*([^*]+)\*/g, '<b>$1</b>')}</div><div class="mt-1 text-right text-[10px] opacity-60">${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} ✓✓</div></div>
                <div class="mt-5 flex flex-wrap justify-center gap-2">
                    <a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/${to}?text=${encodeURIComponent(text)}">${icon('chat', 'h-4 w-4')} Open in WhatsApp</a>
                    <button class="btn btn-ghost" data-close>Close</button>
                </div>
            </div>`, { narrow: false });
        if (!a.reminderSent) HMS.store.update('appointments', a.id, { reminderSent: true, reminderAt: new Date().toISOString() }).catch(() => {});
    };
})();
