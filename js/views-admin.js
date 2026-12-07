// ===== Staff dashboard (owner and staff have the same powers) =====
(function (PMS) {
    const { esc, $, $$, icon } = PMS;
    const MAX_IMAGES = 10, MAX_VIDEOS = 5;

    const TABS = { overview: 'Overview', products: 'Products', categories: 'Categories', orders: 'Orders', leads: 'Leads', reviews: 'Reviews', staff: 'Staff', settings: 'Settings' };
    const NEEDS_UPGRADE = ['reviews', 'staff', 'settings'];

    PMS.views.admin = async function (el, params, alive) {
        if (!PMS.auth.isStaff) { el.innerHTML = PMS.empty('settings', 'Staff only', 'Sign in with a staff account.', '<a class="btn btn-primary" href="#/">Home</a>'); return; }
        const tab = TABS[params.tab] ? params.tab : 'overview';
        el.innerHTML = `<div class="container"><div class="block-head"><h1>Store dashboard</h1><button class="btn btn-primary" id="add-product">${icon('plus')} Add product</button></div>
            ${PMS.db.upgraded ? '' : '<div class="notice">Database upgrade pending: run <code>supabase-setup.sql</code> to enable videos, reviews, staff, addresses and secure permissions.</div>'}
            <nav class="tabs">${Object.entries(TABS).map(([k, v]) => `<a class="tab ${k === tab ? 'active' : ''}" href="#/admin?tab=${k}">${v}</a>`).join('')}</nav>
            <div id="pane">${PMS.spinner()}</div></div>`;
        const pane = $('#pane', el);
        const live = () => alive() && pane.isConnected;
        $('#add-product', el).onclick = () => PMS.editProduct(null, () => PMS.reload());
        if (NEEDS_UPGRADE.includes(tab) && !PMS.db.upgraded) { pane.innerHTML = PMS.empty('settings', 'Run the database upgrade first'); return; }
        try { await panes[tab](pane, live, params); }
        catch (err) { console.error(err); if (live()) pane.innerHTML = PMS.empty('box', 'Could not load', err.message); }
    };

    const thumb = src => `<span class="mini-thumb">${src ? `<img src="${esc(PMS.img(src, 160))}" alt="" loading="lazy">` : icon('box')}</span>`;
    const toolbar = inner => `<div class="toolbar">${inner}</div>`;
    const searchBox = (value, label) => `<input class="input grow" type="search" data-f="q" placeholder="${label}" value="${esc(value)}">`;
    const select = (key, value, options) => `<select class="input" data-f="${key}">${options.map(([v, l]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    const matches = (q, ...values) => !q || values.join(' ').toLowerCase().includes(q.toLowerCase());

    // Filter inputs stay in place; only the list below them is redrawn.
    function listView(pane, bar, state, draw) {
        pane.innerHTML = toolbar(bar) + '<div id="rows"></div>';
        const rows = $('#rows', pane);
        const redraw = () => draw(rows);
        pane.oninput = pane.onchange = e => { if (e.target.dataset.f) { state[e.target.dataset.f] = e.target.value; redraw(); } };
        redraw();
        return rows;
    }

    const panes = {
        async overview(pane, live) {
            const [products, orders, leads] = await Promise.all([PMS.db.products(true), PMS.db.allOrders(), PMS.db.leads()]);
            if (!live()) return;
            const stat = (label, value, href) => `<a class="panel stat" href="${href}"><span class="muted">${label}</span><strong>${value}</strong></a>`;
            const open = orders.filter(o => ['new', 'processing', 'shipped'].includes(o.status || 'new'));
            pane.innerHTML = `<div class="stats">
                ${stat('New orders', orders.filter(o => (o.status || 'new') === 'new').length, '#/admin?tab=orders&status=new')}
                ${stat('Open order value', PMS.price(open.reduce((s, o) => s + Number(o.total || 0), 0)) || '₹0', '#/admin?tab=orders')}
                ${stat('Products', products.length, '#/admin?tab=products')}
                ${stat('Out of stock', products.filter(p => !p.in_stock).length, '#/admin?tab=products&show=out')}
                ${stat('Without price', products.filter(p => !p.price).length, '#/admin?tab=products&show=noprice')}
                ${stat('New leads', leads.filter(l => (l.status || 'new') === 'new').length, '#/admin?tab=leads')}
            </div>`;
        },

        async products(pane, live, params) {
            const [initial, categories] = await Promise.all([PMS.db.products(true), PMS.db.categories(true)]);
            if (!live()) return;
            let products = initial;
            const selected = new Set();
            const state = { q: '', cat: '', show: params.show || '' };
            const filtered = () => PMS.search(products, state.q).filter(p =>
                (!state.cat || p.category === state.cat) &&
                (state.show !== 'out' || !p.in_stock) && (state.show !== 'in' || p.in_stock) &&
                (state.show !== 'hidden' || !p.is_active) && (state.show !== 'noprice' || !p.price) &&
                (state.show !== 'noimage' || !p.images.length) && (state.show !== 'video' || p.videos.length));

            const rows = listView(pane,
                searchBox(state.q, 'Search name, brand, specs…') +
                select('cat', state.cat, [['', 'All categories'], ...categories.map(c => [c.name, c.name])]) +
                select('show', state.show, [['', 'All products'], ['in', 'In stock'], ['out', 'Out of stock'], ['hidden', 'Hidden'], ['noprice', 'No price'], ['noimage', 'No image'], ['video', 'With video']]),
                state, rows => {
                    const list = filtered();
                    rows.innerHTML = `<div class="bulk">
                        <label class="check"><input type="checkbox" data-all ${list.length && list.every(p => selected.has(p.id)) ? 'checked' : ''}><span>${selected.size ? selected.size + ' selected' : list.length + ' products'}</span></label>
                        ${selected.size ? `<span class="row">
                            <button class="btn btn-outline btn-sm" data-bulk="in">In stock</button><button class="btn btn-outline btn-sm" data-bulk="out">Out of stock</button>
                            ${PMS.db.upgraded ? '<button class="btn btn-outline btn-sm" data-bulk="show">Show</button><button class="btn btn-outline btn-sm" data-bulk="hide">Hide</button>' : ''}
                            <button class="btn btn-outline btn-sm" data-bulk="move">Change category</button>
                            <button class="btn btn-outline btn-sm" data-bulk="price">Adjust price %</button>
                            <button class="btn btn-ghost btn-sm danger" data-bulk="delete">Delete</button></span>`
                            : `<button class="btn btn-ghost btn-sm" data-export>${icon('download')} Export CSV</button>`}</div>
                        <div class="list">${list.map(p => `<article class="panel line ${p.is_active ? '' : 'is-hidden'}">
                            <input type="checkbox" data-sel="${p.id}" ${selected.has(p.id) ? 'checked' : ''} aria-label="Select ${esc(p.name)}">
                            ${thumb(p.images[0])}
                            <div class="line-main"><a class="card-title" href="${esc(PMS.link('product', { id: p.id }))}">${esc(p.name)}</a>
                                <small class="muted">${esc(p.category || 'No category')}${p.brand ? ' · ' + esc(p.brand) : ''}${p.videos.length ? ' · ' + p.videos.length + ' video' : ''}${p.is_active ? '' : ' · Hidden'}</small></div>
                            <label class="inline-price">₹<input class="input" type="number" min="0" step="any" value="${p.price ?? ''}" data-price="${p.id}" aria-label="Price"></label>
                            <label class="switch"><input type="checkbox" data-stock="${p.id}" ${p.in_stock ? 'checked' : ''}><i></i><span>Stock</span></label>
                            <span class="row actions">
                                <button class="icon-btn" data-edit="${p.id}" title="Edit">${icon('edit')}</button>
                                <button class="icon-btn" data-copy="${p.id}" title="Duplicate">${icon('copy')}</button>
                                <button class="icon-btn danger" data-del="${p.id}" title="Delete">${icon('trash')}</button></span></article>`).join('') || PMS.empty('box', 'No products match')}</div>`;
                });

            const rerender = async () => { products = await PMS.db.products(); selected.forEach(id => { if (!products.some(p => p.id === id)) selected.delete(id); }); if (live()) trigger(); };
            const trigger = () => pane.oninput({ target: { dataset: { f: 'q' }, value: state.q } });

            rows.onchange = async e => {
                e.stopPropagation();
                const d = e.target.dataset;
                try {
                    if (d.sel) { selected[e.target.checked ? 'add' : 'delete'](d.sel); trigger(); }
                    else if ('all' in d) { filtered().forEach(p => selected[e.target.checked ? 'add' : 'delete'](p.id)); trigger(); }
                    else if (d.stock) { await PMS.db.updateProducts([d.stock], { in_stock: e.target.checked }); PMS.toast('Stock updated.'); await rerender(); }
                    else if (d.price) {
                        const v = e.target.value === '' ? null : Number(e.target.value);
                        await PMS.db.updateProducts([d.price], { price: v }); PMS.toast('Price updated.'); await rerender();
                    }
                } catch (err) { PMS.fail(err); await rerender(); }
            };
            rows.oninput = e => e.stopPropagation();
            rows.onclick = async e => {
                const t = e.target.closest('button');
                if (!t) return;
                const d = t.dataset, ids = [...selected];
                const find = id => products.find(p => p.id === id);
                try {
                    if (d.edit) PMS.editProduct(find(d.edit), rerender);
                    else if (d.copy) {
                        const src = find(d.copy);
                        PMS.editProduct({ ...src, id: undefined, name: src.name + ' (copy)' }, rerender);
                    } else if (d.del) {
                        if (await PMS.confirm('Delete product', `Delete “${find(d.del).name}”? This cannot be undone.`)) { await PMS.db.deleteProducts([d.del]); PMS.toast('Deleted.'); await rerender(); }
                    } else if ('export' in d) {
                        PMS.downloadCSV('products.csv', [['Name', 'Category', 'Brand', 'Price', 'MRP', 'In stock', 'Visible'],
                            ...filtered().map(p => [p.name, p.category, p.brand, p.price, p.mrp, p.in_stock ? 'Yes' : 'No', p.is_active ? 'Yes' : 'No'])]);
                    } else if (d.bulk) {
                        const done = async () => { PMS.toast('Updated ' + ids.length + ' products.'); selected.clear(); await rerender(); };
                        if (d.bulk === 'in' || d.bulk === 'out') { await PMS.db.updateProducts(ids, { in_stock: d.bulk === 'in' }); await done(); }
                        else if (d.bulk === 'show' || d.bulk === 'hide') { await PMS.db.updateProducts(ids, { is_active: d.bulk === 'show' }); await done(); }
                        else if (d.bulk === 'move') PMS.formDialog({
                            title: 'Move ' + ids.length + ' products',
                            fields: [{ name: 'category', label: 'Category', type: 'select', options: categories.map(c => c.name), full: true }],
                            onSubmit: async v => { await PMS.db.updateProducts(ids, { category: v.category }); await done(); }
                        });
                        else if (d.bulk === 'price') PMS.formDialog({
                            title: 'Adjust price of ' + ids.length + ' products', intro: 'Use a minus sign to reduce. Products without a price are skipped.',
                            fields: [{ name: 'pct', label: 'Change in %', type: 'number', required: true, full: true }],
                            onSubmit: async v => {
                                const pct = Number(v.pct);
                                if (!(pct > -100)) throw new Error('The change must be more than -100%.');
                                for (const p of products.filter(x => selected.has(x.id) && x.price)) await PMS.db.updateProducts([p.id], { price: Math.round(p.price * (1 + pct / 100)) });
                                await done();
                            }
                        });
                        else if (d.bulk === 'delete' && await PMS.confirm('Delete products', `Delete ${ids.length} products? This cannot be undone.`)) { await PMS.db.deleteProducts(ids); await done(); }
                    }
                } catch (err) { PMS.fail(err); }
            };
        },

        async categories(pane, live) {
            let categories, products;
            async function draw() {
                [categories, products] = await Promise.all([PMS.db.categories(true), PMS.db.products()]);
                if (!live()) return;
                pane.innerHTML = toolbar(`<button class="btn btn-primary" data-new>${icon('plus')} Add category</button>`) +
                    `<div class="list">${categories.map(c => `<article class="panel line"><span class="mini-thumb">${Number(c.sort_order) || 0}</span>
                        <div class="line-main"><strong>${esc(c.name)}</strong><small class="muted">${products.filter(p => p.category === c.name).length} products</small></div>
                        <span class="row actions"><button class="icon-btn" data-edit="${c.id}" title="Edit">${icon('edit')}</button><button class="icon-btn danger" data-del="${c.id}" title="Delete">${icon('trash')}</button></span></article>`).join('') || PMS.empty('grid', 'No categories')}</div>`;
            }
            const form = c => PMS.formDialog({
                title: c ? 'Edit category' : 'Add category',
                fields: [{ name: 'name', label: 'Name', value: c?.name, required: true }, { name: 'sort_order', label: 'Sort order', type: 'number', value: c?.sort_order ?? categories.length + 1 }],
                onSubmit: async d => {
                    await PMS.db.saveCategory({ name: d.name, sort_order: parseInt(d.sort_order, 10) || 0 }, c?.id);
                    // An upgraded database moves the products itself.
                    if (c && c.name !== d.name && !PMS.db.upgraded) {
                        const ids = products.filter(p => p.category === c.name).map(p => p.id);
                        if (ids.length) await PMS.db.updateProducts(ids, { category: d.name });
                    }
                    await PMS.db.products(true);
                    PMS.toast('Category saved.'); await draw();
                }
            });
            pane.onclick = async e => {
                const t = e.target.closest('button');
                if (!t) return;
                try {
                    if ('new' in t.dataset) form(null);
                    else if (t.dataset.edit) form(categories.find(c => c.id === t.dataset.edit));
                    else if (t.dataset.del) {
                        const c = categories.find(x => x.id === t.dataset.del);
                        const n = products.filter(p => p.category === c.name).length;
                        if (await PMS.confirm('Delete category', `Delete “${c.name}”?` + (n ? ` Its ${n} products are kept but will need a new category.` : ''))) { await PMS.db.deleteCategory(c.id); await draw(); }
                    }
                } catch (err) { PMS.fail(err); }
            };
            await draw();
        },

        async orders(pane, live, params) {
            const orders = await PMS.db.allOrders();
            if (!live()) return;
            const state = { q: '', status: params.status || '', days: '' };
            const filtered = () => orders.filter(o =>
                matches(state.q, PMS.shortId(o.id), o.customer_name, o.customer_email, o.customer_phone, (o.items || []).map(i => i.name).join(' ')) &&
                (!state.status || (o.status || 'new') === state.status) &&
                (!state.days || Date.now() - new Date(o.created_at) <= Number(state.days) * 864e5));
            const rows = listView(pane,
                searchBox('', 'Search order, customer, phone, item…') +
                select('status', state.status, [['', 'All statuses'], ...PMS.STATUSES.map(s => [s, s])]) +
                select('days', '', [['', 'All time'], ['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['365', 'Last year']]) +
                `<button class="btn btn-ghost" data-export>${icon('download')} CSV</button>`,
                state, rows => {
                    rows.innerHTML = `<div class="list">${filtered().map(o => `<article class="panel">
                        <div class="row between"><div><strong>${PMS.shortId(o.id)}</strong> <small class="muted">${PMS.dateTime(o.created_at)}</small></div>
                            <select class="input input-sm" data-status="${o.id}" aria-label="Order status">${PMS.STATUSES.map(s => `<option ${s === (o.status || 'new') ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
                        <p><strong>${esc(o.customer_name)}</strong> <span class="muted">${esc([o.customer_phone, o.customer_email].filter(Boolean).join(' · '))}</span></p>
                        ${(o.items || []).map(i => `<div class="line compact">${thumb(i.image)}<span class="line-main">${esc(i.name)} × ${Number(i.qty)}</span><span>${i.price ? PMS.price(i.price * i.qty) : 'To quote'}</span></div>`).join('')}
                        ${o.address ? `<p class="muted">${icon('pin')} ${esc(PMS.addressText(o.address))}</p>` : ''}
                        ${o.note ? `<p class="notice">Customer: ${esc(o.note)}</p>` : ''}
                        ${o.store_message ? `<p class="muted">Your message: ${esc(o.store_message)}</p>` : ''}
                        <div class="row between"><strong>${o.total ? 'Total ' + PMS.price(o.total) : 'Not yet priced'}</strong><span class="row">
                            ${o.customer_phone ? `<a class="btn btn-whatsapp btn-sm" target="_blank" rel="noopener" href="${esc(waCustomer(o))}">${icon('chat')} WhatsApp</a>` : ''}
                            <button class="btn btn-outline btn-sm" data-edit="${o.id}">${icon('edit')} Edit</button>
                            <button class="icon-btn danger" data-del="${o.id}" title="Delete">${icon('trash')}</button></span></div></article>`).join('') || PMS.empty('box', 'No orders match')}</div>`;
                });
            const redraw = () => pane.oninput({ target: { dataset: { f: 'q' }, value: state.q } });
            rows.onchange = async e => {
                e.stopPropagation();
                const id = e.target.dataset.status;
                if (!id) return;
                try { Object.assign(orders.find(o => o.id === id), await PMS.db.updateOrder(id, { status: e.target.value })); PMS.toast('Status updated.'); }
                catch (err) { PMS.fail(err); }
                redraw();
            };
            pane.onclick = async e => {
                const t = e.target.closest('button');
                if (!t) return;
                try {
                    if ('export' in t.dataset) PMS.downloadCSV('orders.csv', [['Order', 'Date', 'Status', 'Customer', 'Phone', 'Email', 'Items', 'Total'],
                        ...filtered().map(o => [PMS.shortId(o.id), PMS.dateTime(o.created_at), o.status, o.customer_name, o.customer_phone, o.customer_email, (o.items || []).map(i => i.name + ' x' + i.qty).join('; '), o.total])]);
                    else if (t.dataset.edit) { const o = orders.find(x => x.id === t.dataset.edit); editOrder(o, saved => { Object.assign(o, saved); redraw(); }); }
                    else if (t.dataset.del && await PMS.confirm('Delete order', 'Delete this order permanently?')) {
                        await PMS.db.deleteOrder(t.dataset.del);
                        orders.splice(orders.findIndex(o => o.id === t.dataset.del), 1);
                        redraw();
                    }
                } catch (err) { PMS.fail(err); }
            };
        },

        async leads(pane, live) {
            const leads = await PMS.db.leads();
            if (!live()) return;
            const state = { q: '', status: '' };
            const filtered = () => leads.filter(l => matches(state.q, l.name, l.firm_name, l.phone, l.country, l.item_enquired, l.note) && (!state.status || (l.status || 'new') === state.status));
            const STAGES = ['new', 'contacted', 'converted', 'closed'];
            listView(pane,
                searchBox('', 'Search name, firm, phone or item…') + select('status', '', [['', 'All leads'], ...STAGES.map(s => [s, s])]) +
                `<button class="btn btn-ghost" data-export>${icon('download')} CSV</button>`,
                state, rows => {
                    rows.innerHTML = `<div class="list">${filtered().map(l => `<article class="panel">
                        <div class="row between"><div><strong>${esc(l.name || 'Unknown')}</strong> <span class="muted">${esc(l.firm_name || '')}</span></div>
                            <span class="status status-${esc(l.status || 'new')}">${esc(l.status || 'new')}</span></div>
                        <p class="muted">${icon('phone')} ${esc(l.phone || 'N/A')} · ${esc(l.country || '')} · ${PMS.dateTime(l.created_at)}</p>
                        <p>Enquired: <strong>${esc(l.item_enquired || 'Account setup')}</strong></p>
                        ${l.note ? `<p class="notice">${esc(l.note)}</p>` : ''}
                        <div class="row">${l.phone ? `<a class="btn btn-whatsapp btn-sm" target="_blank" rel="noopener" href="https://wa.me/${waNumber(l.phone)}">${icon('chat')} WhatsApp</a>` : ''}
                            <button class="btn btn-outline btn-sm" data-edit="${l.id}">${icon('edit')} Edit</button>
                            <button class="icon-btn danger" data-del="${l.id}" title="Delete">${icon('trash')}</button></div></article>`).join('') || PMS.empty('user', 'No leads match')}</div>`;
                });
            const redraw = () => pane.oninput({ target: { dataset: { f: 'q' }, value: state.q } });
            pane.onclick = async e => {
                const t = e.target.closest('button');
                if (!t) return;
                try {
                    if ('export' in t.dataset) PMS.downloadCSV('leads.csv', [['Date', 'Name', 'Firm', 'Phone', 'Country', 'Enquired', 'Status', 'Note'],
                        ...filtered().map(l => [PMS.dateTime(l.created_at), l.name, l.firm_name, l.phone, l.country, l.item_enquired, l.status, l.note])]);
                    else if (t.dataset.edit) {
                        const l = leads.find(x => x.id === t.dataset.edit);
                        PMS.formDialog({
                            title: 'Edit lead',
                            fields: [{ name: 'name', label: 'Name', value: l.name }, { name: 'firm_name', label: 'Firm', value: l.firm_name }, { name: 'phone', label: 'Phone', value: l.phone },
                                ...(PMS.db.upgraded ? [{ name: 'status', label: 'Status', type: 'select', options: STAGES, value: l.status || 'new' }, { name: 'note', label: 'Follow-up note', type: 'textarea', value: l.note, full: true }] : [])],
                            onSubmit: async d => { await PMS.db.updateLead(l.id, d); Object.assign(l, d); redraw(); }
                        });
                    } else if (t.dataset.del && await PMS.confirm('Delete lead', 'Delete this lead permanently?')) {
                        await PMS.db.deleteLead(t.dataset.del);
                        leads.splice(leads.findIndex(l => l.id === t.dataset.del), 1);
                        redraw();
                    }
                } catch (err) { PMS.fail(err); }
            };
        },

        async reviews(pane, live) {
            const [reviews, products] = await Promise.all([PMS.db.allReviews(), PMS.db.products()]);
            if (!live()) return;
            const state = { q: '', show: '' };
            const nameOf = id => products.find(p => p.id === id)?.name || 'Product';
            listView(pane, searchBox('', 'Search review, customer or product…') + select('show', '', [['', 'All'], ['visible', 'Visible'], ['hidden', 'Hidden'], ['low', '1–2 stars']]),
                state, rows => {
                    const list = reviews.filter(r => matches(state.q, r.title, r.body, r.author_name, nameOf(r.product_id)) &&
                        (state.show !== 'visible' || !r.hidden) && (state.show !== 'hidden' || r.hidden) && (state.show !== 'low' || r.rating <= 2));
                    rows.innerHTML = `<div class="list">${list.map(r => `<article class="panel ${r.hidden ? 'is-hidden' : ''}">
                        <a class="card-title" href="${esc(PMS.link('product', { id: r.product_id }))}">${esc(nameOf(r.product_id))}</a>
                        <div class="row"><span class="rating-pill">${r.rating} ${icon('star', 'fill')}</span><strong>${esc(r.title)}</strong></div><p class="pre">${esc(r.body)}</p>
                        <div class="row between"><small class="muted">${esc(r.author_name)} · ${PMS.date(r.created_at)}</small><span class="row">
                            <button class="btn btn-outline btn-sm" data-hide="${r.id}">${r.hidden ? 'Show' : 'Hide'}</button>
                            <button class="icon-btn danger" data-del="${r.id}" title="Delete">${icon('trash')}</button></span></div></article>`).join('') || PMS.empty('star', 'No reviews')}</div>`;
                });
            const redraw = () => pane.oninput({ target: { dataset: { f: 'q' }, value: state.q } });
            pane.onclick = async e => {
                const t = e.target.closest('button');
                if (!t) return;
                try {
                    if (t.dataset.hide) { const r = reviews.find(x => x.id === t.dataset.hide); await PMS.db.saveReview({ hidden: !r.hidden }, r.id); r.hidden = !r.hidden; redraw(); }
                    else if (t.dataset.del && await PMS.confirm('Delete review', 'Delete this review permanently?')) {
                        await PMS.db.deleteReview(t.dataset.del);
                        reviews.splice(reviews.findIndex(r => r.id === t.dataset.del), 1);
                        redraw();
                    }
                } catch (err) { PMS.fail(err); }
            };
        },

        async settings(pane, live) {
            await PMS.drive.loadSettings();
            if (!live()) return;
            if (!PMS.drive.available) { pane.innerHTML = PMS.empty('settings', 'One more database step', 'Run the latest supabase-setup.sql in the Supabase SQL Editor, then reload.'); return; }
            let account = '';
            function draw() {
                const s = PMS.drive.settings;
                PMS.drive.prepare().catch(() => {});
                pane.innerHTML = `<form class="panel stack narrow-form">
                    <h2>Google Drive photo and video upload</h2>
                    <label class="switch"><input type="checkbox" name="enabled" ${s.enabled ? 'checked' : ''}><i></i><span>Allow staff to upload photos and videos to Google Drive from this website</span></label>
                    <label class="field"><span>Google Client ID</span><input class="input" name="clientId" value="${esc(s.clientId || PMS.GOOGLE_CLIENT_ID)}" placeholder="…apps.googleusercontent.com" autocomplete="off" spellcheck="false"></label>
                    <p class="muted">One-time setup in Google Cloud: see GOOGLE_DRIVE_SETUP.md. Add <code>${esc(location.origin)}</code> as an authorised JavaScript origin.</p>
                    <div class="row"><button class="btn btn-primary">Save settings</button>
                        ${PMS.drive.canUpload() ? (PMS.drive.connected()
                            ? '<button type="button" class="btn btn-outline" data-disconnect>Disconnect Google Drive</button>'
                            : '<button type="button" class="btn btn-outline" data-connect>Connect Google Drive</button>') : ''}</div>
                    ${PMS.drive.connected() ? `<p class="notice">Google Drive access given${account ? ' by <strong>' + esc(account) + '</strong>' : ''}. Photos and videos are saved in the “${esc(PMS.DRIVE_FOLDER_NAME)}” folder of that Drive.</p>` : ''}
                </form>`;
                const form = $('form', pane);
                form.onsubmit = async e => {
                    e.preventDefault();
                    try {
                        await PMS.drive.saveSettings({ enabled: form.elements.enabled.checked, clientId: form.elements.clientId.value.trim() });
                        PMS.toast('Settings saved.');
                        draw();
                    } catch (err) { PMS.fail(err); }
                };
                $('[data-connect]', pane)?.addEventListener('click', () => PMS.drive.authorize()
                    .then(async () => { account = await PMS.drive.account().catch(() => ''); PMS.toast('Google Drive connected.'); if (live()) draw(); })
                    .catch(err => PMS.fail(err)));
                $('[data-disconnect]', pane)?.addEventListener('click', () => { PMS.drive.disconnect(true); account = ''; PMS.toast('Disconnected.', 'info'); draw(); });
            }
            draw();
        },

        async staff(pane, live) {
            let staff;
            async function draw() {
                staff = await PMS.db.staff();
                if (!live()) return;
                pane.innerHTML = toolbar(`<button class="btn btn-primary" data-new>${icon('plus')} Add staff member</button>`) +
                    `<p class="muted">Staff sign in with Google using this email and get the same powers as the owner.</p>
                    <div class="list"><article class="panel line"><span class="mini-thumb">${icon('user')}</span><div class="line-main"><strong>${esc(PMS.OWNER_EMAIL)}</strong><small class="muted">Owner — cannot be removed</small></div></article>
                    ${staff.map(s => `<article class="panel line"><span class="mini-thumb">${icon('user')}</span><div class="line-main"><strong>${esc(s.email)}</strong><small class="muted">${esc(s.name)}</small></div>
                        <button class="icon-btn danger" data-del="${esc(s.email)}" title="Remove">${icon('trash')}</button></article>`).join('')}</div>`;
            }
            pane.onclick = async e => {
                const t = e.target.closest('button');
                if (!t) return;
                try {
                    if ('new' in t.dataset) PMS.formDialog({
                        title: 'Add staff member',
                        fields: [{ name: 'email', label: 'Google email', type: 'email', required: true }, { name: 'name', label: 'Name' }],
                        onSubmit: async d => { await PMS.db.addStaff({ email: d.email.toLowerCase(), name: d.name }); PMS.toast('Staff added.'); await draw(); }
                    });
                    else if (t.dataset.del && await PMS.confirm('Remove staff', `Remove ${t.dataset.del}? They lose dashboard access.`, 'Remove')) { await PMS.db.removeStaff(t.dataset.del); await draw(); }
                } catch (err) { PMS.fail(err); }
            };
            await draw();
        }
    };

    const waNumber = phone => { const d = String(phone).replace(/\D/g, ''); return d.length === 10 ? '91' + d : d; };
    const waCustomer = o => PMS.waUrl(`Hello, regarding your order ${PMS.shortId(o.id)} at ${PMS.STORE.name} (status: ${o.status || 'new'}).`, waNumber(o.customer_phone));

    // Staff may change quantities, quote prices, remove lines, set status and leave a message.
    function editOrder(order, done) {
        let items = (order.items || []).map(i => ({ ...i }));
        const m = PMS.modal({
            title: 'Edit order ' + PMS.shortId(order.id), size: 'lg',
            body: `<div id="oi"></div><div class="sum-row total"><span>Total</span><span id="oi-total"></span></div>
                ${PMS.db.upgraded ? '<label class="field"><span>Message to customer (shown in their account)</span><textarea class="input" id="oi-msg" rows="2"></textarea></label>' : ''}`,
            footer: '<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" data-save>Save order</button>'
        });
        if ($('#oi-msg', m.el)) $('#oi-msg', m.el).value = order.store_message || '';
        const total = () => items.reduce((s, i) => s + (Number(i.price) || 0) * i.qty, 0);
        const showTotal = () => $('#oi-total', m.el).textContent = PMS.price(total()) || 'Not priced';
        const draw = () => {
            $('#oi', m.el).innerHTML = items.map((i, n) => `<div class="line compact">${thumb(i.image)}<span class="line-main">${esc(i.name)}</span>
                <label class="inline-price">Qty<input class="input" type="number" min="1" value="${Number(i.qty) || 1}" data-q="${n}"></label>
                <label class="inline-price">₹<input class="input" type="number" min="0" step="any" value="${esc(i.price ?? '')}" data-p="${n}"></label>
                <button class="icon-btn danger" data-rm="${n}" aria-label="Remove" ${items.length === 1 ? 'disabled' : ''}>${icon('trash')}</button></div>`).join('');
            showTotal();
        };
        m.el.addEventListener('input', e => {
            const d = e.target.dataset;
            if (d.q) items[d.q].qty = Math.max(1, parseInt(e.target.value, 10) || 1);
            else if (d.p) items[d.p].price = e.target.value === '' ? null : Math.max(0, Number(e.target.value));
            else return;
            showTotal();
        });
        m.el.addEventListener('click', async e => {
            const t = e.target.closest('button');
            if (!t) return;
            if (t.dataset.rm) { items.splice(Number(t.dataset.rm), 1); draw(); }
            else if ('save' in t.dataset) {
                t.disabled = true;
                try {
                    const patch = { items, total: total() || null };
                    if ($('#oi-msg', m.el)) patch.store_message = $('#oi-msg', m.el).value.trim();
                    done(await PMS.db.updateOrder(order.id, patch));
                    m.close();
                    PMS.toast('Order saved.');
                } catch (err) { PMS.fail(err); t.disabled = false; }
            }
        });
        draw();
    }

    // ---------- Product editor ----------
    PMS.editProduct = async function (product, done) {
        const p = product || {};
        let categories;
        try { categories = await PMS.db.categories(); } catch (err) { return PMS.fail(err); }
        PMS.drive.prepare().catch(() => {});

        let images = (p.images || []).map(url => ({ url }));
        let videos = (p.videos || []).map(v => ({ ...v }));
        let busy = 0, dirty = false;
        const specs = Object.entries(p.specifications || {});
        const val = v => esc(v ?? '');
        const field = (label, inner, full) => `<label class="field ${full ? 'full' : ''}"><span>${label}</span>${inner}</label>`;
        const specRow = (k, v) => `<div class="spec-row"><input class="input" placeholder="e.g. Power" value="${val(k)}" data-sk><input class="input" placeholder="e.g. 900 W" value="${val(v)}" data-sv><button type="button" class="icon-btn danger" data-sdel aria-label="Remove">${icon('trash')}</button></div>`;
        const catNames = categories.map(c => c.name);
        if (p.category && !catNames.includes(p.category)) catNames.push(p.category);

        const m = PMS.modal({
            title: p.id ? 'Edit product' : 'Add product', drawer: true,
            canClose: () => {
                if (busy) { PMS.toast('Please wait for the upload to finish.', 'warning'); return false; }
                return !dirty || window.confirm('Discard unsaved changes?');
            },
            body: `<form id="pf" class="form-grid">
                ${field('Name *', `<input class="input" name="name" required value="${val(p.name)}">`, true)}
                ${field('Category *', `<select class="input" name="category" required><option value="">Select</option>${catNames.map(c => `<option ${c === p.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`)}
                ${field('Brand', `<input class="input" name="brand" value="${val(p.brand)}">`)}
                ${field('Selling price ₹', `<input class="input" name="price" type="number" min="0" step="any" value="${val(p.price)}">`)}
                ${field('MRP ₹', `<input class="input" name="mrp" type="number" min="0" step="any" value="${val(p.mrp)}">`)}
                ${field('Description *', `<textarea class="input" name="description" rows="4" required>${val(p.description)}</textarea>`, true)}

                <div class="full media-box"><h4>Photos <small class="muted">First one is the cover. Up to ${MAX_IMAGES}.</small></h4>
                    <div class="media-grid" id="pf-images"></div>
                    ${PMS.drive.canUpload() ? '' : '<p class="notice">Photos are saved to Google Drive. Allow it in Dashboard → Settings before adding photos.</p>'}
                    <label class="dropzone" id="drop-img">${icon('upload')} <span>Click or drop photos</span><input type="file" accept="image/*" multiple hidden id="pf-img-file"></label></div>

                ${PMS.db.upgraded ? `<div class="full media-box"><h4>Videos (Google Drive) <small class="muted">Up to ${MAX_VIDEOS}.</small></h4>
                    <div class="media-list" id="pf-videos"></div>
                    <div class="row"><input class="input grow" id="pf-link" placeholder="Paste a Google Drive video link"><button type="button" class="btn btn-outline" id="pf-link-add">${icon('link')} Add link</button></div>
                    <p class="muted">The Drive file must be shared as “Anyone with the link – Viewer”.</p>
                    ${PMS.drive.canUpload()
                        ? `<button type="button" class="btn btn-primary" id="pf-vid-btn">${icon('upload')} Upload video to Drive</button><input type="file" accept="video/*" hidden id="pf-vid-file"><progress id="pf-progress" max="100" value="0" hidden></progress>`
                        : '<p class="notice">To upload videos from here, allow Google Drive in Dashboard → Settings.</p>'}</div>` : ''}

                <div class="full"><h4>Specifications</h4><div id="pf-specs">${specs.map(([k, v]) => specRow(k, v)).join('')}</div>
                    <button type="button" class="btn btn-ghost btn-sm" id="pf-spec-add">${icon('plus')} Add specification</button></div>
                ${field('Return policy (days)', `<input class="input" name="return_policy_days" type="number" min="0" value="${val(p.return_policy_days || '')}">`)}
                <div class="field"><span>Visibility</span>
                    <label class="switch"><input type="checkbox" name="in_stock" ${p.in_stock === false ? '' : 'checked'}><i></i><span>In stock</span></label>
                    ${PMS.db.upgraded ? `<label class="switch"><input type="checkbox" name="is_active" ${p.is_active === false ? '' : 'checked'}><i></i><span>Visible to customers</span></label>` : ''}</div>
                ${field('Terms & conditions', `<textarea class="input" name="terms_conditions" rows="3">${val(p.terms_conditions)}</textarea>`, true)}
            </form>`,
            footer: `<button type="button" class="btn btn-ghost" data-close>Cancel</button><button type="submit" form="pf" class="btn btn-primary" id="pf-save">${p.id ? 'Save changes' : 'Add product'}</button>`
        });
        const form = $('#pf', m.el);
        const saveBtn = $('#pf-save', m.el);
        const setBusy = d => { busy += d; saveBtn.disabled = busy > 0; };

        function drawImages() {
            $('#pf-images', m.el).innerHTML = images.map((im, i) => `<figure class="media-item">
                <img src="${esc(PMS.img(im.url, 300))}" alt="">${i === 0 ? '<span class="tag tag-off">Cover</span>' : ''}
                <figcaption><button type="button" data-img-move="-1" data-i="${i}" ${i ? '' : 'disabled'} title="Move earlier">${icon('left')}</button>
                    <button type="button" data-img-del="${i}" title="Remove">${icon('trash')}</button>
                    <button type="button" data-img-move="1" data-i="${i}" ${i < images.length - 1 ? '' : 'disabled'} title="Move later">${icon('right')}</button></figcaption></figure>`).join('');
        }
        function drawVideos() {
            const box = $('#pf-videos', m.el);
            if (!box) return;
            box.innerHTML = videos.map((v, i) => `<div class="video-row">
                <a href="${esc(PMS.drive.viewUrl(v.id))}" target="_blank" rel="noopener" class="video-thumb" title="Open in Drive"><img src="${esc(PMS.drive.thumbUrl(v.id, 240))}" alt="">${icon('play', 'on-thumb')}</a>
                <input class="input grow" value="${val(v.title)}" placeholder="Video title" data-vtitle="${i}">
                <button type="button" class="icon-btn" data-vmove="${i}" ${i ? '' : 'disabled'} title="Move up">${icon('up')}</button>
                <button type="button" class="icon-btn danger" data-vdel="${i}" title="Remove">${icon('trash')}</button></div>`).join('');
        }

        async function addImages(files) {
            if (!PMS.drive.canUpload()) return PMS.toast('Allow Google Drive in Dashboard → Settings to add photos.', 'warning');
            for (const file of Array.from(files)) {
                if (!file.type.startsWith('image/')) continue;
                if (images.length >= MAX_IMAGES) { PMS.toast(`Maximum ${MAX_IMAGES} photos.`, 'warning'); break; }
                const slot = { url: URL.createObjectURL(file), file };
                images.push(slot); dirty = true; drawImages();
            }
        }
        function addVideo(video) {
            if (videos.length >= MAX_VIDEOS) return PMS.toast(`Maximum ${MAX_VIDEOS} videos.`, 'warning');
            if (videos.some(v => v.id === video.id)) return PMS.toast('That video is already added.', 'warning');
            videos.push(video); dirty = true; drawVideos();
        }

        form.addEventListener('input', () => { dirty = true; });
        const drop = $('#drop-img', m.el), imgFile = $('#pf-img-file', m.el);
        imgFile.onchange = () => { addImages(imgFile.files); imgFile.value = ''; };
        drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
        drop.ondragleave = () => drop.classList.remove('over');
        drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); addImages(e.dataTransfer.files); };

        const linkInput = $('#pf-link', m.el);
        const addLink = () => {
            const id = PMS.drive.parseId(linkInput.value);
            if (!id) return PMS.toast('That is not a Google Drive file link.', 'warning');
            addVideo({ id, title: '' });
            linkInput.value = '';
        };
        if (linkInput) {
            $('#pf-link-add', m.el).onclick = addLink;
            linkInput.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } };
        }
        const vidBtn = $('#pf-vid-btn', m.el);
        if (vidBtn) {
            const vidFile = $('#pf-vid-file', m.el), progress = $('#pf-progress', m.el);
            // Ask Google for access on the click itself, so the popup is not blocked.
            vidBtn.onclick = () => PMS.drive.authorize().then(() => vidFile.click(), err => PMS.fail(err));
            vidFile.onchange = async () => {
                const file = vidFile.files[0];
                vidFile.value = '';
                if (!file) return;
                if (!file.type.startsWith('video/')) return PMS.toast('Choose a video file.', 'warning');
                setBusy(1); vidBtn.disabled = true; progress.hidden = false; progress.value = 0;
                try { addVideo(await PMS.drive.upload(file, pct => { progress.value = pct; })); PMS.toast('Video uploaded. Drive may take a few minutes to process it.'); }
                catch (err) { PMS.fail(err); }
                setBusy(-1); vidBtn.disabled = false; progress.hidden = true;
            };
        }

        m.el.addEventListener('input', e => { if (e.target.dataset.vtitle) videos[e.target.dataset.vtitle].title = e.target.value; });
        m.el.addEventListener('click', e => {
            const t = e.target.closest('button');
            if (!t) return;
            const d = t.dataset;
            if (d.imgDel) { images.splice(Number(d.imgDel), 1); dirty = true; drawImages(); }
            else if (d.imgMove) { const i = Number(d.i), j = i + Number(d.imgMove); [images[i], images[j]] = [images[j], images[i]]; dirty = true; drawImages(); }
            else if (d.vdel) { videos.splice(Number(d.vdel), 1); dirty = true; drawVideos(); }
            else if (d.vmove) { const i = Number(d.vmove); [videos[i - 1], videos[i]] = [videos[i], videos[i - 1]]; dirty = true; drawVideos(); }
            else if (t.id === 'pf-spec-add') $('#pf-specs', m.el).insertAdjacentHTML('beforeend', specRow('', ''));
            else if ('sdel' in d) { t.closest('.spec-row').remove(); dirty = true; }
        });

        form.onsubmit = async e => {
            e.preventDefault();
            if (busy) return;
            if (linkInput?.value.trim()) { addLink(); if (linkInput.value.trim()) return; }
            const f = form.elements;
            const num = n => f[n].value === '' ? null : Number(f[n].value);
            // Google's permission window must open straight from the Save click.
            const access = images.some(i => i.file) ? PMS.drive.authorize() : Promise.resolve();
            setBusy(1);
            const label = saveBtn.textContent;
            saveBtn.textContent = 'Saving…';
            try {
                // Uploaded photos keep their link, so a retry never uploads them twice.
                await access;
                for (const i of images.filter(x => x.file)) {
                    const url = await PMS.uploadImage(i.file);
                    URL.revokeObjectURL(i.url);
                    i.url = url;
                    delete i.file;
                }
                drawImages();
                const data = {
                    name: f.name.value.trim(), category: f.category.value, brand: f.brand.value.trim(),
                    price: num('price'), mrp: num('mrp'), description: f.description.value.trim(),
                    images: images.map(i => i.url), videos: videos.map(v => ({ id: v.id, title: (v.title || '').trim() })),
                    in_stock: f.in_stock.checked,
                    specifications: Object.fromEntries($$('.spec-row', m.el).map(r => [$('[data-sk]', r).value.trim(), $('[data-sv]', r).value.trim()]).filter(([k, v]) => k && v)),
                    return_policy_days: num('return_policy_days') || 0,
                    terms_conditions: f.terms_conditions.value.trim()
                };
                if (f.is_active) data.is_active = f.is_active.checked;
                await PMS.db.saveProduct(data, p.id);
                busy = 0; dirty = false;
                m.close();
                PMS.toast(p.id ? 'Product updated.' : 'Product added.');
                done?.();
            } catch (err) {
                PMS.fail(err, 'Save failed.');
                setBusy(-1);
                saveBtn.textContent = label;
            }
        };

        drawImages();
        drawVideos();
    };

})(PMS);
