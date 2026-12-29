(function () {
    'use strict';
    const L = window.HMSLogic;
    const HMS = window.HMS;
    const ui = HMS.ui, S = HMS.store;
    const { $, $$, esc, icon, fmtDate, fmtTime, money, avatar, badge, toast, debounce } = ui;
    const pages = (HMS.pages = HMS.pages || {});
    const D = () => S.data;
    const view = () => $('#view');
    HMS.cleanups = [];
    HMS.go = path => { location.hash = path; };

    HMS.state = {
        patients: { search: '', doctor: '', dept: '', date: '', sort: 'regDate', dir: 'desc', page: 1, size: 10 },
        appts: { view: 'list', search: '', status: '', doctor: '', date: '', month: L.today().slice(0, 7), selected: '' },
        billing: { status: '', search: '' },
        reports: { type: 'daily', date: L.today(), month: L.today().slice(0, 7) }
    };

    /* ---------- shared page helpers ---------- */
    const P = (HMS.p = {});
    P.head = (title, hi, sub, actions = '') => `
        <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div><h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">${title}</h1>
            ${sub ? `<p class="mt-0.5 text-sm text-muted">${sub}</p>` : ''}</div>
            <div class="flex flex-wrap gap-2">${actions}</div>
        </div>`;
    P.empty = (title, text, action = '') => `
        <div class="glass flex flex-col items-center rounded-2xl px-6 py-14 text-center">
            <div class="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-500">${icon('activity', 'h-7 w-7')}</div>
            <p class="font-bold">${title}</p><p class="mt-1 max-w-sm text-sm text-muted">${text}</p>${action ? `<div class="mt-4">${action}</div>` : ''}
        </div>`;
    P.countUp = root => $$('[data-count]', root).forEach(el => {
        const end = +el.dataset.count, money_ = el.dataset.money === '1', t0 = performance.now();
        const fmt = n => (money_ ? '₹' : '') + Math.round(n).toLocaleString('en-IN');
        if (!end || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmt(end); return; }
        const tick = now => {
            const k = Math.min(1, (now - t0) / 700);
            el.textContent = fmt(end * (1 - Math.pow(1 - k, 3)));
            if (k < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    });
    P.chartTheme = () => {
        if (!window.Chart) return false;
        const dark = document.documentElement.classList.contains('dark');
        Chart.defaults.color = dark ? '#94a3b8' : '#64748b';
        Chart.defaults.borderColor = dark ? 'rgba(148,163,184,.15)' : 'rgba(100,116,139,.15)';
        Chart.defaults.font.family = '"Plus Jakarta Sans","Noto Sans Devanagari",sans-serif';
        return true;
    };
    HMS.charts = [];

    // searchable patient picker (datalist) shared by appointment + billing forms
    P.patientPicker = selectedId => {
        const p = selectedId && S.byId('patients', selectedId);
        return `<input id="f_patientQuery" name="patientQuery" class="inp" list="dl_patients" placeholder="PAT-001 / naam / mobile likhein" value="${p ? esc(p.code + ' — ' + p.name) : ''}" autocomplete="off">
            <input type="hidden" name="patientId" value="${esc(selectedId || '')}">
            <datalist id="dl_patients">${D().patients.map(x => `<option value="${esc(x.code + ' — ' + x.name)}"></option>`).join('')}</datalist>
            <div class="mt-1 text-xs font-semibold text-blue-600 dark:text-blue-300" data-chip></div>`;
    };
    P.resolvePatient = q => {
        q = String(q || '').trim();
        if (!q) return null;
        const byCode = S.byCode('patients', q.split(/\s+[—-]\s+/)[0]);
        if (byCode) return byCode;
        const low = q.toLowerCase();
        const exact = D().patients.filter(p => p.name.toLowerCase() === low || p.mobile === q);
        if (exact.length === 1) return exact[0];
        const part = D().patients.filter(p => p.name.toLowerCase().includes(low));
        return part.length === 1 ? part[0] : null;
    };
    P.bindPatientPicker = (root, onChange) => {
        const q = $('[name=patientQuery]', root), h = $('[name=patientId]', root), chip = $('[data-chip]', root);
        const sync = () => {
            const p = P.resolvePatient(q.value);
            h.value = p ? p.id : '';
            chip.textContent = p ? `✓ ${p.name} · ${p.age || '?'} yrs${p.bloodGroup ? ' · ' + p.bloodGroup : ''}` : (q.value.trim() ? 'Patient nahi mila — pehle register karein' : '');
            if (onChange) onChange(p);
        };
        q.addEventListener('input', sync);
        q.addEventListener('change', sync);
        sync();
    };

    // smart suggestion box: symptom text -> speciality -> doctors
    P.suggestHtml = () => '<div data-suggest class="mt-2"></div>';
    P.bindSuggest = (root, textName, onPick) => {
        const input = $(`[name=${textName}]`, root), box = $('[data-suggest]', root);
        const run = () => {
            const s = L.suggestSpeciality(input.value);
            if (!s) { box.innerHTML = ''; return; }
            const docs = D().doctors.filter(d => d.speciality === s.speciality);
            box.innerHTML = `<div class="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3 text-sm">
                <div class="font-semibold">💡 Smart Suggestion: <span class="text-blue-600 dark:text-blue-300">${esc(s.matched)}</span> → <b>${esc(s.speciality)}</b></div>
                <div class="mt-2 flex flex-wrap gap-2">${docs.length ? docs.map(d => `<button type="button" class="btn btn-ghost !py-1.5 text-xs" data-pick="${esc(d.id)}">${esc(d.name)} · ${money(d.fees)}</button>`).join('')
                    : `<span class="text-xs text-muted">Abhi koi ${esc(s.speciality)} doctor add nahi hai.</span>`}</div></div>`;
            $$('[data-pick]', box).forEach(b => b.addEventListener('click', () => onPick(b.dataset.pick)));
        };
        input.addEventListener('input', debounce(run, 200));
        run();
    };

    /* ====================================================================== */
    /* 1. DASHBOARD                                                           */
    /* ====================================================================== */
    pages.dashboard = function () {
        const d = D(), t = L.today(), y = L.today(-1);
        const sT = L.rangeSummary(d, t, t), sY = L.rangeSummary(d, y, y);
        const all = L.rangeSummary(d, '0000-01-01', '9999-12-31');
        const busiest = sT.busiest || all.busiest;
        const revenue = all.paid, unpaid = all.unpaid;

        const card = (label, hi, value, sub, grad, ic, money_) => `
            <div class="stat-card relative overflow-hidden rounded-2xl bg-gradient-to-br ${grad} p-5 text-white shadow-lg">
                <div class="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/15"></div>
                <div class="absolute -bottom-10 -left-6 h-24 w-24 rounded-full bg-white/10"></div>
                <div class="relative flex items-start justify-between">
                    <div><p class="text-sm font-bold">${label}</p><p class="text-[11px] text-white/75">${hi}</p></div>
                    <span class="rounded-xl bg-white/20 p-2">${icon(ic)}</span>
                </div>
                <p class="relative mt-4 text-3xl font-extrabold tabular-nums" data-count="${value}" ${money_ ? 'data-money="1"' : ''}>0</p>
                <p class="relative mt-1 text-xs text-white/85">${sub}</p>
            </div>`;

        const cmp = (label, a, b, isMoney) => {
            const fmt = n => (isMoney ? money(n) : n);
            const diff = a - b;
            const pct = b === 0 ? (a === 0 ? 0 : 100) : Math.round((diff / b) * 100);
            const up = diff >= 0;
            const max = Math.max(a, b, 1);
            return `<div>
                <div class="flex items-center justify-between text-sm"><span class="font-semibold">${label}</span>
                    <span class="badge ${diff === 0 ? 'bg-slate-500/15 text-muted' : up ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-red-500/15 text-red-600 dark:text-red-300'}">${diff === 0 ? '＝ same' : (up ? '▲ ' : '▼ ') + Math.abs(pct) + '%'}</span></div>
                <div class="mt-2 space-y-1.5 text-xs">
                    <div class="flex items-center gap-2"><span class="w-12 text-muted">Aaj</span><div class="h-2 flex-1 overflow-hidden rounded-full bg-line/60"><div class="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400" style="width:${(a / max) * 100}%"></div></div><b class="w-16 text-right tabular-nums">${fmt(a)}</b></div>
                    <div class="flex items-center gap-2"><span class="w-12 text-muted">Kal</span><div class="h-2 flex-1 overflow-hidden rounded-full bg-line/60"><div class="h-full rounded-full bg-slate-400/70" style="width:${(b / max) * 100}%"></div></div><b class="w-16 text-right tabular-nums">${fmt(b)}</b></div>
                </div></div>`;
        };

        const recent = [...d.patients].reverse().slice(0, 5);
        const todayAppts = d.appointments.filter(a => a.date === t && a.status !== 'Cancelled').sort((a, b) => a.time.localeCompare(b.time)).slice(0, 5);

        view().innerHTML = `
            ${P.head('Dashboard', 'डैशबोर्ड', 'Hospital ka live overview', `<a href="#/register" class="btn btn-primary">${icon('userPlus', 'h-4 w-4')} New Patient</a><a href="#/appointments" class="btn btn-ghost">${icon('calendar', 'h-4 w-4')} Book Appointment</a>`)}
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                ${card('Total Patients', 'कुल मरीज़', d.patients.length, `${sT.patients.length} aaj register hue`, 'from-blue-600 to-sky-500', 'users')}
                ${card("Aaj ke Patients", 'आज के मरीज़', sT.patients.length, `Kal: ${sY.patients.length}`, 'from-cyan-500 to-teal-400', 'userPlus')}
                ${card('Total Doctors', 'कुल डॉक्टर', d.doctors.length, `${new Set(d.doctors.map(x => x.speciality)).size} specialities`, 'from-indigo-600 to-blue-500', 'userCheck')}
                ${card('Total Revenue', 'कुल आय', revenue, `${money(unpaid)} abhi baaki (unpaid)`, 'from-emerald-600 to-teal-500', 'rupee', true)}
            </div>

            <div class="mt-4 grid gap-4 lg:grid-cols-3">
                <section class="glass card-hover rounded-2xl p-5">
                    <div class="flex items-center justify-between"><h2 class="font-bold">Live Clock</h2><span class="live-pill"><i></i> LIVE</span></div>
                    <p id="clock-time" class="mt-3 bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-4xl font-extrabold tabular-nums text-transparent sm:text-5xl">--:--:--</p>
                    <p id="clock-date" class="mt-1 text-sm text-muted"></p>
                    <div class="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                        <div class="rounded-xl bg-amber-500/10 p-2"><b class="block text-lg text-amber-600 dark:text-amber-300">${sT.byStatus.Pending}</b>Pending</div>
                        <div class="rounded-xl bg-blue-500/10 p-2"><b class="block text-lg text-blue-600 dark:text-blue-300">${sT.byStatus.Confirmed}</b>Confirmed</div>
                        <div class="rounded-xl bg-emerald-500/10 p-2"><b class="block text-lg text-emerald-600 dark:text-emerald-300">${sT.byStatus.Done}</b>Done</div>
                    </div>
                    <p class="mt-2 text-center text-[11px] text-muted">Aaj ki appointments</p>
                </section>

                <section class="glass card-hover rounded-2xl p-5">
                    <h2 class="mb-4 font-bold">Aaj vs Kal <span class="text-xs font-medium text-muted">· Comparison</span></h2>
                    <div class="space-y-5">
                        ${cmp('Patients', sT.patients.length, sY.patients.length)}
                        ${cmp('Appointments', sT.appointments.filter(a => a.status !== 'Cancelled').length, sY.appointments.filter(a => a.status !== 'Cancelled').length)}
                        ${cmp('Revenue (paid)', sT.paid, sY.paid, true)}
                    </div>
                </section>

                <section class="glass card-hover rounded-2xl p-5">
                    <h2 class="mb-4 font-bold">Sabse Busy Doctor <span class="text-xs font-medium text-muted">· ${sT.busiest ? 'aaj' : 'overall'}</span></h2>
                    ${busiest ? `<div class="flex items-center gap-4">
                            ${avatar(busiest.doctor, 'h-16 w-16 text-xl')}
                            <div><p class="text-lg font-extrabold">${esc(busiest.doctor.name)}</p><p class="text-sm text-muted">${esc(busiest.doctor.speciality)}</p>
                            <p class="mt-1 text-sm"><b class="text-blue-600 dark:text-blue-300">${busiest.appointments}</b> appointments · ${money(busiest.doctor.fees)} fees</p></div>
                        </div>
                        <div class="mt-4 space-y-2">${(sT.busiest ? sT : all).byDoctor.filter(x => x.appointments > 0).sort((a, b) => b.appointments - a.appointments).slice(0, 4).map(x => `
                            <div class="flex items-center gap-2 text-xs"><span class="w-28 truncate">${esc(x.doctor.name)}</span><div class="h-2 flex-1 overflow-hidden rounded-full bg-line/60"><div class="h-full rounded-full bg-gradient-to-r from-indigo-500 to-blue-400" style="width:${(x.appointments / busiest.appointments) * 100}%"></div></div><b>${x.appointments}</b></div>`).join('')}</div>`
                        : '<p class="text-sm text-muted">Abhi koi appointment nahi hai. Appointment book hote hi yahan busy doctor dikhega.</p>'}
                </section>
            </div>

            <div class="mt-4 grid gap-4 lg:grid-cols-3">
                <section class="glass card-hover rounded-2xl p-5 lg:col-span-2">
                    <div class="flex items-center justify-between"><h2 class="font-bold">Last 7 Days <span class="text-xs font-medium text-muted">· Patients &amp; Appointments</span></h2><span class="live-pill"><i></i> LIVE</span></div>
                    <div class="mt-3 h-64"><canvas id="ch-week" role="img" aria-label="Patients and appointments in the last seven days"></canvas></div>
                </section>
                <section class="glass card-hover rounded-2xl p-5">
                    <h2 class="font-bold">Appointment Status</h2>
                    <div class="mt-3 h-64"><canvas id="ch-status" role="img" aria-label="Appointments by status"></canvas></div>
                </section>
            </div>

            <div class="mt-4 grid gap-4 lg:grid-cols-2">
                <section class="glass rounded-2xl">
                    <div class="flex items-center justify-between border-b border-line/70 px-5 py-4"><h2 class="font-bold">Recent Patients <span class="text-xs font-medium text-muted">· हाल के मरीज़</span></h2><a href="#/patients" class="text-sm font-semibold text-blue-600 hover:underline dark:text-blue-300">View all</a></div>
                    ${recent.length ? `<ul class="divide-y divide-line/60">${recent.map(p => `
                        <li><a href="#/patients/${esc(p.code)}" class="row-hover flex items-center gap-3 px-5 py-3">
                            ${avatar(p)}<span class="min-w-0 flex-1"><span class="block truncate text-sm font-semibold">${esc(p.name)} ${p.emergency ? badge('Emergency') : ''}</span>
                            <span class="block truncate text-xs text-muted">${esc(p.code)} · ${esc(p.problem || 'No problem noted')}</span></span>
                            <span class="text-xs text-muted">${fmtDate(p.regDate)}</span></a></li>`).join('')}</ul>`
                        : `<div class="p-8 text-center text-sm text-muted">Koi patient nahi hai. <a class="font-semibold text-blue-600" href="#/register">Pehla patient register karein</a></div>`}
                </section>
                <section class="glass rounded-2xl">
                    <div class="flex items-center justify-between border-b border-line/70 px-5 py-4"><h2 class="font-bold">Aaj ki Appointments <span class="text-xs font-medium text-muted">· Today</span></h2><a href="#/appointments" class="text-sm font-semibold text-blue-600 hover:underline dark:text-blue-300">Open</a></div>
                    ${todayAppts.length ? `<ul class="divide-y divide-line/60">${todayAppts.map(a => {
                        const p = S.byId('patients', a.patientId), doc = S.byId('doctors', a.doctorId);
                        return `<li class="flex items-center gap-3 px-5 py-3"><span class="w-16 text-sm font-bold text-blue-600 dark:text-blue-300">${fmtTime(a.time)}</span>
                            <span class="min-w-0 flex-1"><span class="block truncate text-sm font-semibold">${esc(p ? p.name : 'Deleted patient')}</span><span class="block truncate text-xs text-muted">${esc(doc ? doc.name : '—')}</span></span>${badge(a.status)}</li>`;
                    }).join('')}</ul>` : '<div class="p-8 text-center text-sm text-muted">Aaj koi appointment nahi hai.</div>'}
                </section>
            </div>`;

        P.countUp(view());

        // clock
        const tick = () => {
            const n = new Date();
            const el = $('#clock-time'); if (!el) return;
            el.textContent = n.toLocaleTimeString('en-IN', { hour12: true, timeZone: 'Asia/Kolkata' });
            $('#clock-date').textContent = n.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
        };
        tick();
        const iv = setInterval(tick, 1000);
        HMS.cleanups.push(() => clearInterval(iv));

        // charts
        if (P.chartTheme()) {
            const days = Array.from({ length: 7 }, (_, i) => L.today(i - 6));
            const labels = days.map(x => { const dt = new Date(x + 'T00:00:00Z'); return L.DAYS[dt.getUTCDay()] + ' ' + dt.getUTCDate(); });
            HMS.charts.push(new Chart($('#ch-week'), {
                data: {
                    labels,
                    datasets: [
                        { type: 'bar', label: 'Patients', data: days.map(x => d.patients.filter(p => p.regDate === x).length), backgroundColor: '#3b82f6', borderRadius: 8, maxBarThickness: 30 },
                        { type: 'line', label: 'Appointments', data: days.map(x => d.appointments.filter(a => a.date === x && a.status !== 'Cancelled').length), borderColor: '#14b8a6', backgroundColor: '#14b8a6', tension: 0.35, pointRadius: 4 }
                    ]
                },
                options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } } }
            }));
            const has = d.appointments.length > 0;
            HMS.charts.push(new Chart($('#ch-status'), {
                type: 'doughnut',
                data: {
                    labels: L.APPT_STATUS,
                    datasets: [{ data: has ? L.APPT_STATUS.map(s => d.appointments.filter(a => a.status === s).length) : [1], backgroundColor: has ? ['#f59e0b', '#3b82f6', '#10b981', '#94a3b8'] : ['#cbd5e1'], borderWidth: 0 }]
                },
                options: { maintainAspectRatio: false, cutout: '64%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } }, tooltip: { enabled: has } } }
            }));
        }
    };

    /* ====================================================================== */
    /* 2. PATIENT REGISTRATION (also edit)                                    */
    /* ====================================================================== */
    pages.register = function (code) {
        const editing = code ? S.byCode('patients', decodeURIComponent(code)) : null;
        if (code && !editing) return P.notFound('Patient not found');
        const v = editing || { regDate: L.today() };
        let photo = v.photo || '';

        view().innerHTML = `
            ${P.head(editing ? 'Edit Patient' : 'Patient Registration', editing ? 'विवरण बदलें' : 'मरीज़ पंजीकरण', editing ? `${esc(editing.code)} ka record update karein` : `Next Patient ID: <b class="text-blue-600 dark:text-blue-300">${esc(S.nextPatientCode())}</b> (auto)`)}
            ${v.emergency ? `<div class="mb-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm"><b class="text-red-600 dark:text-red-300">🚨 Emergency registration.</b> Mobile, gender waghera baad me yahan bhar sakte hain.</div>` : ''}
            <form id="reg" novalidate autocomplete="off" class="grid gap-5 lg:grid-cols-3">
                <section class="glass rounded-2xl p-5 text-center lg:col-span-1">
                    <h2 class="mb-4 text-left font-bold">Photo <span class="text-xs font-medium text-muted">· फ़ोटो</span></h2>
                    <div id="photo-prev" class="mx-auto flex h-40 w-40 items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-br from-blue-500/15 to-cyan-400/15 ring-1 ring-line"></div>
                    <input id="photo-file" type="file" accept="image/*" class="hidden">
                    <div class="mt-4 flex justify-center gap-2">
                        <button type="button" class="btn btn-ghost" id="photo-pick">${icon('plus', 'h-4 w-4')} Upload Photo</button>
                        <button type="button" class="btn btn-ghost" id="photo-rm">${icon('trash', 'h-4 w-4')}</button>
                    </div>
                    <p class="err" data-err="photo"></p>
                    <p class="mt-3 text-xs text-muted">JPG / PNG. Photo apne aap chhoti (compress) ho jati hai.</p>
                </section>

                <div class="space-y-5 lg:col-span-2">
                    <section class="glass rounded-2xl p-5">
                        <h2 class="mb-4 font-bold">Personal Details <span class="text-xs font-medium text-muted">· व्यक्तिगत जानकारी</span></h2>
                        <div class="grid gap-4 sm:grid-cols-2">
                            ${ui.field('Patient Name', 'मरीज़ का नाम', 'name', ui.input('name', v.name, 'type="text" maxlength="60" placeholder="Full name" autocomplete="off"'), { req: true, cls: 'sm:col-span-2' })}
                            ${ui.field('Age', 'उम्र', 'age', ui.input('age', v.age, 'type="number" min="0" max="120" inputmode="numeric" placeholder="Years"'), { req: true })}
                            ${ui.field('Gender', 'लिंग', 'gender', ui.select('gender', L.GENDERS, v.gender), { req: true })}
                            ${ui.field('Mobile', 'मोबाइल (10 digit)', 'mobile', ui.input('mobile', v.mobile, 'type="tel" inputmode="numeric" maxlength="10" data-digits placeholder="10 digit mobile"'), { req: true })}
                            ${ui.field('Aadhar', 'आधार (12 digit, optional)', 'aadhar', ui.input('aadhar', v.aadhar, 'type="text" inputmode="numeric" maxlength="12" data-digits placeholder="12 digit Aadhar"'))}
                            ${ui.field('Blood Group', 'ब्लड ग्रुप', 'bloodGroup', ui.select('bloodGroup', L.BLOOD, v.bloodGroup))}
                            ${ui.field('Address', 'पता', 'address', ui.input('address', v.address, 'type="text" maxlength="200" placeholder="House no., area, city"'))}
                        </div>
                    </section>
                    <section class="glass rounded-2xl p-5">
                        <h2 class="mb-4 font-bold">Emergency Contact <span class="text-xs font-medium text-muted">· आपातकालीन संपर्क</span></h2>
                        <div class="grid gap-4 sm:grid-cols-2">
                            ${ui.field('Contact Name', 'नाम', 'emergencyName', ui.input('emergencyName', v.emergencyName, 'type="text" maxlength="60" placeholder="Family member / friend"'))}
                            ${ui.field('Contact Number', 'नंबर', 'emergencyPhone', ui.input('emergencyPhone', v.emergencyPhone, 'type="tel" inputmode="numeric" maxlength="10" data-digits placeholder="10 digit number"'))}
                        </div>
                    </section>
                    <section class="glass rounded-2xl p-5">
                        <h2 class="mb-4 font-bold">Medical <span class="text-xs font-medium text-muted">· चिकित्सा</span></h2>
                        <div class="grid gap-4">
                            ${ui.field('Problem / Symptoms', 'समस्या', 'problem', `<textarea id="f_problem" name="problem" rows="2" maxlength="200" class="inp" placeholder="e.g. Fever, Dant dard, Chest pain">${esc(v.problem || '')}</textarea>`, { hint: P.suggestHtml() })}
                            ${ui.field('Doctor', 'डॉक्टर', 'doctorId', ui.select('doctorId', D().doctors.map(d => ({ value: d.id, label: `${d.name} — ${d.speciality} (${money(d.fees)})` })), v.doctorId, D().doctors.length ? 'Select doctor / डॉक्टर चुनें' : 'Pehle Doctors page par doctor add karein'))}
                        </div>
                    </section>
                    <div class="flex flex-wrap justify-end gap-2">
                        <a href="${editing ? '#/patients/' + esc(editing.code) : '#/patients'}" class="btn btn-ghost">Cancel</a>
                        <button type="submit" class="btn btn-primary" id="reg-submit">${editing ? 'Save Changes / सेव करें' : 'Register Patient / रजिस्टर करें'}</button>
                    </div>
                </div>
            </form>`;

        const form = $('#reg');
        ui.digitsOnly(form);
        const drawPhoto = () => {
            $('#photo-prev').innerHTML = photo ? `<img src="${esc(photo)}" alt="Patient photo" class="h-full w-full object-cover">` : `<span class="text-muted">${icon('user', 'h-14 w-14')}</span>`;
        };
        drawPhoto();
        $('#photo-pick').addEventListener('click', () => $('#photo-file').click());
        $('#photo-rm').addEventListener('click', () => { photo = ''; $('#photo-file').value = ''; drawPhoto(); });
        $('#photo-file').addEventListener('change', async e => {
            const f = e.target.files[0];
            if (!f) return;
            try { photo = await ui.resizePhoto(f); drawPhoto(); $('[data-err=photo]', form).textContent = ''; }
            catch (err) { $('[data-err=photo]', form).textContent = err.message; }
        });
        P.bindSuggest(form, 'problem', id => { $('[name=doctorId]', form).value = id; toast('Doctor selected', 'info'); });

        form.addEventListener('submit', async e => {
            e.preventDefault();
            const body = { ...ui.readForm(form), photo };
            if (editing) body.emergency = !!(editing.emergency && !(body.mobile && body.gender));
            const { errors } = L.validatePatient(body, { emergency: !!(editing && editing.emergency) });
            if (Object.keys(errors).length) { ui.showErrors(form, errors); toast('Please fix the errors in the form', 'err'); return; }
            const btn = $('#reg-submit');
            btn.disabled = true;
            try {
                const rec = editing ? await S.update('patients', editing.id, body) : await S.create('patients', body);
                toast(editing ? 'Patient Updated Successfully' : 'Patient Added Successfully');
                HMS.go('/patients/' + rec.code);
            } catch (err) {
                btn.disabled = false;
                if (err.errors) ui.showErrors(form, err.errors);
                toast(err.message, 'err');
            }
        });
    };

    P.notFound = (msg = 'Page not found') => {
        view().innerHTML = `<div class="glass mx-auto mt-10 max-w-md rounded-3xl p-8 text-center"><div class="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">${icon('alert', 'h-7 w-7')}</div><h1 class="text-lg font-extrabold">${esc(msg)}</h1><p class="mt-1 text-sm text-muted">Yeh record maujood nahi hai (shayad delete ho chuka hai).</p><a href="#/dashboard" class="btn btn-primary mt-5">Dashboard</a></div>`;
    };

    /* ====================================================================== */
    /* 3. PATIENT LIST / OPD                                                  */
    /* ====================================================================== */
    pages.patients = function () {
        const st = HMS.state.patients;
        view().innerHTML = `
            ${P.head('Patient List', 'मरीज़ सूची / OPD', '<span id="p-count">&nbsp;</span>', `<a href="#/register" class="btn btn-primary">${icon('userPlus', 'h-4 w-4')} New Patient</a>`)}
            <div class="glass mb-4 rounded-2xl p-4">
                <div class="relative"><span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">${icon('search', 'h-4 w-4')}</span>
                    <input id="pf-search" type="search" class="inp pl-9" placeholder="Name / Patient ID / Mobile se search karein" value="${esc(st.search)}" autocomplete="off"></div>
                <div class="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-5">
                    <select id="pf-doctor" class="inp" aria-label="Doctor"><option value="">All Doctors</option>${D().doctors.map(d => `<option value="${esc(d.id)}" ${d.id === st.doctor ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
                    <select id="pf-dept" class="inp" aria-label="Department"><option value="">All Departments</option>${L.SPECIALITIES.map(s => `<option ${s === st.dept ? 'selected' : ''}>${s}</option>`).join('')}</select>
                    <input id="pf-date" type="date" class="inp" aria-label="Registered on" value="${esc(st.date)}">
                    <select id="pf-size" class="inp" aria-label="Rows per page">${[10, 25, 50].map(n => `<option value="${n}" ${n === st.size ? 'selected' : ''}>${n} per page</option>`).join('')}</select>
                    <button class="btn btn-ghost" id="pf-clear">Clear filters</button>
                </div>
            </div>
            <div id="plist"></div>`;

        const sortVal = (p, k) => k === 'code' ? L.seqOf(p.code) : k === 'name' ? p.name.toLowerCase() : k === 'age' ? Number(p.age) || 0 : p.regDate || '';
        function filtered() {
            const q = st.search.trim().toLowerCase();
            const list = D().patients.filter(p => {
                if (q && !(p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || (p.mobile || '').includes(q) || (p.aadhar || '').includes(q))) return false;
                const doc = (st.doctor || st.dept) ? ui.patientDoctor(p) : null;
                if (st.doctor && (!doc || doc.id !== st.doctor)) return false;
                if (st.dept && (!doc || doc.speciality !== st.dept)) return false;
                if (st.date && p.regDate !== st.date) return false;
                return true;
            });
            const dir = st.dir === 'asc' ? 1 : -1;
            return list.sort((a, b) => {
                const x = sortVal(a, st.sort), y = sortVal(b, st.sort);
                return (x < y ? -1 : x > y ? 1 : 0) * dir || (L.seqOf(b.code) - L.seqOf(a.code));
            });
        }
        function draw() {
            const list = filtered();
            const pages_ = Math.max(1, Math.ceil(list.length / st.size));
            st.page = Math.min(Math.max(1, st.page), pages_);
            const slice = list.slice((st.page - 1) * st.size, st.page * st.size);
            $('#p-count').textContent = `${list.length} patient${list.length === 1 ? '' : 's'} found`;
            const out = $('#plist');
            if (!list.length) { out.innerHTML = P.empty('No patients found', D().patients.length ? 'Try changing the search or filters.' : 'No patients registered yet.', `<a href="#/register" class="btn btn-primary">Register Patient</a>`); return; }
            const th = (k, label, cls = '') => `<th class="th ${cls}"><button data-sort="${k}" class="inline-flex items-center gap-1 font-bold hover:text-blue-600">${label}${st.sort === k ? icon(st.dir === 'asc' ? 'up' : 'down', 'h-3.5 w-3.5') : ''}</button></th>`;
            const nums = [];
            for (let i = Math.max(1, st.page - 2); i <= Math.min(pages_, st.page + 2); i++) nums.push(i);
            out.innerHTML = `
                <div class="glass overflow-hidden rounded-2xl"><div class="overflow-x-auto"><table class="w-full min-w-[720px]">
                    <thead class="border-b border-line/70 bg-line/30"><tr>${th('name', 'Patient · मरीज़')}${th('age', 'Age/Gender')}<th class="th">Mobile</th><th class="th">Doctor</th><th class="th">Department</th>${th('regDate', 'Registered')}<th class="th text-right">Actions</th></tr></thead>
                    <tbody class="divide-y divide-line/60">${slice.map(p => {
                        const doc = ui.patientDoctor(p);
                        return `<tr class="row-hover cursor-pointer" data-open="${esc(p.code)}">
                            <td class="td"><div class="flex items-center gap-3">${avatar(p)}<div class="min-w-0"><div class="truncate font-semibold">${esc(p.name)} ${p.emergency ? badge('Emergency') : ''}</div><div class="text-xs text-muted">${esc(p.code)}</div></div></div></td>
                            <td class="td">${esc(p.age)}${p.gender ? ' · ' + esc(p.gender) : ''}</td>
                            <td class="td">${esc(p.mobile || '—')}</td>
                            <td class="td">${esc(doc ? doc.name : p.legacyDoctor || '—')}</td>
                            <td class="td">${esc(doc ? doc.speciality : p.legacyDepartment || '—')}</td>
                            <td class="td">${fmtDate(p.regDate)}</td>
                            <td class="td"><div class="flex justify-end gap-1">
                                <a href="#/patients/${esc(p.code)}" class="icon-btn" title="View" aria-label="View">${icon('eye', 'h-4 w-4')}</a>
                                <a href="#/register/${esc(p.code)}" class="icon-btn" title="Edit" aria-label="Edit">${icon('edit', 'h-4 w-4')}</a>
                                <button class="icon-btn text-red-500" data-del="${esc(p.id)}" title="Delete" aria-label="Delete">${icon('trash', 'h-4 w-4')}</button></div></td></tr>`;
                    }).join('')}</tbody></table></div></div>
                <div class="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
                    <span>Showing ${(st.page - 1) * st.size + 1}–${(st.page - 1) * st.size + slice.length} of ${list.length}</span>
                    <div class="flex items-center gap-1">
                        <button class="btn btn-ghost !px-3" data-pg="${st.page - 1}" ${st.page <= 1 ? 'disabled' : ''} aria-label="Previous">${icon('left', 'h-4 w-4')}</button>
                        ${nums.map(n => `<button class="btn ${n === st.page ? 'btn-primary' : 'btn-ghost'} !px-3.5" data-pg="${n}">${n}</button>`).join('')}
                        <button class="btn btn-ghost !px-3" data-pg="${st.page + 1}" ${st.page >= pages_ ? 'disabled' : ''} aria-label="Next">${icon('right', 'h-4 w-4')}</button>
                    </div></div>`;
            $$('[data-sort]', out).forEach(b => b.addEventListener('click', () => { const k = b.dataset.sort; if (st.sort === k) st.dir = st.dir === 'asc' ? 'desc' : 'asc'; else { st.sort = k; st.dir = k === 'regDate' ? 'desc' : 'asc'; } draw(); }));
            $$('[data-pg]', out).forEach(b => b.addEventListener('click', () => { st.page = +b.dataset.pg; draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
            $$('[data-open]', out).forEach(r => r.addEventListener('click', e => { if (!e.target.closest('a,button')) HMS.go('/patients/' + r.dataset.open); }));
            $$('[data-del]', out).forEach(b => b.addEventListener('click', () => P.deletePatient(S.byId('patients', b.dataset.del))));
        }
        $('#pf-search').addEventListener('input', debounce(e => { st.search = e.target.value; st.page = 1; draw(); }, 200));
        [['pf-doctor', 'doctor'], ['pf-dept', 'dept'], ['pf-date', 'date']].forEach(([id, k]) => $('#' + id).addEventListener('change', e => { st[k] = e.target.value; st.page = 1; draw(); }));
        $('#pf-size').addEventListener('change', e => { st.size = +e.target.value; st.page = 1; draw(); });
        $('#pf-clear').addEventListener('click', () => { Object.assign(st, { search: '', doctor: '', dept: '', date: '', page: 1 }); pages.patients(); });
        draw();
    };

    P.deletePatient = async function (p, goList) {
        if (!p) return;
        const appts = D().appointments.filter(a => a.patientId === p.id).length, invs = D().invoices.filter(a => a.patientId === p.id).length;
        const ok = await ui.confirm({
            title: 'Are you sure?',
            text: `<b>${esc(p.name)}</b> (${esc(p.code)}) ka record hamesha ke liye delete ho jayega${appts || invs ? `, saath me ${appts} appointment aur ${invs} bill bhi` : ''}. Yeh wapas nahi ho sakta.`
        });
        if (!ok) return;
        try {
            await S.remove('patients', p.id);
            toast('Patient deleted');
            if (goList) HMS.go('/patients');
        } catch (e) { toast(e.message, 'err'); }
    };

    /* ====================================================================== */
    /* Patient profile + history timeline                                     */
    /* ====================================================================== */
    pages.profile = function (code) {
        const p = S.byCode('patients', decodeURIComponent(code));
        if (!p) return P.notFound('Patient not found');
        const appts = D().appointments.filter(a => a.patientId === p.id);
        const invs = D().invoices.filter(i => i.patientId === p.id);
        const doc = ui.patientDoctor(p);

        const ev = [{ key: (p.regDate || '0000-00-00') + 'T00:00', kind: 'reg', date: p.regDate, title: 'Hospital me register hue', body: p.problem || '', ic: 'userPlus', color: 'bg-blue-500' }];
        appts.forEach(a => {
            const d = S.byId('doctors', a.doctorId);
            ev.push({ key: `${a.date}T${a.time}`, kind: 'appt', date: a.date, time: a.time, title: `Appointment — ${d ? d.name : 'Doctor'}${d ? ' (' + d.speciality + ')' : ''}`, body: a.reason || '', status: a.status, ic: 'calendar', color: a.status === 'Done' ? 'bg-emerald-500' : a.status === 'Cancelled' ? 'bg-slate-400' : 'bg-cyan-500' });
        });
        invs.forEach(i => ev.push({ key: `${i.date}T23:59`, kind: 'inv', date: i.date, title: `Bill ${i.code} — ${money(i.total)}`, body: i.items.map(x => x.desc).join(', '), status: i.status, ic: 'receipt', color: i.status === 'Paid' ? 'bg-emerald-500' : 'bg-red-500' }));
        (p.legacyVisits || []).forEach(v => ev.push({ key: (v.date || '').slice(0, 10) + 'T12:00', kind: 'old', date: (v.date || '').slice(0, 10), title: `Pichli visit${v.doctor ? ' — ' + v.doctor : ''}`, body: [v.department, v.diagnosis].filter(Boolean).join(' · '), status: v.status, ic: 'clock', color: 'bg-indigo-400' }));
        ev.sort((a, b) => b.key.localeCompare(a.key));

        const billed = invs.reduce((t, i) => t + i.total, 0), due = invs.filter(i => i.status === 'Unpaid').reduce((t, i) => t + i.total, 0);
        const info = (k, val) => `<div><dt class="text-xs text-muted">${k}</dt><dd class="mt-0.5 break-words text-sm font-semibold">${val ? esc(val) : '<span class="font-normal text-muted">—</span>'}</dd></div>`;

        view().innerHTML = `
            <a href="#/patients" class="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:underline dark:text-blue-300">${icon('left', 'h-4 w-4')} Patient List</a>
            ${p.emergency ? `<div class="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm"><span><b class="text-red-600 dark:text-red-300">🚨 Emergency case.</b> Poori details (mobile, gender) baad me bhar dein.</span><a href="#/register/${esc(p.code)}" class="btn btn-danger !py-1.5 text-xs">Complete details</a></div>` : ''}
            <section class="glass rounded-2xl p-5">
                <div class="flex flex-wrap items-start justify-between gap-4">
                    <div class="flex items-center gap-4">${avatar(p, 'h-20 w-20 text-2xl')}
                        <div><h1 class="text-2xl font-extrabold">${esc(p.name)}</h1>
                        <p class="text-sm text-muted">${esc(p.code)} · ${esc(p.age)} yrs${p.gender ? ' · ' + esc(p.gender) : ''}${p.bloodGroup ? ' · 🩸 ' + esc(p.bloodGroup) : ''}</p>
                        <p class="mt-1 text-sm">${doc ? `Doctor: <b>${esc(doc.name)}</b> (${esc(doc.speciality)})` : esc(p.legacyDoctor ? 'Doctor: ' + p.legacyDoctor : 'No doctor assigned')}</p></div></div>
                    <div class="flex flex-wrap gap-2">
                        <button class="btn btn-primary" id="pr-appt">${icon('calendar', 'h-4 w-4')} Book Appointment</button>
                        <button class="btn btn-ghost" id="pr-bill">${icon('receipt', 'h-4 w-4')} New Bill</button>
                        <button class="btn btn-ghost" id="pr-id">${icon('print', 'h-4 w-4')} Print ID Card</button>
                        <a class="btn btn-ghost" href="#/register/${esc(p.code)}">${icon('edit', 'h-4 w-4')} Edit</a>
                        <button class="btn btn-danger" id="pr-del">${icon('trash', 'h-4 w-4')} Delete</button>
                    </div>
                </div>
            </section>
            <div class="mt-4 grid gap-4 lg:grid-cols-3">
                <div class="space-y-4 lg:col-span-1">
                    <section class="glass rounded-2xl p-5 text-center">
                        <h2 class="mb-3 text-left font-bold">QR Code <span class="text-xs font-medium text-muted">· scan karein</span></h2>
                        <div id="qr" class="mx-auto flex h-[150px] w-[150px] items-center justify-center rounded-2xl bg-white p-2"></div>
                        <p class="mt-2 text-xs text-muted">Scan karne par patient ki details dikhengi.</p>
                    </section>
                    <section class="glass rounded-2xl p-5">
                        <h2 class="mb-3 font-bold">Summary</h2>
                        <div class="grid grid-cols-3 gap-2 text-center text-xs">
                            <div class="rounded-xl bg-blue-500/10 p-2"><b class="block text-lg text-blue-600 dark:text-blue-300">${appts.filter(a => a.status !== 'Cancelled').length}</b>Visits</div>
                            <div class="rounded-xl bg-emerald-500/10 p-2"><b class="block text-lg text-emerald-600 dark:text-emerald-300">${money(billed)}</b>Billed</div>
                            <div class="rounded-xl ${due ? 'bg-red-500/10' : 'bg-line/40'} p-2"><b class="block text-lg ${due ? 'text-red-600 dark:text-red-300' : ''}">${money(due)}</b>Due</div>
                        </div>
                    </section>
                </div>
                <div class="space-y-4 lg:col-span-2">
                    <section class="glass rounded-2xl p-5">
                        <h2 class="mb-4 font-bold">Details <span class="text-xs font-medium text-muted">· विवरण</span></h2>
                        <dl class="grid gap-4 sm:grid-cols-2">
                            ${info('Mobile · मोबाइल', p.mobile)}${info('Aadhar · आधार', p.aadhar ? 'XXXX XXXX ' + p.aadhar.slice(-4) : '')}
                            ${info('Emergency Contact', [p.emergencyName, p.emergencyPhone].filter(Boolean).join(' · '))}${info('Registered on', fmtDate(p.regDate))}
                            <div class="sm:col-span-2">${info('Address · पता', p.address)}</div>
                            <div class="sm:col-span-2">${info('Problem / Symptoms · समस्या', p.problem)}</div>
                        </dl>
                    </section>
                    <section class="glass rounded-2xl p-5">
                        <h2 class="mb-4 font-bold">Patient History Timeline <span class="text-xs font-medium text-muted">· पुरानी विज़िट</span></h2>
                        <ol class="relative ml-3 space-y-5 border-l-2 border-line pl-6">
                            ${ev.map(e => `<li class="relative">
                                <span class="absolute -left-[37px] flex h-7 w-7 items-center justify-center rounded-full ${e.color} text-white ring-4 ring-panel">${icon(e.ic, 'h-3.5 w-3.5')}</span>
                                <p class="text-xs text-muted">${fmtDate(e.date)}${e.time ? ' · ' + fmtTime(e.time) : ''}</p>
                                <p class="text-sm font-bold">${esc(e.title)} ${e.status ? badge(e.status) : ''}</p>
                                ${e.body ? `<p class="text-sm text-muted">${esc(e.body)}</p>` : ''}</li>`).join('')}
                        </ol>
                    </section>
                </div>
            </div>`;

        ui.qrInto($('#qr'), p, 134);
        $('#pr-appt').addEventListener('click', () => HMS.modals.appointment({ patientId: p.id, doctorId: doc ? doc.id : '' }));
        $('#pr-bill').addEventListener('click', () => HMS.modals.invoice({ patientId: p.id }));
        $('#pr-id').addEventListener('click', () => ui.printIdCard(p));
        $('#pr-del').addEventListener('click', () => P.deletePatient(p, true));
    };
})();
