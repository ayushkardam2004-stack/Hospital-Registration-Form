(function () {
    'use strict';
    const L = window.HMSLogic;
    const HMS = window.HMS;
    const ui = HMS.ui, S = HMS.store, P = HMS.p;
    const { $, $$, esc, icon, fmtDate, fmtTime, money, avatar, badge, toast, debounce } = ui;
    const pages = HMS.pages;
    const D = () => S.data;
    const view = () => $('#view');
    const modals = (HMS.modals = {});

    const ctrlError = (form, err) => {
        if (err.errors && Object.keys(err.errors).length) ui.showErrors(form, err.errors);
        toast(err.message, 'err');
    };
    const modalFooter = (label, extra = '') => `
        <div class="flex flex-wrap justify-end gap-2 border-t border-line/70 px-5 py-4">${extra}
            <button type="button" class="btn btn-ghost" data-close>Cancel / रद्द करें</button>
            <button type="submit" class="btn btn-primary" data-submit>${label}</button>
        </div>`;

    /* ====================================================================== */
    /* 4. DOCTORS                                                             */
    /* ====================================================================== */
    modals.doctor = function (doc) {
        const v = doc || { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], startTime: '10:00', endTime: '16:00', speciality: '' };
        ui.openModal(`<form id="df" novalidate autocomplete="off">
            ${ui.modalHead(doc ? 'Edit Doctor' : 'Add Doctor', doc ? esc(doc.code) : 'Naya doctor jodein · नया डॉक्टर')}
            <div class="grid gap-4 p-5 sm:grid-cols-2">
                ${ui.field('Doctor Name', 'नाम', 'name', ui.input('name', (v.name || '').replace(/^Dr\.\s*/, ''), 'type="text" maxlength="60" placeholder="e.g. Anil Sharma"'), { req: true, cls: 'sm:col-span-2' })}
                ${ui.field('Speciality', 'विशेषज्ञता', 'speciality', ui.select('speciality', L.SPECIALITIES, v.speciality), { req: true })}
                ${ui.field('Fees (₹)', 'फ़ीस', 'fees', ui.input('fees', v.fees, 'type="number" min="0" max="100000" inputmode="numeric" placeholder="e.g. 500"'), { req: true })}
                ${ui.field('Qualification', 'योग्यता', 'qualification', ui.input('qualification', v.qualification, 'type="text" maxlength="60" placeholder="MBBS, MD"'))}
                ${ui.field('Mobile', 'मोबाइल', 'mobile', ui.input('mobile', v.mobile, 'type="tel" inputmode="numeric" maxlength="10" data-digits placeholder="10 digit"'))}
                ${ui.field('Available Days', 'उपलब्ध दिन', 'days', `<div class="flex flex-wrap gap-2">${L.DAYS.map(d => `<label class="cursor-pointer"><input type="checkbox" name="days" value="${d}" class="peer sr-only" ${(v.days || []).includes(d) ? 'checked' : ''}><span class="inline-block rounded-lg border border-line px-3 py-1.5 text-sm font-semibold transition peer-checked:border-blue-600 peer-checked:bg-blue-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400">${d}</span></label>`).join('')}</div>`, { req: true, cls: 'sm:col-span-2' })}
                ${ui.field('Start Time', 'शुरू', 'startTime', ui.input('startTime', v.startTime, 'type="time" step="1800"'))}
                ${ui.field('End Time', 'खत्म', 'endTime', ui.input('endTime', v.endTime, 'type="time" step="1800"'))}
            </div>${modalFooter(doc ? 'Save Changes' : 'Add Doctor')}</form>`);
        const form = $('#df');
        ui.digitsOnly(form);
        form.addEventListener('submit', async e => {
            e.preventDefault();
            const body = { ...ui.readForm(form), days: $$('[name=days]:checked', form).map(i => i.value) };
            const { errors } = L.validateDoctor(body);
            if (Object.keys(errors).length) return ui.showErrors(form, errors);
            $('[data-submit]', form).disabled = true;
            try {
                if (doc) await S.update('doctors', doc.id, body); else await S.create('doctors', body);
                ui.closeModal();
                toast(doc ? 'Doctor Updated Successfully' : 'Doctor Added Successfully');
            } catch (err) { $('[data-submit]', form).disabled = false; ctrlError(form, err); }
        });
    };

    modals.doctorView = function (doc) {
        const up = D().appointments.filter(a => a.doctorId === doc.id && a.date >= L.today() && a.status !== 'Cancelled').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 6);
        ui.openModal(`${ui.modalHead(esc(doc.name), `${esc(doc.speciality)} · ${esc(doc.code)}`)}
            <div class="space-y-4 p-5">
                <div class="flex items-center gap-4">${avatar(doc, 'h-16 w-16 text-xl')}<div class="text-sm"><p><b>Fees:</b> ${money(doc.fees)}</p><p><b>Timing:</b> ${fmtTime(doc.startTime)} – ${fmtTime(doc.endTime)}</p>${doc.qualification ? `<p><b>Qualification:</b> ${esc(doc.qualification)}</p>` : ''}${doc.mobile ? `<p><b>Mobile:</b> ${esc(doc.mobile)}</p>` : ''}</div></div>
                <div class="flex flex-wrap gap-2">${L.DAYS.map(d => `<span class="rounded-lg px-3 py-1 text-xs font-bold ${doc.days.includes(d) ? 'bg-blue-600 text-white' : 'bg-line/50 text-muted'}">${d}</span>`).join('')}</div>
                <div><h3 class="mb-2 text-sm font-bold">Upcoming appointments</h3>${up.length ? `<ul class="divide-y divide-line/60 rounded-xl border border-line/70">${up.map(a => { const p = S.byId('patients', a.patientId); return `<li class="flex items-center justify-between gap-2 px-3 py-2 text-sm"><span>${fmtDate(a.date)} · ${fmtTime(a.time)}</span><span class="truncate font-semibold">${esc(p ? p.name : '—')}</span>${badge(a.status)}</li>`; }).join('')}</ul>` : '<p class="text-sm text-muted">Koi upcoming appointment nahi.</p>'}</div>
            </div>
            <div class="flex justify-end gap-2 border-t border-line/70 px-5 py-4"><button class="btn btn-ghost" data-close>Close</button><button class="btn btn-primary" id="dv-book">${icon('calendar', 'h-4 w-4')} Book Appointment</button></div>`);
        $('#dv-book').addEventListener('click', () => modals.appointment({ doctorId: doc.id }));
    };

    pages.doctors = function () {
        const list = D().doctors;
        const today = L.DAYS[L.dow(L.today())];
        view().innerHTML = `
            ${P.head('Doctors', 'डॉक्टर प्रबंधन', `${list.length} doctor${list.length === 1 ? '' : 's'}`, `<button class="btn btn-primary" id="d-add">${icon('plus', 'h-4 w-4')} Add Doctor</button>`)}
            ${list.length ? `<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">${list.map(d => {
                const n = D().appointments.filter(a => a.doctorId === d.id && a.date === L.today() && a.status !== 'Cancelled').length;
                const avail = d.days.includes(today);
                return `<article class="glass card-hover rounded-2xl p-5">
                    <div class="flex items-start gap-4">${avatar(d, 'h-14 w-14 text-lg')}
                        <div class="min-w-0 flex-1"><h3 class="truncate text-lg font-extrabold">${esc(d.name)}</h3><p class="text-sm font-semibold text-blue-600 dark:text-blue-300">${esc(d.speciality)}</p><p class="truncate text-xs text-muted">${esc(d.qualification || d.code)}</p></div>
                        <span class="badge ${avail ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-slate-500/15 text-muted'}">${avail ? 'Aaj available' : 'Aaj off'}</span></div>
                    <div class="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                        <div class="rounded-xl bg-blue-500/10 p-2"><b class="block text-base text-blue-600 dark:text-blue-300">${money(d.fees)}</b>Fees</div>
                        <div class="col-span-1 rounded-xl bg-cyan-500/10 p-2"><b class="block text-base text-cyan-600 dark:text-cyan-300">${n}</b>Aaj appts</div>
                        <div class="rounded-xl bg-indigo-500/10 p-2"><b class="block text-[13px] leading-6 text-indigo-600 dark:text-indigo-300">${fmtTime(d.startTime)}</b>se ${fmtTime(d.endTime)}</div>
                    </div>
                    <div class="mt-3 flex flex-wrap gap-1">${L.DAYS.map(x => `<span class="rounded-md px-2 py-0.5 text-[11px] font-bold ${d.days.includes(x) ? 'bg-blue-600/90 text-white' : 'bg-line/50 text-muted'}">${x}</span>`).join('')}</div>
                    <div class="mt-4 flex gap-2">
                        <button class="btn btn-ghost flex-1 !py-2" data-view="${esc(d.id)}">${icon('eye', 'h-4 w-4')} View</button>
                        <button class="btn btn-ghost !px-3 !py-2" data-edit="${esc(d.id)}" aria-label="Edit">${icon('edit', 'h-4 w-4')}</button>
                        <button class="btn btn-ghost !px-3 !py-2 text-red-500" data-del="${esc(d.id)}" aria-label="Delete">${icon('trash', 'h-4 w-4')}</button></div>
                </article>`;
            }).join('')}</div>`
            : P.empty('Abhi koi doctor nahi hai', 'Doctor add karein, ya demo ke liye sample doctors ek click me jod lein.', `<button class="btn btn-primary" id="d-sample">Add 6 sample doctors</button>`)}`;

        $('#d-add').addEventListener('click', () => modals.doctor());
        const sample = $('#d-sample');
        if (sample) sample.addEventListener('click', async () => { sample.disabled = true; try { await S.addSampleDoctors(); toast('Sample doctors add ho gaye'); } catch (e) { toast(e.message, 'err'); sample.disabled = false; } });
        $$('[data-view]').forEach(b => b.addEventListener('click', () => modals.doctorView(S.byId('doctors', b.dataset.view))));
        $$('[data-edit]').forEach(b => b.addEventListener('click', () => modals.doctor(S.byId('doctors', b.dataset.edit))));
        $$('[data-del]').forEach(b => b.addEventListener('click', async () => {
            const d = S.byId('doctors', b.dataset.del);
            if (!(await ui.confirm({ title: 'Are you sure?', text: `<b>${esc(d.name)}</b> ko delete karna chahte hain? Yeh wapas nahi ho sakta.` }))) return;
            try { await S.remove('doctors', d.id); toast('Doctor deleted'); } catch (e) { toast(e.message, 'err'); }
        }));
    };

    /* ====================================================================== */
    /* 5. APPOINTMENTS                                                        */
    /* ====================================================================== */
    modals.appointment = function (pre = {}) {
        if (!pre.id) {
            if (!D().doctors.length) { toast('Pehle koi doctor add karein', 'err'); HMS.go('/doctors'); return; }
            if (!D().patients.length) { toast('Pehle koi patient register karein', 'err'); HMS.go('/register'); return; }
        }
        const editing = pre.id ? S.byId('appointments', pre.id) : null;
        const v = editing || { patientId: pre.patientId || '', doctorId: pre.doctorId || '', date: pre.date || L.today(), time: '', status: 'Pending', reason: '' };
        ui.openModal(`<form id="af" novalidate autocomplete="off">
            ${ui.modalHead(editing ? 'Edit Appointment' : 'Book Appointment', editing ? esc(editing.code) : 'Naya appointment · नई अपॉइंटमेंट')}
            <div class="grid gap-4 p-5 sm:grid-cols-2">
                ${ui.field('Patient', 'मरीज़', 'patientId', P.patientPicker(v.patientId), { req: true, cls: 'sm:col-span-2' })}
                ${ui.field('Reason / Symptoms', 'कारण', 'reason', `<textarea id="f_reason" name="reason" rows="2" maxlength="200" class="inp" placeholder="e.g. Fever, Dant dard">${esc(v.reason || '')}</textarea>`, { hint: P.suggestHtml(), cls: 'sm:col-span-2' })}
                ${ui.field('Doctor', 'डॉक्टर', 'doctorId', ui.select('doctorId', D().doctors.map(d => ({ value: d.id, label: `${d.name} — ${d.speciality} (${money(d.fees)})` })), v.doctorId, 'Select doctor / डॉक्टर चुनें'), { req: true, cls: 'sm:col-span-2' })}
                ${ui.field('Date', 'तारीख', 'date', ui.input('date', v.date, `type="date" ${editing ? '' : `min="${L.today()}"`}`), { req: true })}
                ${ui.field('Status', 'स्थिति', 'status', ui.select('status', L.APPT_STATUS, v.status, 'Select'))}
                ${ui.field('Time Slot', 'समय', 'time', '<div id="slots" class="flex flex-wrap gap-2"></div><input type="hidden" name="time" value="' + esc(v.time) + '">', { req: true, cls: 'sm:col-span-2' })}
            </div>${modalFooter(editing ? 'Save Changes' : 'Book Appointment')}</form>`);
        const form = $('#af');
        P.bindPatientPicker(form);
        P.bindSuggest(form, 'reason', id => { $('[name=doctorId]', form).value = id; drawSlots(); });
        const docSel = $('[name=doctorId]', form), dateInp = $('[name=date]', form), timeInp = $('[name=time]', form), box = $('#slots', form);

        function drawSlots() {
            const doc = S.byId('doctors', docSel.value), date = dateInp.value;
            if (!doc || !L.DATE_RE.test(date)) { box.innerHTML = '<span class="text-sm text-muted">Pehle doctor aur date chuniye.</span>'; timeInp.value = ''; return; }
            if (!doc.days.includes(L.DAYS[L.dow(date)])) { box.innerHTML = `<span class="text-sm text-red-500">${esc(doc.name)} ${L.DAY_NAMES[L.dow(date)]} ko available nahi hain. Available: ${esc(doc.days.join(', '))}</span>`; timeInp.value = ''; return; }
            let free = L.availableSlots(doc, date, D().appointments, editing && editing.id);
            if (editing && editing.doctorId === doc.id && editing.date === date && !free.includes(editing.time)) free = [...free, editing.time].sort();
            if (!free.includes(timeInp.value)) timeInp.value = '';
            if (!free.length) { box.innerHTML = '<span class="text-sm text-red-500">Is din koi slot khali nahi hai. Doosri date chuniye.</span>'; return; }
            box.innerHTML = free.map(t => `<button type="button" data-t="${t}" class="slot ${t === timeInp.value ? 'slot-on' : ''}">${fmtTime(t)}</button>`).join('');
            $$('[data-t]', box).forEach(b => b.addEventListener('click', () => { timeInp.value = b.dataset.t; $$('.slot', box).forEach(x => x.classList.toggle('slot-on', x === b)); $('[data-err=time]', form).textContent = ''; }));
        }
        docSel.addEventListener('change', drawSlots);
        dateInp.addEventListener('change', drawSlots);
        drawSlots();

        form.addEventListener('submit', async e => {
            e.preventDefault();
            const body = ui.readForm(form);
            const { errors } = L.validateAppointment(body);
            if (Object.keys(errors).length) return ui.showErrors(form, errors);
            $('[data-submit]', form).disabled = true;
            try {
                const rec = editing ? await S.update('appointments', editing.id, body) : await S.create('appointments', body);
                ui.closeModal();
                toast(editing ? 'Appointment Updated Successfully' : 'Appointment Booked Successfully');
                if (!editing) ui.showReminder(rec);
            } catch (err) { $('[data-submit]', form).disabled = false; ctrlError(form, err); }
        });
    };

    function apptRowsFiltered() {
        const st = HMS.state.appts, q = st.search.trim().toLowerCase();
        return D().appointments.filter(a => {
            const p = S.byId('patients', a.patientId);
            if (q && !((p && (p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q))) || a.code.toLowerCase().includes(q))) return false;
            if (st.status && a.status !== st.status) return false;
            if (st.doctor && a.doctorId !== st.doctor) return false;
            if (st.date && a.date !== st.date) return false;
            return true;
        }).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    }

    async function deleteAppt(a) {
        if (!(await ui.confirm({ title: 'Are you sure?', text: `Appointment <b>${esc(a.code)}</b> (${fmtDate(a.date)} ${fmtTime(a.time)}) delete ho jayegi.` }))) return;
        try { await S.remove('appointments', a.id); toast('Appointment deleted'); } catch (e) { toast(e.message, 'err'); }
    }

    pages.appointments = function () {
        const st = HMS.state.appts;
        view().innerHTML = `
            ${P.head('Appointments', 'अपॉइंटमेंट', '<span id="a-count">&nbsp;</span>', `
                <div class="inline-flex rounded-xl border border-line bg-panel/70 p-1">
                    <button class="seg ${st.view === 'list' ? 'seg-on' : ''}" data-view="list">List</button>
                    <button class="seg ${st.view === 'calendar' ? 'seg-on' : ''}" data-view="calendar">${icon('calendar', 'h-4 w-4')} Calendar</button></div>
                <button class="btn btn-primary" id="a-add">${icon('plus', 'h-4 w-4')} Book Appointment</button>`)}
            <div id="a-body"></div>`;
        $('#a-add').addEventListener('click', () => modals.appointment({ date: st.selected && st.selected >= L.today() ? st.selected : L.today() }));
        $$('[data-view]').forEach(b => b.addEventListener('click', () => { st.view = b.dataset.view; pages.appointments(); }));
        if (st.view === 'calendar') calendarView(); else listView();
    };

    function listView() {
        const st = HMS.state.appts;
        const body = $('#a-body');
        body.innerHTML = `
            <div class="glass mb-4 grid grid-cols-2 gap-3 rounded-2xl p-4 lg:grid-cols-5">
                <input id="af-search" type="search" class="inp col-span-2" placeholder="Patient naam / ID search" value="${esc(st.search)}">
                <select id="af-status" class="inp" aria-label="Status"><option value="">All Status</option>${L.APPT_STATUS.map(s => `<option ${s === st.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
                <select id="af-doctor" class="inp" aria-label="Doctor"><option value="">All Doctors</option>${D().doctors.map(d => `<option value="${esc(d.id)}" ${d.id === st.doctor ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
                <input id="af-date" type="date" class="inp" value="${esc(st.date)}" aria-label="Date">
            </div><div id="a-list"></div>`;
        const draw = () => {
            const list = apptRowsFiltered();
            $('#a-count').textContent = `${list.length} appointment${list.length === 1 ? '' : 's'}`;
            const out = $('#a-list');
            if (!list.length) { out.innerHTML = P.empty('Koi appointment nahi', 'Naya appointment book karein ya filters badlein.', `<button class="btn btn-primary" id="a-empty-add">Book Appointment</button>`); $('#a-empty-add').addEventListener('click', () => modals.appointment()); return; }
            out.innerHTML = `<div class="glass overflow-hidden rounded-2xl"><div class="overflow-x-auto"><table class="w-full min-w-[820px]">
                <thead class="border-b border-line/70 bg-line/30"><tr><th class="th">ID</th><th class="th">Patient</th><th class="th">Doctor</th><th class="th">Date &amp; Time</th><th class="th">Status</th><th class="th text-right">Actions</th></tr></thead>
                <tbody class="divide-y divide-line/60">${list.map(a => {
                    const p = S.byId('patients', a.patientId), d = S.byId('doctors', a.doctorId);
                    return `<tr class="row-hover"><td class="td font-semibold">${esc(a.code)}</td>
                        <td class="td">${p ? `<a href="#/patients/${esc(p.code)}" class="flex items-center gap-2 hover:text-blue-600">${avatar(p, 'h-8 w-8 text-xs')}<span><b class="block text-sm">${esc(p.name)}</b><span class="text-xs text-muted">${esc(p.code)}</span></span></a>` : '<span class="text-muted">Deleted patient</span>'}</td>
                        <td class="td">${esc(d ? d.name : '—')}<div class="text-xs text-muted">${esc(d ? d.speciality : '')}</div></td>
                        <td class="td">${fmtDate(a.date)}<div class="text-xs text-muted">${fmtTime(a.time)}</div></td>
                        <td class="td"><select class="inp !w-auto !py-1.5 text-xs font-semibold" data-status="${esc(a.id)}" aria-label="Status">${L.APPT_STATUS.map(s => `<option ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
                        <td class="td"><div class="flex justify-end gap-1">
                            <button class="icon-btn" data-rem="${esc(a.id)}" title="WhatsApp reminder" aria-label="Reminder">${icon('chat', 'h-4 w-4')}</button>
                            <button class="icon-btn" data-bill="${esc(a.id)}" title="Create bill" aria-label="Bill">${icon('receipt', 'h-4 w-4')}</button>
                            <button class="icon-btn" data-edit="${esc(a.id)}" title="Edit" aria-label="Edit">${icon('edit', 'h-4 w-4')}</button>
                            <button class="icon-btn text-red-500" data-del="${esc(a.id)}" title="Delete" aria-label="Delete">${icon('trash', 'h-4 w-4')}</button></div></td></tr>`;
                }).join('')}</tbody></table></div></div>`;
            $$('[data-status]', out).forEach(s => s.addEventListener('change', async () => {
                try { await S.update('appointments', s.dataset.status, { status: s.value }); toast('Status updated: ' + s.value); } catch (e) { toast(e.message, 'err'); draw(); }
            }));
            $$('[data-rem]', out).forEach(b => b.addEventListener('click', () => ui.showReminder(S.byId('appointments', b.dataset.rem))));
            $$('[data-bill]', out).forEach(b => b.addEventListener('click', () => { const a = S.byId('appointments', b.dataset.bill); modals.invoice({ patientId: a.patientId, appointmentId: a.id }); }));
            $$('[data-edit]', out).forEach(b => b.addEventListener('click', () => modals.appointment({ id: b.dataset.edit })));
            $$('[data-del]', out).forEach(b => b.addEventListener('click', () => deleteAppt(S.byId('appointments', b.dataset.del))));
        };
        $('#af-search').addEventListener('input', debounce(e => { st.search = e.target.value; draw(); }, 200));
        [['af-status', 'status'], ['af-doctor', 'doctor'], ['af-date', 'date']].forEach(([id, k]) => $('#' + id).addEventListener('change', e => { st[k] = e.target.value; draw(); }));
        draw();
    }

    function calendarView() {
        const st = HMS.state.appts;
        const [Y, M] = st.month.split('-').map(Number);
        const startDow = new Date(Date.UTC(Y, M - 1, 1)).getUTCDay(), days = new Date(Date.UTC(Y, M, 0)).getUTCDate();
        const monthName = new Date(Date.UTC(Y, M - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
        const inMonth = D().appointments.filter(a => a.date.startsWith(st.month) && a.status !== 'Cancelled');
        const today = L.today();
        $('#a-count').textContent = `${inMonth.length} appointment${inMonth.length === 1 ? '' : 's'} is mahine`;
        const body = $('#a-body');

        let cells = '';
        for (let i = 0; i < startDow; i++) cells += '<div></div>';
        for (let d = 1; d <= days; d++) {
            const date = `${st.month}-${String(d).padStart(2, '0')}`;
            const list = inMonth.filter(a => a.date === date);
            const sel = st.selected === date;
            cells += `<button class="cal-cell ${sel ? 'cal-sel' : ''} ${date === today ? 'cal-today' : ''}" data-day="${date}" aria-label="${fmtDate(date)}: ${list.length} appointments">
                <span class="text-sm font-bold">${d}</span>
                ${list.length ? `<span class="mt-auto inline-flex items-center gap-1"><span class="rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 px-2 py-0.5 text-[11px] font-extrabold text-white">${list.length}</span><span class="hidden text-[10px] text-muted sm:inline">appt</span></span>` : ''}</button>`;
        }
        body.innerHTML = `
            <div class="glass rounded-2xl p-4 sm:p-5">
                <div class="mb-4 flex items-center justify-between">
                    <button class="btn btn-ghost !px-3" id="c-prev" aria-label="Previous month">${icon('left', 'h-4 w-4')}</button>
                    <div class="text-center"><h2 class="text-lg font-extrabold">${monthName}</h2><button class="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-300" id="c-today">Aaj par jayein</button></div>
                    <button class="btn btn-ghost !px-3" id="c-next" aria-label="Next month">${icon('right', 'h-4 w-4')}</button>
                </div>
                <div class="grid grid-cols-7 gap-1.5 text-center text-xs font-bold text-muted sm:gap-2">${L.DAYS.map(d => `<div>${d}</div>`).join('')}</div>
                <div class="mt-2 grid grid-cols-7 gap-1.5 sm:gap-2">${cells}</div>
            </div>
            <div id="day-panel" class="mt-4"></div>`;

        const shift = n => { const dt = new Date(Date.UTC(Y, M - 1 + n, 1)); st.month = dt.toISOString().slice(0, 7); st.selected = ''; calendarView(); };
        $('#c-prev').addEventListener('click', () => shift(-1));
        $('#c-next').addEventListener('click', () => shift(1));
        $('#c-today').addEventListener('click', () => { st.month = today.slice(0, 7); st.selected = today; calendarView(); });
        $$('[data-day]', body).forEach(b => b.addEventListener('click', () => { st.selected = b.dataset.day; calendarView(); }));

        if (st.selected && st.selected.startsWith(st.month)) {
            const list = D().appointments.filter(a => a.date === st.selected).sort((a, b) => a.time.localeCompare(b.time));
            $('#day-panel').innerHTML = `<section class="glass rounded-2xl">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-5 py-4"><h3 class="font-bold">${fmtDate(st.selected)} <span class="text-sm font-medium text-muted">· ${list.length} appointment${list.length === 1 ? '' : 's'}</span></h3>
                    ${st.selected >= today ? `<button class="btn btn-primary !py-2" id="day-add">${icon('plus', 'h-4 w-4')} Book on this day</button>` : ''}</div>
                ${list.length ? `<ul class="divide-y divide-line/60">${list.map(a => { const p = S.byId('patients', a.patientId), d = S.byId('doctors', a.doctorId); return `<li class="flex flex-wrap items-center gap-3 px-5 py-3"><span class="w-20 text-sm font-bold text-blue-600 dark:text-blue-300">${fmtTime(a.time)}</span><span class="min-w-0 flex-1"><b class="block truncate text-sm">${esc(p ? p.name : 'Deleted patient')}</b><span class="text-xs text-muted">${esc(d ? d.name : '—')} · ${esc(a.code)}</span></span>${badge(a.status)}<button class="icon-btn" data-edit="${esc(a.id)}" aria-label="Edit">${icon('edit', 'h-4 w-4')}</button><button class="icon-btn text-red-500" data-del="${esc(a.id)}" aria-label="Delete">${icon('trash', 'h-4 w-4')}</button></li>`; }).join('')}</ul>` : '<p class="p-6 text-center text-sm text-muted">Is din koi appointment nahi hai.</p>'}</section>`;
            const add = $('#day-add');
            if (add) add.addEventListener('click', () => modals.appointment({ date: st.selected }));
            $$('#day-panel [data-edit]').forEach(b => b.addEventListener('click', () => modals.appointment({ id: b.dataset.edit })));
            $$('#day-panel [data-del]').forEach(b => b.addEventListener('click', () => deleteAppt(S.byId('appointments', b.dataset.del))));
        } else {
            $('#day-panel').innerHTML = '<p class="text-center text-sm text-muted">Kisi bhi din par click karke uski appointments dekhein.</p>';
        }
    }

    /* ====================================================================== */
    /* 6. BILLING / INVOICE                                                   */
    /* ====================================================================== */
    modals.invoice = function (pre = {}) {
        if (!pre.id && !D().patients.length) { toast('Pehle koi patient register karein', 'err'); HMS.go('/register'); return; }
        const editing = pre.id ? S.byId('invoices', pre.id) : null;
        const v = editing || { patientId: pre.patientId || '', appointmentId: pre.appointmentId || '', items: [], discount: 0, status: 'Unpaid', paymentMode: 'Cash', date: L.today() };
        let items = (v.items || []).map(i => ({ ...i }));
        const fillFromAppt = id => {
            const a = S.byId('appointments', id), d = a && S.byId('doctors', a.doctorId);
            if (d && items.every(i => !i.desc && !i.amount)) items = [{ desc: `Consultation Fee — ${d.name}`, amount: d.fees }];
        };
        if (!editing && v.appointmentId) fillFromAppt(v.appointmentId);
        if (!items.length) items = [{ desc: '', amount: '' }];

        ui.openModal(`<form id="if" novalidate autocomplete="off">
            ${ui.modalHead(editing ? 'Edit Invoice' : 'Create Invoice', editing ? esc(editing.code) : 'Naya bill · नया बिल')}
            <div class="grid gap-4 p-5 sm:grid-cols-2">
                ${ui.field('Patient', 'मरीज़', 'patientId', P.patientPicker(v.patientId), { req: true, cls: 'sm:col-span-2' })}
                ${ui.field('Appointment (optional)', 'अपॉइंटमेंट', 'appointmentId', '<select id="f_appointmentId" name="appointmentId" class="inp"></select>', { cls: 'sm:col-span-2' })}
                <div class="sm:col-span-2"><label class="lbl">Items <small>/ सेवाएँ <span class="text-red-500">*</span></small></label><div id="items" class="space-y-2"></div>
                    <button type="button" class="btn btn-ghost mt-2 !py-1.5 text-xs" id="add-item">${icon('plus', 'h-4 w-4')} Add item</button><p class="err" data-err="items"></p></div>
                ${ui.field('Discount (₹)', 'छूट', 'discount', ui.input('discount', v.discount || 0, 'type="number" min="0" inputmode="decimal"'))}
                ${ui.field('Date', 'तारीख', 'date', ui.input('date', v.date, 'type="date"'))}
                ${ui.field('Payment Status', 'भुगतान स्थिति', 'status', ui.select('status', L.PAY_STATUS, v.status, 'Select'))}
                <div id="mode-wrap">${ui.field('Payment Mode', 'भुगतान का तरीका', 'paymentMode', ui.select('paymentMode', L.PAY_MODES, v.paymentMode || 'Cash', 'Select'))}</div>
                <div class="sm:col-span-2 rounded-2xl bg-gradient-to-r from-blue-600/10 to-cyan-500/10 p-4 text-sm"><div class="flex justify-between"><span>Subtotal</span><b id="t-sub">₹0</b></div><div class="flex justify-between"><span>Discount</span><b id="t-disc">₹0</b></div><div class="mt-1 flex justify-between border-t border-line pt-2 text-lg font-extrabold"><span>Total</span><span id="t-total">₹0</span></div></div>
            </div>${modalFooter(editing ? 'Save Changes' : 'Create Invoice')}</form>`, { wide: true });

        const form = $('#if');
        const apptSel = $('[name=appointmentId]', form), statusSel = $('[name=status]', form);
        const num = x => (/^\d+(\.\d+)?$/.test(String(x)) ? Number(x) : 0);
        const totals = () => {
            const sub = items.reduce((t, i) => t + num(i.amount), 0), disc = num($('[name=discount]', form).value);
            $('#t-sub').textContent = money(sub); $('#t-disc').textContent = '- ' + money(disc); $('#t-total').textContent = money(Math.max(0, sub - disc));
        };
        const drawItems = () => {
            $('#items', form).innerHTML = items.map((it, i) => `<div class="flex gap-2"><input class="inp" data-i="${i}" data-k="desc" placeholder="Service (e.g. Consultation, X-Ray)" maxlength="80" value="${esc(it.desc)}"><input class="inp !w-32" data-i="${i}" data-k="amount" type="number" min="0" inputmode="decimal" placeholder="₹ Amount" value="${esc(it.amount)}"><button type="button" class="icon-btn text-red-500" data-rm="${i}" aria-label="Remove item">${icon('x', 'h-4 w-4')}</button></div>`).join('');
            $$('[data-k]', form).forEach(inp => inp.addEventListener('input', () => { items[+inp.dataset.i][inp.dataset.k] = inp.value; totals(); }));
            $$('[data-rm]', form).forEach(b => b.addEventListener('click', () => { items.splice(+b.dataset.rm, 1); if (!items.length) items = [{ desc: '', amount: '' }]; drawItems(); totals(); }));
            totals();
        };
        const drawAppts = () => {
            const pid = $('[name=patientId]', form).value;
            const used = new Set(D().invoices.filter(i => i.appointmentId && (!editing || i.id !== editing.id)).map(i => i.appointmentId));
            const opts = D().appointments.filter(a => a.patientId === pid && !used.has(a.id) && a.status !== 'Cancelled').sort((a, b) => b.date.localeCompare(a.date));
            const cur = apptSel.value || v.appointmentId;
            apptSel.innerHTML = `<option value="">— Koi nahi —</option>` + opts.map(a => { const d = S.byId('doctors', a.doctorId); return `<option value="${esc(a.id)}" ${a.id === cur ? 'selected' : ''}>${fmtDate(a.date)} ${fmtTime(a.time)} — ${esc(d ? d.name : '')}</option>`; }).join('');
        };
        const modeVis = () => { $('#mode-wrap', form).style.display = statusSel.value === 'Paid' ? '' : 'none'; };

        P.bindPatientPicker(form, () => { apptSel.value = ''; drawAppts(); });
        drawAppts();
        apptSel.addEventListener('change', () => { if (apptSel.value) { fillFromAppt(apptSel.value); drawItems(); } });
        $('#add-item', form).addEventListener('click', () => { items.push({ desc: '', amount: '' }); drawItems(); });
        $('[name=discount]', form).addEventListener('input', totals);
        statusSel.addEventListener('change', modeVis);
        modeVis(); drawItems();

        form.addEventListener('submit', async e => {
            e.preventDefault();
            const body = { ...ui.readForm(form), items };
            const { errors } = L.validateInvoice(body);
            if (Object.keys(errors).length) return ui.showErrors(form, errors);
            $('[data-submit]', form).disabled = true;
            try {
                const rec = editing ? await S.update('invoices', editing.id, body) : await S.create('invoices', body);
                toast(editing ? 'Invoice Updated Successfully' : 'Invoice Created Successfully');
                modals.invoiceView(rec);
            } catch (err) { $('[data-submit]', form).disabled = false; ctrlError(form, err); }
        });
    };

    modals.invoiceView = function (inv) {
        inv = S.byId('invoices', inv.id) || inv;
        ui.openModal(`${ui.modalHead('Invoice ' + esc(inv.code), esc(ui.fmtDate(inv.date)))}
            <div class="p-4 sm:p-5"><div class="overflow-x-auto">${ui.invoiceHtml(inv)}</div></div>
            <div class="flex flex-wrap justify-end gap-2 border-t border-line/70 px-5 py-4">
                ${inv.status === 'Unpaid' ? `<button class="btn btn-wa" id="iv-paid">${icon('check', 'h-4 w-4')} Mark as Paid</button>` : ''}
                <button class="btn btn-ghost" id="iv-edit">${icon('edit', 'h-4 w-4')} Edit</button>
                <button class="btn btn-primary" id="iv-print">${icon('print', 'h-4 w-4')} Print Invoice</button>
            </div>`, { wide: true });
        $('#iv-print').addEventListener('click', () => ui.printInvoice(inv));
        $('#iv-edit').addEventListener('click', () => modals.invoice({ id: inv.id }));
        const pd = $('#iv-paid');
        if (pd) pd.addEventListener('click', () => modals.markPaid(inv));
    };

    modals.markPaid = function (inv) {
        ui.openModal(`<form id="mp" class="p-6">
            <h2 class="text-lg font-extrabold">Mark ${esc(inv.code)} as Paid</h2><p class="mt-1 text-sm text-muted">Amount: <b>${money(inv.total)}</b></p>
            <div class="mt-4 grid grid-cols-3 gap-2">${L.PAY_MODES.map((m, i) => `<label class="cursor-pointer"><input type="radio" name="mode" value="${m}" class="peer sr-only" ${i === 0 ? 'checked' : ''}><span class="block rounded-xl border border-line py-3 text-center text-sm font-bold peer-checked:border-emerald-500 peer-checked:bg-emerald-500/15 peer-checked:text-emerald-600 dark:peer-checked:text-emerald-300">${m}</span></label>`).join('')}</div>
            <div class="mt-6 flex justify-end gap-2"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-wa" type="submit">Confirm Payment</button></div></form>`, { narrow: true });
        $('#mp').addEventListener('submit', async e => {
            e.preventDefault();
            try {
                const rec = await S.update('invoices', inv.id, { status: 'Paid', paymentMode: $('[name=mode]:checked').value, paidDate: L.today() });
                toast('Payment recorded — Paid');
                modals.invoiceView(rec);
            } catch (err) { toast(err.message, 'err'); }
        });
    };

    pages.billing = function () {
        const st = HMS.state.billing;
        const all = D().invoices;
        const paid = all.filter(i => i.status === 'Paid').reduce((t, i) => t + i.total, 0), unpaid = all.filter(i => i.status === 'Unpaid').reduce((t, i) => t + i.total, 0);
        view().innerHTML = `
            ${P.head('Billing / Invoice', 'बिलिंग', `${all.length} invoice${all.length === 1 ? '' : 's'}`, `<button class="btn btn-primary" id="b-add">${icon('plus', 'h-4 w-4')} Create Invoice</button>`)}
            <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
                ${[['Total Billed', 'कुल बिल', paid + unpaid, 'from-blue-600 to-sky-500'], ['Paid', 'प्राप्त', paid, 'from-emerald-600 to-teal-500'], ['Unpaid', 'बाकी', unpaid, 'from-rose-600 to-orange-500'], ['Invoices', 'बिल संख्या', all.length, 'from-indigo-600 to-blue-500']].map(([l, h, n, g], i) => `
                    <div class="stat-card relative overflow-hidden rounded-2xl bg-gradient-to-br ${g} p-4 text-white shadow-lg"><div class="absolute -right-5 -top-5 h-20 w-20 rounded-full bg-white/15"></div><p class="relative text-sm font-bold">${l}</p><p class="relative text-[11px] text-white/75">${h}</p><p class="relative mt-2 text-2xl font-extrabold tabular-nums" data-count="${n}" ${i < 3 ? 'data-money="1"' : ''}>0</p></div>`).join('')}
            </div>
            <div class="glass mt-4 grid grid-cols-2 gap-3 rounded-2xl p-4 sm:grid-cols-3">
                <input id="bf-search" type="search" class="inp col-span-2 sm:col-span-2" placeholder="Invoice ID / patient naam" value="${esc(st.search)}">
                <select id="bf-status" class="inp" aria-label="Payment status"><option value="">All (Paid + Unpaid)</option>${L.PAY_STATUS.map(s => `<option ${s === st.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
            </div>
            <div id="b-list" class="mt-4"></div>`;
        P.countUp(view());
        $('#b-add').addEventListener('click', () => modals.invoice());
        const draw = () => {
            const q = st.search.trim().toLowerCase();
            const list = [...all].filter(i => {
                const p = S.byId('patients', i.patientId);
                return (!q || i.code.toLowerCase().includes(q) || (p && (p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)))) && (!st.status || i.status === st.status);
            }).sort((a, b) => (b.date + b.code).localeCompare(a.date + a.code));
            const out = $('#b-list');
            if (!list.length) { out.innerHTML = P.empty('Koi invoice nahi', all.length ? 'Filters badal kar dekhein.' : 'Pehla bill banane ke liye "Create Invoice" dabayein.'); return; }
            out.innerHTML = `<div class="glass overflow-hidden rounded-2xl"><div class="overflow-x-auto"><table class="w-full min-w-[760px]">
                <thead class="border-b border-line/70 bg-line/30"><tr><th class="th">Invoice</th><th class="th">Patient</th><th class="th">Date</th><th class="th text-right">Total</th><th class="th">Status</th><th class="th text-right">Actions</th></tr></thead>
                <tbody class="divide-y divide-line/60">${list.map(i => { const p = S.byId('patients', i.patientId); return `<tr class="row-hover"><td class="td font-semibold">${esc(i.code)}</td>
                    <td class="td">${p ? `<a href="#/patients/${esc(p.code)}" class="font-semibold hover:text-blue-600">${esc(p.name)}</a><div class="text-xs text-muted">${esc(p.code)}</div>` : '<span class="text-muted">Deleted patient</span>'}</td>
                    <td class="td">${fmtDate(i.date)}</td><td class="td text-right font-bold tabular-nums">${money(i.total)}</td>
                    <td class="td">${badge(i.status)}${i.paymentMode ? `<div class="mt-0.5 text-[11px] text-muted">${esc(i.paymentMode)}</div>` : ''}</td>
                    <td class="td"><div class="flex justify-end gap-1">
                        <button class="icon-btn" data-view="${esc(i.id)}" title="View / Print" aria-label="View">${icon('eye', 'h-4 w-4')}</button>
                        ${i.status === 'Unpaid' ? `<button class="icon-btn text-emerald-500" data-paid="${esc(i.id)}" title="Mark paid" aria-label="Mark paid">${icon('check', 'h-4 w-4')}</button>` : ''}
                        <button class="icon-btn" data-print="${esc(i.id)}" title="Print" aria-label="Print">${icon('print', 'h-4 w-4')}</button>
                        <button class="icon-btn" data-edit="${esc(i.id)}" title="Edit" aria-label="Edit">${icon('edit', 'h-4 w-4')}</button>
                        <button class="icon-btn text-red-500" data-del="${esc(i.id)}" title="Delete" aria-label="Delete">${icon('trash', 'h-4 w-4')}</button></div></td></tr>`; }).join('')}</tbody></table></div></div>`;
            $$('[data-view]', out).forEach(b => b.addEventListener('click', () => modals.invoiceView(S.byId('invoices', b.dataset.view))));
            $$('[data-paid]', out).forEach(b => b.addEventListener('click', () => modals.markPaid(S.byId('invoices', b.dataset.paid))));
            $$('[data-print]', out).forEach(b => b.addEventListener('click', () => ui.printInvoice(S.byId('invoices', b.dataset.print))));
            $$('[data-edit]', out).forEach(b => b.addEventListener('click', () => modals.invoice({ id: b.dataset.edit })));
            $$('[data-del]', out).forEach(b => b.addEventListener('click', async () => {
                const i = S.byId('invoices', b.dataset.del);
                if (!(await ui.confirm({ title: 'Are you sure?', text: `Invoice <b>${esc(i.code)}</b> (${money(i.total)}) delete ho jayega.` }))) return;
                try { await S.remove('invoices', i.id); toast('Invoice deleted'); } catch (e) { toast(e.message, 'err'); }
            }));
        };
        $('#bf-search').addEventListener('input', debounce(e => { st.search = e.target.value; draw(); }, 200));
        $('#bf-status').addEventListener('change', e => { st.status = e.target.value; draw(); });
        draw();
    };

    /* ====================================================================== */
    /* 7. REPORTS                                                             */
    /* ====================================================================== */
    function reportData() {
        const st = HMS.state.reports;
        const from = st.type === 'daily' ? st.date : st.month + '-01', to = st.type === 'daily' ? st.date : st.month + '-31';
        const s = L.rangeSummary(D(), from, to);
        const pName = id => { const p = S.byId('patients', id); return p ? p.name : 'Deleted patient'; };
        const dName = id => { const d = S.byId('doctors', id); return d ? d.name : '—'; };
        return {
            s, from, to,
            title: st.type === 'daily' ? `Daily Report — ${ui.fmtDate(st.date)}` : `Monthly Report — ${new Date(st.month + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}`,
            file: st.type === 'daily' ? `Daily_Report_${st.date}` : `Monthly_Report_${st.month}`,
            patients: { head: ['Patient ID', 'Name', 'Age', 'Gender', 'Mobile', 'Blood', 'Registered', 'Problem'], body: s.patients.map(p => [p.code, p.name, p.age, p.gender, p.mobile, p.bloodGroup, p.regDate, p.problem]) },
            appts: { head: ['ID', 'Patient', 'Doctor', 'Date', 'Time', 'Status', 'Reason'], body: s.appointments.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map(a => [a.code, pName(a.patientId), dName(a.doctorId), a.date, a.time, a.status, a.reason]) },
            invoices: { head: ['Invoice', 'Patient', 'Date', 'Total', 'Status', 'Mode'], body: s.invoices.map(i => [i.code, pName(i.patientId), i.date, i.total, i.status, i.paymentMode]) },
            doctors: { head: ['Doctor', 'Speciality', 'Appointments', 'Done', 'Revenue'], body: s.byDoctor.map(x => [x.doctor.name, x.doctor.speciality, x.appointments, x.done, x.revenue]) },
            summary: [['Period', `${from} to ${to}`], ['New patients', s.patients.length], ['Appointments', s.appointments.length], ['Pending', s.byStatus.Pending], ['Confirmed', s.byStatus.Confirmed], ['Done', s.byStatus.Done], ['Cancelled', s.byStatus.Cancelled], ['Revenue received (Paid)', s.paid], ['Amount pending (Unpaid)', s.unpaid]]
        };
    }

    function tableHtml(t, empty) {
        if (!t.body.length) return `<p class="p-6 text-center text-sm text-muted">${empty}</p>`;
        return `<div class="overflow-x-auto"><table class="w-full min-w-[560px]"><thead class="border-b border-line/70 bg-line/30"><tr>${t.head.map(h => `<th class="th">${esc(h)}</th>`).join('')}</tr></thead><tbody class="divide-y divide-line/60">${t.body.map(r => `<tr class="row-hover">${r.map(c => `<td class="td">${esc(c === '' || c == null ? '—' : c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }

    pages.reports = function () {
        const st = HMS.state.reports;
        const r = reportData();
        const tile = (l, h, n, g, m) => `<div class="stat-card relative overflow-hidden rounded-2xl bg-gradient-to-br ${g} p-4 text-white shadow-lg"><div class="absolute -right-5 -top-5 h-20 w-20 rounded-full bg-white/15"></div><p class="relative text-sm font-bold">${l}</p><p class="relative text-[11px] text-white/75">${h}</p><p class="relative mt-2 text-2xl font-extrabold tabular-nums" data-count="${n}" ${m ? 'data-money="1"' : ''}>0</p></div>`;
        view().innerHTML = `
            ${P.head('Reports', 'रिपोर्ट', esc(r.title), `<button class="btn btn-ghost" id="r-print">${icon('print', 'h-4 w-4')} Print</button><button class="btn btn-ghost" id="r-xls">${icon('download', 'h-4 w-4')} Excel</button><button class="btn btn-primary" id="r-pdf">${icon('download', 'h-4 w-4')} PDF</button>`)}
            <div class="glass mb-4 flex flex-wrap items-center gap-3 rounded-2xl p-4">
                <div class="inline-flex rounded-xl border border-line bg-panel/70 p-1"><button class="seg ${st.type === 'daily' ? 'seg-on' : ''}" data-type="daily">Daily</button><button class="seg ${st.type === 'monthly' ? 'seg-on' : ''}" data-type="monthly">Monthly</button></div>
                ${st.type === 'daily' ? `<input id="r-date" type="date" class="inp !w-auto" value="${esc(st.date)}" aria-label="Report date">` : `<input id="r-month" type="month" class="inp !w-auto" value="${esc(st.month)}" aria-label="Report month">`}
            </div>
            <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
                ${tile('New Patients', 'नए मरीज़', r.s.patients.length, 'from-blue-600 to-sky-500')}${tile('Appointments', 'अपॉइंटमेंट', r.s.appointments.length, 'from-indigo-600 to-blue-500')}
                ${tile('Revenue (Paid)', 'प्राप्त आय', r.s.paid, 'from-emerald-600 to-teal-500', true)}${tile('Unpaid', 'बाकी राशि', r.s.unpaid, 'from-rose-600 to-orange-500', true)}
            </div>
            <div class="mt-4 grid gap-4 lg:grid-cols-3">
                <section class="glass rounded-2xl p-5"><h2 class="mb-3 font-bold">Appointment Status</h2>
                    ${L.APPT_STATUS.map(x => `<div class="flex items-center justify-between border-b border-line/50 py-2 text-sm last:border-0"><span>${badge(x)}</span><b class="tabular-nums">${r.s.byStatus[x]}</b></div>`).join('')}</section>
                <section class="glass rounded-2xl lg:col-span-2"><h2 class="border-b border-line/70 px-5 py-4 font-bold">Doctor-wise <span class="text-xs font-medium text-muted">· Performance</span></h2>${tableHtml(r.doctors, 'Koi doctor nahi hai.')}</section>
            </div>
            <section class="glass mt-4 rounded-2xl"><h2 class="border-b border-line/70 px-5 py-4 font-bold">Patients <span class="text-xs font-medium text-muted">· ${r.patients.body.length}</span></h2>${tableHtml(r.patients, 'Is period me koi naya patient nahi.')}</section>
            <section class="glass mt-4 rounded-2xl"><h2 class="border-b border-line/70 px-5 py-4 font-bold">Appointments <span class="text-xs font-medium text-muted">· ${r.appts.body.length}</span></h2>${tableHtml(r.appts, 'Is period me koi appointment nahi.')}</section>
            <section class="glass mt-4 rounded-2xl"><h2 class="border-b border-line/70 px-5 py-4 font-bold">Invoices <span class="text-xs font-medium text-muted">· ${r.invoices.body.length}</span></h2>${tableHtml(r.invoices, 'Is period me koi invoice nahi.')}</section>`;
        P.countUp(view());

        $$('[data-type]').forEach(b => b.addEventListener('click', () => { st.type = b.dataset.type; pages.reports(); }));
        const d = $('#r-date'), m = $('#r-month');
        if (d) d.addEventListener('change', e => { if (e.target.value) { st.date = e.target.value; pages.reports(); } });
        if (m) m.addEventListener('change', e => { if (e.target.value) { st.month = e.target.value; pages.reports(); } });

        $('#r-xls').addEventListener('click', () => {
            if (!window.XLSX) return toast('Excel library load nahi hui (internet check karein)', 'err');
            const wb = XLSX.utils.book_new();
            const add = (name, rows) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
            add('Summary', [[HMS.config.hospitalName], [r.title], [], ...r.summary]);
            add('Patients', [r.patients.head, ...r.patients.body]);
            add('Appointments', [r.appts.head, ...r.appts.body]);
            add('Invoices', [r.invoices.head, ...r.invoices.body]);
            add('Doctors', [r.doctors.head, ...r.doctors.body]);
            XLSX.writeFile(wb, r.file + '.xlsx');
            toast('Excel report download ho gayi');
        });
        $('#r-pdf').addEventListener('click', () => {
            if (!window.jspdf) return toast('PDF library load nahi hui (internet check karein)', 'err');
            const doc = new window.jspdf.jsPDF();
            doc.setFontSize(16); doc.text(HMS.config.hospitalName, 14, 16);
            doc.setFontSize(11); doc.text(r.title, 14, 23);
            let y = 30;
            doc.autoTable({ startY: y, head: [['Summary', '']], body: r.summary.map(x => [x[0], typeof x[1] === 'number' && /Revenue|pending/.test(x[0]) ? 'Rs. ' + x[1] : String(x[1])]), styles: { fontSize: 9 }, headStyles: { fillColor: [29, 78, 216] } });
            const sec = (title, t, fmt) => {
                if (!t.body.length) return;
                y = doc.lastAutoTable.finalY + 8;
                doc.setFontSize(11); doc.text(title, 14, y);
                doc.autoTable({ startY: y + 3, head: [t.head], body: t.body.map(fmt || (x => x.map(c => (c == null || c === '' ? '-' : String(c))))), styles: { fontSize: 8 }, headStyles: { fillColor: [29, 78, 216] } });
            };
            sec('Doctor-wise', r.doctors, row => row.map((c, i) => (i === 4 ? 'Rs. ' + c : String(c))));
            sec('Patients', r.patients);
            sec('Appointments', r.appts);
            sec('Invoices', r.invoices, row => row.map((c, i) => (i === 3 ? 'Rs. ' + c : c == null || c === '' ? '-' : String(c))));
            doc.save(r.file + '.pdf');
            toast('PDF report download ho gayi');
        });
        $('#r-print').addEventListener('click', () => ui.printHtml(`<div style="font-family:Arial,sans-serif;color:#000;padding:8mm"><h2>${esc(HMS.config.hospitalName)}</h2><h3>${esc(r.title)}</h3>
            <table style="border-collapse:collapse;font-size:10pt;margin-bottom:8px">${r.summary.map(x => `<tr><td style="padding:2px 12px 2px 0"><b>${esc(x[0])}</b></td><td>${esc(x[1])}</td></tr>`).join('')}</table>
            ${[['Doctor-wise', r.doctors], ['Patients', r.patients], ['Appointments', r.appts], ['Invoices', r.invoices]].map(([t, x]) => x.body.length ? `<h4>${t}</h4><table style="border-collapse:collapse;font-size:8.5pt;width:100%"><tr>${x.head.map(h => `<th style="border:1px solid #999;padding:3px;text-align:left;background:#eee">${esc(h)}</th>`).join('')}</tr>${x.body.map(rw => `<tr>${rw.map(c => `<td style="border:1px solid #999;padding:3px">${esc(c == null || c === '' ? '-' : c)}</td>`).join('')}</tr>`).join('')}</table>` : '').join('')}</div>`));
    };
})();
