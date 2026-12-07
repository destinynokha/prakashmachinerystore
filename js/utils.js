// ===== Utilities & shared UI components =====
(function (PMS) {

    // Safe for both text and quoted attributes.
    PMS.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    PMS.$ = (sel, root) => (root || document).querySelector(sel);
    PMS.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

    PMS.price = p => (p == null || p === '' || Number(p) === 0) ? null : '₹' + Number(p).toLocaleString('en-IN');
    PMS.discount = (price, mrp) => (!price || !mrp || Number(mrp) <= Number(price)) ? 0 : Math.round((mrp - price) / mrp * 100);
    PMS.date = ts => ts ? new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    PMS.dateTime = ts => ts ? new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    PMS.shortId = id => '#' + String(id).slice(0, 8).toUpperCase();

    PMS.debounce = (fn, ms) => { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms || 250); }; };

    // ---------- Icons (inline SVG, no icon font to download) ----------
    const P = {
        search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
        cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h9.7a1 1 0 0 0 1-.8L21 7H6"/>',
        heart: '<path d="M12 20s-8-4.9-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6.1-8 11-8 11z"/>',
        user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
        home: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>',
        grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
        filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
        close: '<path d="M6 6l12 12M18 6 6 18"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        minus: '<path d="M5 12h14"/>',
        edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/>',
        trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
        copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>',
        play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
        video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
        upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
        link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.6l-1.4 1.4"/><path d="M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.6l1.4-1.4"/>',
        star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
        check: '<path d="m5 12 5 5 9-10"/>',
        left: '<path d="m15 5-7 7 7 7"/>',
        right: '<path d="m9 5 7 7-7 7"/>',
        up: '<path d="m5 15 7-7 7 7"/>',
        down: '<path d="m5 9 7 7 7-7"/>',
        box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
        pay: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/>',
        chat: '<path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.6L3 21l1.9-5.6A8.5 8.5 0 1 1 21 11.5z"/>',
        mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
        phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
        pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
        clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        logout: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>',
        settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
        download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
        eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
    };
    PMS.icon = (name, cls) => `<svg class="ico ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

    PMS.stars = (avg, count) => !count ? '' :
        `<span class="rating"><span class="rating-pill">${Number(avg).toFixed(1)} ${PMS.icon('star', 'fill')}</span><span class="muted">(${count})</span></span>`;

    PMS.empty = (icon, title, text, actionHtml) =>
        `<div class="empty">${PMS.icon(icon, 'xl')}<h3>${PMS.esc(title)}</h3>${text ? `<p>${PMS.esc(text)}</p>` : ''}${actionHtml || ''}</div>`;

    PMS.spinner = () => '<div class="loading"><div class="spinner"></div></div>';

    PMS.skeletons = n => '<div class="product-grid">' + Array.from({ length: n || 8 }, () =>
        '<div class="card skeleton"><div class="sk sk-img"></div><div class="sk sk-line"></div><div class="sk sk-line short"></div></div>').join('') + '</div>';

    PMS.toast = (msg, type) => {
        const c = document.getElementById('toasts');
        if (!c) return;
        const el = document.createElement('div');
        el.className = 'toast toast-' + (type || 'success');
        el.textContent = msg;
        c.appendChild(el);
        setTimeout(() => el.remove(), type === 'error' ? 6000 : 3000);
    };

    PMS.fail = (err, fallback) => { console.error(err); PMS.toast((err && err.message) || fallback || 'Something went wrong.', 'error'); };

    // ---------- Modal / drawer ----------
    PMS.modal = function (opts) {
        const wrap = document.createElement('div');
        wrap.className = 'overlay ' + (opts.drawer ? 'overlay-drawer' : '');
        wrap.innerHTML = `<div class="dialog ${opts.size || ''}" role="dialog" aria-modal="true" aria-label="${PMS.esc(opts.title)}">
            <header class="dialog-head"><h3>${PMS.esc(opts.title)}</h3><button type="button" class="icon-btn" data-close aria-label="Close">${PMS.icon('close')}</button></header>
            <div class="dialog-body">${opts.body || ''}</div>
            ${opts.footer ? `<footer class="dialog-foot">${opts.footer}</footer>` : ''}</div>`;
        document.body.appendChild(wrap);
        document.body.classList.add('no-scroll');
        let closed = false;
        const onKey = e => { if (e.key === 'Escape' && wrap === document.body.lastElementChild) tryClose(); };
        function close() {
            if (closed) return;
            closed = true;
            wrap.remove();
            document.removeEventListener('keydown', onKey);
            if (!document.querySelector('.overlay')) document.body.classList.remove('no-scroll');
            if (opts.onClose) opts.onClose();
        }
        function tryClose() { if (!opts.canClose || opts.canClose()) close(); }
        wrap.addEventListener('mousedown', e => { if (e.target === wrap) tryClose(); });
        wrap.addEventListener('click', e => { if (e.target.closest('[data-close]')) tryClose(); });
        document.addEventListener('keydown', onKey);
        return { el: wrap, close };
    };

    PMS.confirm = (title, text, okLabel) => new Promise(resolve => {
        let ok = false;
        const m = PMS.modal({
            title, size: 'sm', body: `<p>${PMS.esc(text)}</p>`,
            footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-danger" data-ok>${PMS.esc(okLabel || 'Delete')}</button>`,
            onClose: () => resolve(ok)
        });
        PMS.$('[data-ok]', m.el).onclick = () => { ok = true; m.close(); };
    });

    // Small form dialog. fields: [{name,label,type,value,required,options,full}]
    PMS.formDialog = function (opts) {
        const field = f => {
            const v = PMS.esc(f.value ?? ''), req = f.required ? 'required' : '';
            let input;
            if (f.type === 'select') input = `<select class="input" name="${f.name}" ${req}>${f.options.map(o => `<option value="${PMS.esc(o)}" ${o === f.value ? 'selected' : ''}>${PMS.esc(o)}</option>`).join('')}</select>`;
            else if (f.type === 'textarea') input = `<textarea class="input" name="${f.name}" rows="3" ${req}>${v}</textarea>`;
            else if (f.type === 'checkbox') return `<label class="check full"><input type="checkbox" name="${f.name}" ${f.value ? 'checked' : ''}> ${PMS.esc(f.label)}</label>`;
            else input = `<input class="input" type="${f.type || 'text'}" name="${f.name}" value="${v}" ${req} ${f.list ? `list="${f.list}"` : ''}>`;
            return `<label class="field ${f.full ? 'full' : ''}"><span>${PMS.esc(f.label)}${f.required ? ' *' : ''}</span>${input}</label>`;
        };
        const m = PMS.modal({
            title: opts.title,
            body: `${opts.intro ? `<p class="muted">${PMS.esc(opts.intro)}</p>` : ''}<form class="form-grid" id="fd">${opts.fields.map(field).join('')}
                <div class="form-actions full"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary">${PMS.esc(opts.submit || 'Save')}</button></div></form>`
        });
        const form = PMS.$('form', m.el);
        form.onsubmit = async e => {
            e.preventDefault();
            const data = {};
            opts.fields.forEach(f => {
                const el = form.elements[f.name];
                data[f.name] = f.type === 'checkbox' ? el.checked : el.value.trim();
            });
            const btn = PMS.$('.btn-primary', form);
            btn.disabled = true;
            try { await opts.onSubmit(data); m.close(); }
            catch (err) { PMS.fail(err, 'Could not save.'); btn.disabled = false; }
        };
        return m;
    };

    PMS.downloadCSV = (filename, rows) => {
        // Prefix formula characters so a spreadsheet never executes customer input.
        const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
        a.download = filename;
        a.click();
        URL.revokeObjectURL(a.href);
    };

    // ---------- Messages to the store ----------
    PMS.messageText = function (title, items, total, extra) {
        const p = PMS.localProfile() || {}, user = PMS.auth.user;
        const lines = [title, ''];
        if (p.country && p.country !== 'India') lines.push('INTERNATIONAL — ' + p.country, '');
        lines.push('Customer: ' + (p.name || user?.user_metadata?.full_name || 'N/A'));
        if (p.firm_name) lines.push('Firm: ' + p.firm_name);
        lines.push('Phone: ' + (p.phone || 'N/A'));
        if (user) lines.push('Email: ' + user.email);
        if (extra) lines.push(extra);
        if (items.length) lines.push('', 'Items:');
        items.forEach((i, n) => lines.push(`${n + 1}. ${i.name}${i.qty > 1 ? ' × ' + i.qty : ''}${i.price ? ' — ' + PMS.price(i.price * (i.qty || 1)) : ''}`));
        if (total > 0) lines.push('', 'Total: ' + PMS.price(total));
        lines.push('', 'Please confirm. Thank you!');
        return lines.join('\n');
    };
    PMS.waUrl = (text, phone) => 'https://wa.me/' + (phone || PMS.STORE.whatsapp) + '?text=' + encodeURIComponent(text);
    PMS.mailUrl = (subject, text) => 'mailto:' + PMS.STORE.ordersEmail + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);

    // Real links, so popup blockers never swallow the message.
    PMS.sendDialog = function (title, items, total, extra) {
        const text = PMS.messageText(title, items, total, extra);
        const m = PMS.modal({
            title: 'Send to store', size: 'sm',
            body: `<div class="stack">
                <a class="btn btn-whatsapp btn-lg" target="_blank" rel="noopener" href="${PMS.esc(PMS.waUrl(text))}">${PMS.icon('chat')} WhatsApp</a>
                <a class="btn btn-outline btn-lg" href="${PMS.esc(PMS.mailUrl(title, text))}">${PMS.icon('mail')} Email</a></div>`
        });
        PMS.$$('a', m.el).forEach(a => a.addEventListener('click', () => setTimeout(m.close, 100)));
    };

    // ---------- Customer details ----------
    PMS.COUNTRIES = ["India", "Afghanistan", "Australia", "Bahrain", "Bangladesh", "Bhutan", "Brazil", "Canada", "China", "Egypt", "France", "Germany", "Ghana", "Indonesia", "Iran", "Iraq", "Italy", "Japan", "Jordan", "Kenya", "Kuwait", "Malaysia", "Maldives", "Mauritius", "Myanmar", "Nepal", "Netherlands", "New Zealand", "Nigeria", "Oman", "Qatar", "Russia", "Saudi Arabia", "Singapore", "South Africa", "South Korea", "Spain", "Sri Lanka", "Tanzania", "Thailand", "Turkey", "UAE", "Uganda", "United Kingdom", "United States", "Vietnam", "Yemen", "Zambia", "Zimbabwe", "Other"];

    PMS.localProfile = () => {
        try {
            const p = JSON.parse(localStorage.getItem('pms_profile') || 'null');
            if (p && p.firmName && !p.firm_name) p.firm_name = p.firmName; // older saved format
            return p;
        } catch (e) { return null; }
    };
    PMS.saveLocalProfile = p => localStorage.setItem('pms_profile', JSON.stringify(p));

    PMS.profileFields = p => [
        { name: 'name', label: 'Your name', value: p.name || PMS.auth.user?.user_metadata?.full_name, required: true },
        { name: 'firm_name', label: 'Firm / shop name', value: p.firm_name, required: true },
        { name: 'phone', label: 'Contact number', type: 'tel', value: p.phone, required: true },
        { name: 'country', label: 'Country', type: 'select', options: PMS.COUNTRIES, value: p.country || 'India' },
        { name: 'gstin', label: 'GSTIN (optional)', value: p.gstin }
    ];

    // Ask for contact details once, then continue.
    PMS.ensureDetails = function (context, callback) {
        const p = PMS.localProfile() || {};
        if (p.firm_name && p.phone && p.country) { callback(); return; }
        PMS.formDialog({
            title: 'Your details', intro: 'Needed once, for orders and enquiries.', submit: 'Save & continue',
            fields: PMS.profileFields(p),
            onSubmit: async data => {
                PMS.saveLocalProfile(data);
                PMS.db.saveProfile(data).catch(err => console.error('Profile not saved', err));
                PMS.db.createLead({ name: data.name, firm_name: data.firm_name, phone: data.phone, country: data.country, item_enquired: context })
                    .catch(err => console.error('Lead capture failed', err));
                setTimeout(callback, 0);
            }
        });
    };

})(PMS);
