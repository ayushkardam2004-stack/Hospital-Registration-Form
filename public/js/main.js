(function () {
    'use strict';
    const L = window.HMSLogic;
    const HMS = window.HMS;
    const ui = HMS.ui, S = HMS.store;
    const { $, $$, esc, icon, toast, debounce } = ui;

    /* ---------------- navigation ---------------- */
    const NAV = [
        { path: '/dashboard', key: 'dashboard', label: 'Dashboard', en: 'Dashboard', icon: 'grid' },
        { path: '/register', key: 'register', label: 'Patient Registration', en: 'Patient Registration', icon: 'userPlus' },
        { path: '/patients', key: 'patients', label: 'Patient List / OPD', en: 'Patient List / OPD', icon: 'users' },
        { path: '/doctors', key: 'doctors', label: 'Doctors', en: 'Doctors', icon: 'userCheck' },
        { path: '/appointments', key: 'appointments', label: 'Appointments', en: 'Appointments', icon: 'calendar' },
        { path: '/billing', key: 'billing', label: 'Billing / Invoice', en: 'Billing / Invoice', icon: 'receipt' },
        { path: '/reports', key: 'reports', label: 'Reports', en: 'Reports', icon: 'chart' }
    ];
    const ROUTES = [
        [/^\/dashboard$/, 'dashboard', 'dashboard'],
        [/^\/register(?:\/([^/]+))?$/, 'register', 'register'],
        [/^\/patients$/, 'patients', 'patients'],
        [/^\/patients\/([^/]+)$/, 'profile', 'patients'],
        [/^\/doctors$/, 'doctors', 'doctors'],
        [/^\/appointments$/, 'appointments', 'appointments'],
        [/^\/billing$/, 'billing', 'billing'],
        [/^\/reports$/, 'reports', 'reports']
    ];

    function renderNav(active) {
        $('#side-nav').innerHTML = NAV.map(n => `
            <a href="#${n.path}" class="nav-item ${n.key === active ? 'nav-on' : ''}" ${n.key === active ? 'aria-current="page"' : ''}>
                <span class="nav-ic">${icon(n.icon, 'h-5 w-5')}</span>
                <span class="leading-tight"><span class="block text-sm font-bold">${n.label}</span><span class="block text-[11px] opacity-70">${n.en || n.label}</span></span>
            </a>`).join('');
    }

    function currentPath() {
        const h = location.hash.replace(/^#/, '');
        return (h.split('?')[0] || '/dashboard').replace(/\/+$/, '') || '/dashboard';
    }

    let lastKey = '';
    function render(isRefresh) {
        const path = currentPath();
        let hit = null;
        for (const [re, page, nav] of ROUTES) { const m = path.match(re); if (m) { hit = { page, nav, arg: m[1] }; break; } }
        const view = $('#view');
        if (!isRefresh) {
            HMS.cleanups.splice(0).forEach(f => { try { f(); } catch (_) { /* ignore */ } });
            ui.closeModal();
            closeSidebar();
            closeMenus();
        }
        HMS.charts.splice(0).forEach(c => { try { c.destroy(); } catch (_) { /* ignore */ } });
        if (isRefresh) HMS.cleanups.splice(0).forEach(f => { try { f(); } catch (_) { /* ignore */ } });
        if (!hit) { renderNav(''); HMS.p.notFound('Page nahi mila'); return; }
        renderNav(hit.nav);
        try { HMS.pages[hit.page](hit.arg); }
        catch (e) { console.error(e); view.innerHTML = `<div class="glass mx-auto mt-10 max-w-md rounded-3xl p-8 text-center"><h1 class="text-lg font-extrabold">Page load nahi ho saka</h1><p class="mt-1 text-sm text-muted">${esc(e.message)}</p></div>`; }
        if (!isRefresh) {
            view.classList.remove('page-in'); void view.offsetWidth; view.classList.add('page-in');
            window.scrollTo(0, 0);
        }
        lastKey = hit.page;
    }

    // live refresh: whenever data changes, redraw current page (not the registration form: it would wipe typed input)
    const refresh = debounce(() => { if (lastKey !== 'register') render(true); updateBadge(); }, 60);

    /* ---------------- sidebar (mobile drawer) ---------------- */
    function closeSidebar() { $('#sidebar').classList.add('-translate-x-full'); $('#side-back').classList.add('hidden'); }
    function openSidebar() { $('#sidebar').classList.remove('-translate-x-full'); $('#side-back').classList.remove('hidden'); }

    /* ---------------- theme ---------------- */
    function applyTheme(t) {
        document.documentElement.classList.toggle('dark', t === 'dark');
        try { localStorage.setItem('hms_theme', t); } catch (_) { /* ignore */ }
        $('#theme-btn').innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
        $('#theme-btn').setAttribute('aria-label', t === 'dark' ? 'Light mode' : 'Dark mode');
    }
    const toggleTheme = () => { applyTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark'); if (lastKey === 'dashboard') render(true); };

    /* ---------------- dropdown menus ---------------- */
    function closeMenus() { ['bell-menu', 'prof-menu', 'search-menu'].forEach(id => { const el = $('#' + id); if (el) el.classList.add('hidden'); }); }
    document.addEventListener('click', e => {
        if (!e.target.closest('[data-menu]') && !e.target.closest('#search-wrap')) closeMenus();
    });

    /* ---------------- notifications ---------------- */
    const KIND = { patient: ['userPlus', 'bg-blue-500'], emergency: ['alert', 'bg-red-500'], appointment: ['calendar', 'bg-cyan-500'], billing: ['receipt', 'bg-emerald-500'] };
    function updateBadge() {
        const n = HMS.notifs.unread(), b = $('#bell-badge');
        b.textContent = n > 9 ? '9+' : n; b.classList.toggle('hidden', !n);
    }
    function drawBell() {
        const list = HMS.notifs.list();
        $('#bell-list').innerHTML = list.length ? list.slice(0, 15).map(n => {
            const [ic, col] = KIND[n.kind] || ['bell', 'bg-slate-500'];
            return `<li class="flex gap-3 px-4 py-3 ${n.read ? '' : 'bg-blue-500/10'}"><span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${col} text-white">${icon(ic, 'h-4 w-4')}</span>
                <span class="min-w-0"><b class="block text-sm">${esc(n.title)}</b><span class="block text-xs text-muted">${esc(n.text)}</span><span class="text-[11px] text-muted">${ui.fmtDateTime(n.ts)}</span></span></li>`;
        }).join('') : '<li class="p-8 text-center text-sm text-muted">Abhi koi notification nahi hai.</li>';
    }
    HMS.notifs.onChange = () => { updateBadge(); drawBell(); const b = $('#bell-btn'); b.classList.remove('bell-ring'); void b.offsetWidth; b.classList.add('bell-ring'); };

    /* ---------------- global search + voice ---------------- */
    function searchResults(q) {
        q = q.trim().toLowerCase();
        if (!q) return { patients: [], doctors: [] };
        const patients = S.data.patients.filter(p => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || (p.mobile || '').includes(q)).slice(0, 5);
        const doctors = S.data.doctors.filter(d => d.name.toLowerCase().includes(q) || d.speciality.toLowerCase().includes(q)).slice(0, 3);
        return { patients, doctors };
    }
    function drawSearch() {
        const q = $('#g-search').value, menu = $('#search-menu');
        if (!q.trim()) { menu.classList.add('hidden'); return; }
        const r = searchResults(q);
        menu.innerHTML = (r.patients.length || r.doctors.length)
            ? `${r.patients.map(p => `<a href="#/patients/${esc(p.code)}" class="row-hover flex items-center gap-3 px-4 py-2.5">${ui.avatar(p, 'h-8 w-8 text-xs')}<span class="min-w-0"><b class="block truncate text-sm">${esc(p.name)}</b><span class="text-xs text-muted">${esc(p.code)}${p.mobile ? ' · ' + esc(p.mobile) : ''}</span></span></a>`).join('')}
               ${r.doctors.map(d => `<a href="#/doctors" class="row-hover flex items-center gap-3 px-4 py-2.5">${ui.avatar(d, 'h-8 w-8 text-xs')}<span class="min-w-0"><b class="block truncate text-sm">${esc(d.name)}</b><span class="text-xs text-muted">${esc(d.speciality)}</span></span></a>`).join('')}`
            : '<p class="px-4 py-4 text-sm text-muted">Kuch nahi mila.</p>';
        menu.classList.remove('hidden');
    }
    function goSearch(q) {
        q = q.trim();
        if (!q) return;
        const r = searchResults(q);
        if (r.patients.length === 1 && !r.doctors.length) { HMS.go('/patients/' + r.patients[0].code); }
        else { HMS.state.patients.search = q; HMS.state.patients.page = 1; if (currentPath() === '/patients') render(true); else HMS.go('/patients'); }
        $('#search-menu').classList.add('hidden');
    }
    function normaliseSpoken(t) {
        return t.replace(/[.।]+$/g, '').replace(/\b(pat|पैट|पेट)\s*[-]?\s*(\d{1,4})\b/i, (m, a, n) => 'PAT-' + String(n).padStart(3, '0')).trim();
    }
    let rec = null;
    function voice() {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        const btn = $('#mic-btn');
        if (!SR) return toast('Voice search is browser me supported nahi hai. Chrome ya Edge use karein.', 'err');
        if (rec) { rec.stop(); return; }
        rec = new SR();
        rec.lang = 'hi-IN'; rec.interimResults = false; rec.maxAlternatives = 1;
        btn.classList.add('mic-on');
        $('#g-search').placeholder = 'Sun raha hoon… boliye 🎤';
        rec.onresult = e => {
            const text = normaliseSpoken(e.results[0][0].transcript);
            $('#g-search').value = text;
            const r = searchResults(text);
            if (!r.patients.length && !r.doctors.length) { drawSearch(); toast(`"${text}" ka koi patient/doctor nahi mila`, 'info'); }
            else { goSearch(text); toast(`Voice search: ${text}`, 'info'); }
        };
        rec.onerror = e => toast(e.error === 'not-allowed' ? 'Mic ki permission allow karein' : e.error === 'no-speech' ? 'Kuch sunai nahi diya, dobara boliye' : 'Voice search me dikkat: ' + e.error, 'err');
        rec.onend = () => { rec = null; btn.classList.remove('mic-on'); $('#g-search').placeholder = 'Search patient name / ID / mobile…'; };
        try { rec.start(); } catch (_) { rec = null; btn.classList.remove('mic-on'); }
    }

    /* ---------------- emergency mode ---------------- */
    function emergencyModal() {
        ui.openModal(`<form id="em" novalidate autocomplete="off">
            <div class="sticky top-0 flex items-start justify-between gap-3 bg-gradient-to-r from-red-600 to-rose-500 px-5 py-4 text-white">
                <div><h2 class="flex items-center gap-2 text-lg font-extrabold">${icon('alert', 'h-5 w-5')} EMERGENCY — Quick Registration</h2><p class="text-xs text-white/85">Sirf 3 cheezein chahiye. Baaki details baad me.</p></div>
                <button type="button" class="rounded-lg p-1.5 hover:bg-white/15" data-close aria-label="Close">${icon('x')}</button></div>
            <div class="grid gap-4 p-5">
                ${ui.field('Patient Name', 'नाम', 'name', ui.input('name', '', 'type="text" maxlength="60" placeholder="Naam (agar pata na ho to \'Unknown\')" autofocus'), { req: true })}
                ${ui.field('Age', 'उम्र', 'age', ui.input('age', '', 'type="number" min="0" max="120" inputmode="numeric" placeholder="Approx age"'), { req: true })}
                ${ui.field('Problem', 'समस्या', 'problem', `<textarea id="f_problem" name="problem" rows="2" maxlength="200" class="inp" placeholder="e.g. Accident, chest pain, bleeding"></textarea>`, { req: true })}
            </div>
            <div class="flex justify-end gap-2 border-t border-line/70 px-5 py-4"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button type="submit" class="btn btn-danger" data-submit>Register Emergency Patient</button></div></form>`, { narrow: false });
        const form = $('#em');
        form.addEventListener('submit', async e => {
            e.preventDefault();
            const b = ui.readForm(form);
            const doc = S.data.doctors.find(d => d.speciality === 'Emergency');
            const body = { ...b, emergency: true, doctorId: doc ? doc.id : '' };
            const { errors } = L.validatePatient(body, { emergency: true });
            if (Object.keys(errors).length) return ui.showErrors(form, errors);
            $('[data-submit]', form).disabled = true;
            try {
                const p = await S.create('patients', body);
                ui.closeModal();
                toast(`Emergency patient registered: ${p.code}`);
                HMS.go('/patients/' + p.code);
            } catch (err) { $('[data-submit]', form).disabled = false; if (err.errors) ui.showErrors(form, err.errors); toast(err.message, 'err'); }
        });
    }

    /* ---------------- profile menu ---------------- */
    function drawProfile() {
        const local = S.mode === 'local';
        $('#prof-menu').innerHTML = `
            <div class="border-b border-line/70 px-4 py-3"><b class="block">Admin</b><span class="text-xs text-muted">Front Desk · ${esc(HMS.config.hospitalName)}</span></div>
            <div class="space-y-1 p-2 text-sm">
                <div class="rounded-lg px-3 py-2 text-xs ${local ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300' : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'}">${local ? '💾 Data is browser ke LocalStorage me save ho raha hai' : '🗄️ Data MongoDB database me save ho raha hai'}</div>
                <button class="menu-btn" data-act="theme">${icon('moon', 'h-4 w-4')} Dark / Light mode</button>
                ${local ? `<button class="menu-btn" data-act="reset">${icon('activity', 'h-4 w-4')} Demo data wapas laayein</button><button class="menu-btn text-red-500" data-act="clear">${icon('trash', 'h-4 w-4')} Saara data saaf karein</button>` : ''}
            </div>`;
        $$('[data-act]', $('#prof-menu')).forEach(b => b.addEventListener('click', async () => {
            const a = b.dataset.act;
            closeMenus();
            if (a === 'theme') toggleTheme();
            if (a === 'reset' && await ui.confirm({ title: 'Are you sure?', text: 'Aapka saara maujooda data hat jayega aur demo data wapas aa jayega.', confirmLabel: 'Haan, reset karein' })) { S.resetDemo(); toast('Demo data wapas aa gaya'); }
            if (a === 'clear' && await ui.confirm({ title: 'Are you sure?', text: 'Saare patients, doctors, appointments aur bills hamesha ke liye delete ho jayenge.', confirmLabel: 'Haan, sab hatao' })) { S.clearAll(); toast('Saara data saaf ho gaya'); }
        }));
    }

    /* ---------------- boot ---------------- */
    async function boot() {
        // splash is in the HTML already
        $('#theme-btn').addEventListener('click', toggleTheme);
        applyTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light');

        try { await S.init(); }
        catch (e) { $('#splash').innerHTML = `<div class="text-center"><p class="text-lg font-bold">Data load nahi ho paaya</p><p class="mt-1 text-sm opacity-70">${esc(e.message)}</p><button class="btn btn-primary mt-4" onclick="location.reload()">Retry</button></div>`; return; }

        $('#brand-name').textContent = HMS.config.hospitalName;
        document.title = HMS.config.hospitalName + ' · HMS';
        const pill = $('#mode-pill');
        pill.className = 'mode-pill ' + (S.mode === 'server' ? 'mode-server' : 'mode-local');
        pill.innerHTML = S.mode === 'server' ? '<i></i> MongoDB · Live' : '<i></i> Browser storage (Local)';

        $('#menu-btn').addEventListener('click', openSidebar);
        $('#side-back').addEventListener('click', closeSidebar);
        $('#side-close').addEventListener('click', closeSidebar);
        $('#emergency-btn').addEventListener('click', emergencyModal);
        $('#mic-btn').addEventListener('click', voice);

        const gs = $('#g-search');
        gs.addEventListener('input', debounce(drawSearch, 120));
        gs.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); goSearch(gs.value); } if (e.key === 'Escape') closeMenus(); });
        $('#search-menu').addEventListener('click', e => { if (e.target.closest('a')) { $('#search-menu').classList.add('hidden'); gs.value = ''; } });

        $('#bell-btn').addEventListener('click', () => {
            const m = $('#bell-menu'), was = m.classList.contains('hidden');
            closeMenus();
            if (was) { drawBell(); m.classList.remove('hidden'); HMS.notifs.markAllRead(); }
        });
        $('#bell-clear').addEventListener('click', () => HMS.notifs.clear());
        $('#prof-btn').addEventListener('click', () => { const m = $('#prof-menu'), was = m.classList.contains('hidden'); closeMenus(); if (was) { drawProfile(); m.classList.remove('hidden'); } });

        S.subscribe(refresh);
        window.addEventListener('hashchange', () => render(false));
        if (!location.hash) location.hash = '#/dashboard';
        HMS.initBot();
        render(false);
        updateBadge();

        const sp = $('#splash');
        sp.classList.add('splash-out');
        setTimeout(() => sp.remove(), 450);
        if (S.note) toast(S.note, 'info');
    }

    document.addEventListener('DOMContentLoaded', boot);
})();
