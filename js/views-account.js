// ===== Customer views: cart & checkout, wishlist, orders, addresses, profile, reviews =====
(function (PMS) {
    const { esc, $, $$, icon } = PMS;

    const signInPrompt = (el, what) => {
        el.innerHTML = PMS.empty('user', 'Sign in to ' + what, '', '<button class="btn btn-primary" id="si">Sign in with Google</button>');
        $('#si', el).onclick = () => PMS.auth.signIn();
    };
    const thumb = src => `<span class="mini-thumb">${src ? `<img src="${esc(PMS.img(src, 160))}" alt="" loading="lazy">` : icon('box')}</span>`;
    const stepper = (id, qty) => `<span class="stepper"><button type="button" data-step="-1" data-id="${esc(id)}" aria-label="Less">${icon('minus')}</button>
        <input type="number" min="1" max="9999" value="${Number(qty) || 1}" data-qty="${esc(id)}" aria-label="Quantity"><button type="button" data-step="1" data-id="${esc(id)}" aria-label="More">${icon('plus')}</button></span>`;
    const addressText = a => a ? [a.name, a.line1, a.city, a.state, a.pincode, a.country, a.phone].filter(Boolean).join(', ') : '';
    PMS.addressText = addressText;

    PMS.addressDialog = function (address, done) {
        const a = address || {}, p = PMS.localProfile() || {};
        PMS.formDialog({
            title: address ? 'Edit address' : 'Add address',
            fields: [
                { name: 'label', label: 'Label (Shop, Godown…)', value: a.label || 'Shop' },
                { name: 'name', label: 'Contact name', value: a.name || p.name, required: true },
                { name: 'phone', label: 'Phone', type: 'tel', value: a.phone || p.phone, required: true },
                { name: 'line1', label: 'Address', value: a.line1, required: true, full: true },
                { name: 'city', label: 'City', value: a.city, required: true },
                { name: 'state', label: 'State', value: a.state || 'Rajasthan' },
                { name: 'pincode', label: 'PIN code', value: a.pincode },
                { name: 'country', label: 'Country', type: 'select', options: PMS.COUNTRIES, value: a.country || 'India' },
                { name: 'is_default', label: 'Use as default address', type: 'checkbox', value: a.is_default }
            ],
            onSubmit: async d => { await PMS.db.saveAddress(d, a.id); PMS.toast('Address saved.'); done(); }
        });
    };

    // ---------- Cart & checkout ----------
    PMS.views.cart = async function (el, params, alive) {
        el.innerHTML = PMS.spinner();
        const products = await PMS.db.products().catch(() => null);
        const user = PMS.auth.user;
        let addresses = [];
        if (user && PMS.db.upgraded) addresses = await PMS.db.addresses().catch(() => []);
        if (!alive()) return;
        let chosen = (addresses.find(a => a.is_default) || addresses[0])?.id;
        let note = '';
        if (products) PMS.cart.sync(products);

        function draw() {
            const items = PMS.cart.items();
            if (!items.length) { el.innerHTML = PMS.empty('cart', 'Your cart is empty', 'Add products to see them here.', '<a class="btn btn-primary" href="#/store">Browse products</a>'); return; }
            const ok = items.filter(i => !i.unavailable);
            const total = ok.reduce((s, i) => s + (i.price || 0) * i.qty, 0);
            const count = ok.reduce((s, i) => s + i.qty, 0);
            el.innerHTML = `<div class="container two-col">
                <section>
                    <div class="block-head"><h1>Shopping cart</h1><button class="link-btn danger" data-clear>Clear cart</button></div>
                    <div class="list">${items.map(i => `<article class="panel line ${i.unavailable ? 'is-hidden' : ''}">
                        <a href="${esc(PMS.link('product', { id: i.productId }))}">${thumb(i.image)}</a>
                        <div class="line-main"><a class="card-title" href="${esc(PMS.link('product', { id: i.productId }))}">${esc(i.name)}</a>
                            <div class="price-row">${i.price ? `<strong>${PMS.price(i.price)}</strong>` : '<span class="price-ask">Price on request</span>'}</div>
                            ${i.unavailable ? '<p class="stock out">No longer available — not included in the order.</p>' : ''}
                            <div class="row">${i.unavailable ? '' : stepper(i.productId, i.qty)}
                                <button class="link-btn" data-later="${i.productId}">Save for later</button>
                                <button class="link-btn danger" data-remove="${i.productId}">Remove</button></div></div>
                        <strong class="line-total">${i.price && !i.unavailable ? PMS.price(i.price * i.qty) : ''}</strong></article>`).join('')}</div>
                    ${user && PMS.db.upgraded ? `<div class="panel"><div class="block-head"><h3>Delivery address</h3><button class="btn btn-outline btn-sm" data-addr-new>${icon('plus')} Add</button></div>
                        ${addresses.map(a => `<label class="check address"><input type="radio" name="addr" value="${a.id}" ${a.id === chosen ? 'checked' : ''}><span><strong>${esc(a.label)}</strong> — ${esc(addressText(a))}</span><button type="button" class="link-btn" data-addr-edit="${a.id}">Edit</button></label>`).join('') || '<p class="muted">No saved address. Optional — you can also arrange pickup.</p>'}
                        <label class="field"><span>Note for the store (optional)</span><textarea class="input" id="note" rows="2">${esc(note)}</textarea></label></div>` : ''}
                </section>
                <aside class="panel summary"><h3>Order summary</h3>
                    <div class="sum-row"><span>Items</span><span>${count}</span></div>
                    ${ok.some(i => !i.price) ? `<div class="sum-row muted"><span>Price on request</span><span>${ok.filter(i => !i.price).length}</span></div>` : ''}
                    <div class="sum-row total"><span>Estimated total</span><span>${PMS.price(total) || 'To be quoted'}</span></div>
                    <button class="btn btn-accent btn-lg btn-block" data-place ${ok.length ? '' : 'disabled'}>${user ? 'Place order' : 'Sign in to order'}</button>
                    <button class="btn btn-whatsapp btn-block" data-wa ${ok.length ? '' : 'disabled'}>${icon('chat')} Send as enquiry</button>
                </aside></div>`;
        }

        async function reloadAddresses() {
            addresses = await PMS.db.addresses();
            if (!addresses.some(a => a.id === chosen)) chosen = (addresses.find(a => a.is_default) || addresses[0])?.id;
            draw();
        }

        async function place(btn) {
            const items = PMS.cart.items().filter(i => !i.unavailable);
            const total = items.reduce((s, i) => s + (i.price || 0) * i.qty, 0);
            const profile = PMS.localProfile() || {};
            const address = addresses.find(a => a.id === chosen) || null;
            btn.disabled = true;
            btn.textContent = 'Placing…';
            try {
                const order = await PMS.db.createOrder({
                    user_id: user.id, customer_email: user.email,
                    customer_name: [profile.name, profile.firm_name].filter(Boolean).join(' — '),
                    customer_phone: profile.phone || address?.phone || '',
                    address, note: note.trim(),
                    items: items.map(i => ({ productId: i.productId, name: i.name, price: i.price, qty: i.qty, image: i.image })),
                    total: total || null
                });
                PMS.cart.clear();
                const text = PMS.messageText('New Order ' + PMS.shortId(order.id), order.items, order.total, address ? 'Deliver to: ' + addressText(address) : '');
                el.innerHTML = PMS.empty('check', 'Order placed ' + PMS.shortId(order.id), 'Send it on WhatsApp or email so the store confirms it quickly.',
                    `<div class="row center"><a class="btn btn-whatsapp" target="_blank" rel="noopener" href="${esc(PMS.waUrl(text))}">${icon('chat')} WhatsApp</a>
                     <a class="btn btn-outline" href="${esc(PMS.mailUrl('Order ' + PMS.shortId(order.id), text))}">${icon('mail')} Email</a>
                     <a class="btn btn-primary" href="#/account?tab=orders">View my orders</a></div>`);
            } catch (err) { PMS.fail(err, 'Order failed.'); draw(); }
        }

        // `el.on...` rather than addEventListener: the next page replaces these.
        el.oninput = e => { if (e.target.id === 'note') note = e.target.value; };
        el.onchange = e => {
            if (e.target.dataset.qty) { PMS.cart.setQty(e.target.dataset.qty, Number(e.target.value)); draw(); }
            else if (e.target.name === 'addr') chosen = e.target.value;
        };
        el.onclick = async e => {
            const t = e.target.closest('button');
            if (!t || !alive()) return;
            const d = t.dataset;
            if (d.step) { const it = PMS.cart.items().find(i => i.productId === d.id); PMS.cart.setQty(d.id, it.qty + Number(d.step)); draw(); }
            else if (d.remove) { PMS.cart.remove(d.remove); draw(); }
            else if (d.later) {
                if (!PMS.auth.user) return PMS.toast('Sign in to save items.', 'warning');
                try { await PMS.db.setWishlist(d.later, true); PMS.cart.remove(d.later); PMS.toast('Moved to wishlist.'); draw(); } catch (err) { PMS.fail(err); }
            }
            else if ('clear' in d) { if (await PMS.confirm('Clear cart', 'Remove everything from your cart?', 'Clear')) { PMS.cart.clear(); draw(); } }
            else if ('addrNew' in d) PMS.addressDialog(null, reloadAddresses);
            else if (d.addrEdit) { e.preventDefault(); PMS.addressDialog(addresses.find(a => a.id === d.addrEdit), reloadAddresses); }
            else if ('place' in d) { if (!user) return PMS.auth.signIn(); PMS.ensureDetails('Cart order', () => place(t)); }
            else if ('wa' in d) PMS.ensureDetails('Cart enquiry', () => {
                const items = PMS.cart.items().filter(i => !i.unavailable);
                PMS.sendDialog('Cart Enquiry', items, items.reduce((s, i) => s + (i.price || 0) * i.qty, 0));
            });
        };
        draw();
    };

    // ---------- Account ----------
    const TABS = { orders: 'My orders', wishlist: 'Wishlist', addresses: 'Addresses', reviews: 'My reviews', profile: 'Profile' };

    PMS.views.account = async function (el, params, alive) {
        if (!PMS.auth.user) return signInPrompt(el, 'see your account');
        const tab = TABS[params.tab] ? params.tab : 'orders';
        el.innerHTML = `<div class="container"><h1>My account</h1>
            <nav class="tabs">${Object.entries(TABS).map(([k, v]) => `<a class="tab ${k === tab ? 'active' : ''}" href="#/account?tab=${k}">${v}</a>`).join('')}</nav>
            <div id="pane">${PMS.spinner()}</div></div>`;
        const pane = $('#pane', el);
        const needsUpgrade = ['addresses', 'reviews', 'profile'].includes(tab) && !PMS.db.upgraded;
        if (needsUpgrade) { pane.innerHTML = PMS.empty('settings', 'Not available yet', 'The store database is being upgraded.'); return; }
        try { await panes[tab](pane, () => alive() && pane.isConnected); }
        catch (err) { console.error(err); pane.innerHTML = PMS.empty('box', 'Could not load', 'Check your connection and try again.'); }
    };

    const STATUSES = ['new', 'processing', 'shipped', 'completed', 'cancelled'];
    PMS.STATUSES = STATUSES;

    const panes = {
        async orders(pane, alive) {
            const orders = await PMS.db.myOrders();
            if (!alive()) return;
            let filter = 'all';
            function draw() {
                const list = orders.filter(o => filter === 'all' || (o.status || 'new') === filter);
                pane.innerHTML = `<div class="chips">${['all', ...STATUSES].map(s => `<button class="chip ${s === filter ? 'active' : ''}" data-f="${s}">${s}</button>`).join('')}</div>
                    <div class="list">${list.map(o => {
                        const status = o.status || 'new';
                        const editable = status === 'new' && PMS.db.upgraded;
                        return `<article class="panel">
                            <div class="row between"><div><strong>${PMS.shortId(o.id)}</strong> <small class="muted">${PMS.dateTime(o.created_at)}</small></div><span class="status status-${esc(status)}">${esc(status)}</span></div>
                            ${(o.items || []).map(i => `<div class="line compact">${thumb(i.image)}<span class="line-main">${esc(i.name)} × ${Number(i.qty)}</span><span>${i.price ? PMS.price(i.price * i.qty) : 'To be quoted'}</span></div>`).join('')}
                            ${o.address ? `<p class="muted">${icon('pin')} ${esc(addressText(o.address))}</p>` : ''}
                            ${o.note ? `<p class="muted">Your note: ${esc(o.note)}</p>` : ''}
                            ${o.store_message ? `<p class="notice">Store: ${esc(o.store_message)}</p>` : ''}
                            <div class="row between"><strong>${o.total ? 'Total ' + PMS.price(o.total) : ''}</strong><span class="row">
                                ${editable ? `<button class="btn btn-outline btn-sm" data-edit="${o.id}">${icon('edit')} Change</button><button class="btn btn-ghost btn-sm danger" data-cancel="${o.id}">Cancel order</button>` : ''}
                                <button class="btn btn-outline btn-sm" data-again="${o.id}">Order again</button></span></div></article>`;
                    }).join('') || PMS.empty('box', 'No orders here')}</div>`;
            }
            pane.onclick = async e => {
                const t = e.target.closest('button');
                if (!t) return;
                const d = t.dataset;
                const order = orders.find(o => o.id === (d.edit || d.cancel || d.again));
                try {
                    if (d.f) { filter = d.f; draw(); }
                    else if (d.edit) editOrder(order, saved => { Object.assign(order, saved); draw(); });
                    else if (d.cancel) {
                        if (await PMS.confirm('Cancel order', 'Cancel order ' + PMS.shortId(order.id) + '?', 'Cancel order')) {
                            Object.assign(order, await PMS.db.updateOrder(order.id, { status: 'cancelled' }));
                            PMS.toast('Order cancelled.', 'info'); draw();
                        }
                    } else if (d.again) {
                        const products = await PMS.db.shopProducts();
                        let added = 0;
                        order.items.forEach(i => { const p = products.find(x => x.id === i.productId); if (p?.in_stock) { PMS.cart.add(p, i.qty); added++; } });
                        if (added) PMS.go('cart'); else PMS.toast('These items are no longer available.', 'warning');
                    }
                } catch (err) { PMS.fail(err, 'Could not update the order. It may already be processing.'); }
            };
            draw();
        },

        async wishlist(pane, alive) {
            const products = await PMS.db.shopProducts();
            if (!alive()) return;
            function draw() {
                const items = products.filter(p => PMS.db.wishlist.has(p.id));
                pane.innerHTML = items.length ? `<div class="row between"><span class="muted">${items.length} saved</span><span class="row">
                        <button class="btn btn-outline btn-sm" data-all>${icon('cart')} Add all to cart</button>
                        <button class="btn btn-whatsapp btn-sm" data-share>${icon('chat')} Send to store</button></span></div>
                    <div class="product-grid">${items.map(PMS.card).join('')}</div>`
                    : PMS.empty('heart', 'Your wishlist is empty', 'Tap the heart on any product.', '<a class="btn btn-primary" href="#/store">Browse products</a>');
            }
            pane.onclick = e => {
                const items = products.filter(p => PMS.db.wishlist.has(p.id));
                if (e.target.closest('[data-all]')) items.filter(p => p.in_stock && p.price).forEach(p => PMS.cart.add(p));
                else if (e.target.closest('[data-share]')) PMS.ensureDetails('Wishlist share', () => PMS.sendDialog('Wishlist Enquiry', items.map(p => ({ name: p.name, price: p.price, qty: 1 })), 0));
            };
            PMS.onWishlist = () => { if (alive()) draw(); };
            draw();
        },

        async addresses(pane, alive) {
            async function draw() {
                const list = await PMS.db.addresses();
                if (!alive()) return;
                pane.innerHTML = `<button class="btn btn-primary" data-new>${icon('plus')} Add address</button>
                    <div class="card-list">${list.map(a => `<article class="panel"><strong>${esc(a.label)}</strong> ${a.is_default ? '<span class="status status-completed">default</span>' : ''}
                        <p>${esc(addressText(a))}</p><div class="row"><button class="btn btn-outline btn-sm" data-edit="${a.id}">Edit</button>
                        <button class="btn btn-ghost btn-sm danger" data-del="${a.id}">Delete</button></div></article>`).join('')}</div>`;
                pane.onclick = async e => {
                    const t = e.target.closest('button');
                    if (!t) return;
                    try {
                        if ('new' in t.dataset) PMS.addressDialog(null, draw);
                        else if (t.dataset.edit) PMS.addressDialog(list.find(a => a.id === t.dataset.edit), draw);
                        else if (t.dataset.del && await PMS.confirm('Delete address', 'Delete this address?')) { await PMS.db.deleteAddress(t.dataset.del); draw(); }
                    } catch (err) { PMS.fail(err); }
                };
            }
            await draw();
        },

        async reviews(pane, alive) {
            const products = await PMS.db.products();
            async function draw() {
                const list = await PMS.db.myReviews();
                if (!alive()) return;
                pane.innerHTML = list.length ? `<div class="list">${list.map(r => {
                    const p = products.find(x => x.id === r.product_id);
                    return `<article class="panel"><a class="card-title" href="${esc(PMS.link('product', { id: r.product_id }))}">${esc(p?.name || 'Product')}</a>
                        <div class="row"><span class="rating-pill">${r.rating} ${icon('star', 'fill')}</span><strong>${esc(r.title)}</strong></div><p class="pre">${esc(r.body)}</p>
                        <div class="row"><button class="btn btn-outline btn-sm" data-edit="${r.id}">Edit</button><button class="btn btn-ghost btn-sm danger" data-del="${r.id}">Delete</button></div></article>`;
                }).join('')}</div>` : PMS.empty('star', 'No reviews yet', 'Open a product to review it.');
                pane.onclick = async e => {
                    const t = e.target.closest('button');
                    if (!t) return;
                    try {
                        if (t.dataset.edit) { const r = list.find(x => x.id === t.dataset.edit); PMS.reviewDialog({ id: r.product_id }, r, draw); }
                        else if (t.dataset.del && await PMS.confirm('Delete review', 'Delete this review?')) { await PMS.db.deleteReview(t.dataset.del); draw(); }
                    } catch (err) { PMS.fail(err); }
                };
            }
            await draw();
        },

        async profile(pane, alive) {
            const profile = (await PMS.db.getProfile()) || PMS.localProfile() || {};
            if (!alive()) return;
            const fields = PMS.profileFields(profile);
            pane.innerHTML = `<form class="panel form-grid narrow-form">
                ${fields.map(f => `<label class="field"><span>${f.label}</span>${f.type === 'select'
                    ? `<select class="input" name="${f.name}">${f.options.map(o => `<option ${o === f.value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
                    : `<input class="input" name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value || '')}" ${f.required ? 'required' : ''}>`}</label>`).join('')}
                <label class="field"><span>Email (from Google)</span><input class="input" value="${esc(PMS.auth.user.email)}" disabled></label>
                <div class="form-actions full"><button class="btn btn-primary">Save profile</button></div></form>`;
            const form = $('form', pane);
            form.onsubmit = async e => {
                e.preventDefault();
                const data = Object.fromEntries(fields.map(f => [f.name, form.elements[f.name].value.trim()]));
                try { await PMS.db.saveProfile(data); PMS.saveLocalProfile(data); PMS.toast('Profile saved.'); }
                catch (err) { PMS.fail(err); }
            };
        }
    };

    // Customer changes to a still-new order: quantities, removals and the note.
    function editOrder(order, done) {
        let items = order.items.map(i => ({ ...i }));
        const m = PMS.modal({
            title: 'Change order ' + PMS.shortId(order.id),
            body: '<div id="eo"></div><label class="field"><span>Note for the store</span><textarea class="input" id="eo-note" rows="2"></textarea></label>',
            footer: '<button class="btn btn-ghost" data-close>Close</button><button class="btn btn-primary" data-save>Save changes</button>'
        });
        $('#eo-note', m.el).value = order.note || '';
        const draw = () => $('#eo', m.el).innerHTML = items.map(i => `<div class="line compact">${thumb(i.image)}<span class="line-main">${esc(i.name)}</span>${stepper(i.productId, i.qty)}
            <button class="icon-btn danger" data-rm="${esc(i.productId)}" aria-label="Remove" ${items.length === 1 ? 'disabled' : ''}>${icon('trash')}</button></div>`).join('');
        const find = id => items.find(i => i.productId === id);
        m.el.addEventListener('change', e => { if (e.target.dataset.qty) { find(e.target.dataset.qty).qty = Math.max(1, Math.min(9999, parseInt(e.target.value, 10) || 1)); draw(); } });
        m.el.addEventListener('click', async e => {
            const t = e.target.closest('button');
            if (!t) return;
            if (t.dataset.step) { const it = find(t.dataset.id); it.qty = Math.max(1, Math.min(9999, it.qty + Number(t.dataset.step))); draw(); }
            else if (t.dataset.rm) { items = items.filter(i => i.productId !== t.dataset.rm); draw(); }
            else if ('save' in t.dataset) {
                t.disabled = true;
                try {
                    const total = items.reduce((s, i) => s + (i.price || 0) * i.qty, 0);
                    done(await PMS.db.updateOrder(order.id, { items, total: total || null, note: $('#eo-note', m.el).value.trim() }));
                    m.close();
                    PMS.toast('Order updated.');
                } catch (err) { PMS.fail(err, 'Could not update. The store may already be processing it.'); t.disabled = false; }
            }
        });
        draw();
    }

    window.addEventListener('pms:wishlist', () => PMS.onWishlist?.());

})(PMS);
