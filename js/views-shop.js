// ===== Shop views: home, listing with filters, product, pay =====
(function (PMS) {
    const { esc, $, $$, icon } = PMS;
    const PAGE = 24;

    const link = (path, params) => {
        const q = new URLSearchParams(params || {}).toString();
        return '#/' + path + (q ? '?' + q : '');
    };
    PMS.link = link;

    // ---------- Product card ----------
    const card = PMS.card = p => {
        const price = PMS.price(p.price), off = PMS.discount(p.price, p.mrp), saved = PMS.db.wishlist.has(p.id);
        const href = esc(link('product', { id: p.id }));
        return `<article class="card product-card ${p.in_stock ? '' : 'is-out'}">
            <a class="thumb" href="${href}">
                ${p.images[0] ? `<img src="${esc(PMS.img(p.images[0], 500))}" alt="${esc(p.name)}" loading="lazy" decoding="async">` : `<span class="no-img">${icon('box', 'xl')}</span>`}
                ${!p.in_stock ? '<span class="tag tag-out">Out of stock</span>' : off ? `<span class="tag tag-off">${off}% off</span>` : ''}
                ${p.videos.length ? `<span class="tag tag-video">${icon('play')} Video</span>` : ''}
            </a>
            <button class="wish ${saved ? 'on' : ''}" data-act="wish" data-id="${p.id}" aria-pressed="${saved}" aria-label="Save to wishlist">${icon('heart')}</button>
            <div class="card-body">
                <span class="eyebrow">${esc(p.brand || p.category || '')}</span>
                <a class="card-title" href="${href}">${esc(p.name)}</a>
                ${PMS.stars(p.rating_avg, p.rating_count)}
                <div class="price-row">${price ? `<strong>${price}</strong>${off ? `<s>${PMS.price(p.mrp)}</s><em>${off}% off</em>` : ''}` : '<span class="price-ask">Price on request</span>'}</div>
                <button class="btn ${price ? 'btn-accent' : 'btn-outline'} btn-block" data-act="${price ? 'add' : 'enquire'}" data-id="${p.id}" ${p.in_stock ? '' : 'disabled'}>
                    ${!p.in_stock ? 'Out of stock' : price ? icon('cart') + ' Add to cart' : icon('chat') + ' Enquire'}</button>
            </div></article>`;
    };

    PMS.toggleWish = async function (id) {
        if (!PMS.auth.user) { PMS.toast('Sign in to save items.', 'warning'); return; }
        const on = !PMS.db.wishlist.has(id);
        try {
            await PMS.db.setWishlist(id, on);
            $$(`[data-act="wish"][data-id="${id}"]`).forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
            PMS.toast(on ? 'Saved to wishlist.' : 'Removed from wishlist.', on ? 'success' : 'info');
            window.dispatchEvent(new Event('pms:wishlist'));
        } catch (err) { PMS.fail(err); }
    };

    PMS.enquire = function (p, qty) {
        PMS.ensureDetails('Enquiry: ' + p.name, () => PMS.sendDialog('Product Enquiry', [{ name: p.name, price: p.price, qty: qty || 1 }], 0));
    };

    // One delegated handler for card buttons on every page.
    document.addEventListener('click', async e => {
        const b = e.target.closest('[data-act="wish"],[data-act="add"],[data-act="enquire"]');
        if (!b) return;
        e.preventDefault();
        if (b.dataset.act === 'wish') return PMS.toggleWish(b.dataset.id);
        const p = await PMS.db.product(b.dataset.id);
        if (!p) return PMS.toast('Product not found.', 'error');
        if (b.dataset.act === 'add') PMS.cart.add(p); else PMS.enquire(p);
    });

    // ---------- Home ----------
    PMS.views.home = async function (el, params, alive) {
        el.innerHTML = `<div class="container">${PMS.skeletons(8)}</div>`;
        const [products, categories] = await Promise.all([PMS.db.shopProducts(), PMS.db.categories().catch(() => [])]);
        if (!alive()) return;

        const rail = (title, list, query) => !list.length ? '' : `<section class="block">
            <div class="block-head"><h2>${title}</h2><a class="btn btn-outline btn-sm" href="${esc(link('store', query))}">View all</a></div>
            <div class="rail">${list.map(card).join('')}</div></section>`;
        const deals = products.filter(p => p.in_stock && PMS.discount(p.price, p.mrp)).sort((a, b) => PMS.discount(b.price, b.mrp) - PMS.discount(a.price, a.mrp));
        const tiles = categories.map(c => {
            const inCat = products.filter(p => p.category === c.name);
            const img = inCat.find(p => p.images[0])?.images[0];
            return inCat.length ? `<a class="cat-tile" href="${esc(link('store', { cat: c.name }))}">
                <span class="cat-img">${img ? `<img src="${esc(PMS.img(img, 300))}" alt="" loading="lazy">` : icon('box', 'xl')}</span>
                <strong>${esc(c.name)}</strong><small>${inCat.length} item${inCat.length > 1 ? 's' : ''}</small></a>` : '';
        }).join('');
        const S = PMS.STORE;

        el.innerHTML = `<div class="container">
            <section class="hero">
                <div><h1>${esc(S.name)}</h1><p>Quality tools and machinery — INGCO, welding machines, grinders, cutting wheels and power tools.</p>
                <div class="row"><a class="btn btn-accent btn-lg" href="#/store">Shop all products</a>
                <button class="btn btn-light btn-lg" id="hero-wa">${icon('chat')} WhatsApp us</button></div></div>
                <img src="img/logo.png" alt="" class="hero-logo">
            </section>
            ${tiles ? `<section class="block"><div class="block-head"><h2>Shop by category</h2></div><div class="cat-tiles">${tiles}</div></section>` : ''}
            ${rail('Best deals', deals.slice(0, 12), { sort: 'discount' })}
            ${rail('New arrivals', products.slice().sort((a, b) => !!b.in_stock - !!a.in_stock).slice(0, 12), { sort: 'newest' })}
            ${rail('With product videos', products.filter(p => p.videos.length).slice(0, 12), { video: '1' })}
            ${!products.length ? PMS.empty('box', 'No products yet') : ''}
            <section class="block about" id="about">
                <div class="panel"><h2>About us</h2><p class="muted">Prakash Machinery Store is your trusted partner for quality tools and machinery in Nagaur, Rajasthan.</p>
                    <ul class="contact">
                        <li>${icon('pin')}<span>${esc(S.address)}</span></li>
                        <li>${icon('phone')}<a href="tel:${S.phone}">${S.phone}</a></li>
                        <li>${icon('mail')}<a href="mailto:${S.ordersEmail}">${S.ordersEmail}</a></li>
                        <li>${icon('clock')}<span>${esc(S.hours)}</span></li>
                    </ul></div>
                <div class="panel"><iframe class="map" src="${esc(S.mapUrl)}" loading="lazy" title="Store location" allowfullscreen></iframe></div>
            </section></div>`;
        $('#hero-wa', el).onclick = () => PMS.ensureDetails('Contact us', () => PMS.sendDialog('Contact Enquiry', [], 0));
    };

    // ---------- Store listing with filters ----------
    const SORTS = { relevance: 'Relevance', newest: 'Newest first', 'price-low': 'Price: low to high', 'price-high': 'Price: high to low', discount: 'Biggest discount', rating: 'Customer rating', name: 'Name A–Z' };
    const LIST_KEYS = ['cat', 'brand'];

    function readFilters(params) {
        const list = k => params[k] ? String(params[k]).split('|') : [];
        return {
            q: params.q || '', cat: list('cat'), brand: list('brand'),
            min: params.min || '', max: params.max || '',
            off: Number(params.off || 0), stars: Number(params.stars || 0),
            stock: params.stock === '1', video: params.video === '1',
            sort: SORTS[params.sort] ? params.sort : (params.q ? 'relevance' : 'newest')
        };
    }
    function toParams(f) {
        const out = {};
        for (const [k, v] of Object.entries(f)) {
            if (LIST_KEYS.includes(k)) { if (v.length) out[k] = v.join('|'); }
            else if (k === 'sort') { if (v !== (f.q ? 'relevance' : 'newest')) out.sort = v; }
            else if (v === true) out[k] = '1';
            else if (v) out[k] = String(v);
        }
        return out;
    }

    function score(p, words) {
        const name = p.name.toLowerCase(), brand = (p.brand || '').toLowerCase(), cat = (p.category || '').toLowerCase();
        const rest = ((p.description || '') + ' ' + Object.entries(p.specifications).join(' ')).toLowerCase();
        let total = 0;
        for (const w of words) {
            const s = name.includes(w) ? 8 : brand.includes(w) ? 5 : cat.includes(w) ? 4 : rest.includes(w) ? 1 : 0;
            if (!s) return 0; // every word must match somewhere
            total += s;
        }
        return total;
    }
    PMS.search = (products, q) => {
        const words = q.toLowerCase().split(/\s+/).filter(Boolean);
        if (!words.length) return products;
        return products.map(p => [score(p, words), p]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    };

    // `skip` leaves one group out, so its counts show what picking another value would give.
    function applyFilters(products, f, skip) {
        return PMS.search(products, f.q).filter(p =>
            (skip === 'cat' || !f.cat.length || f.cat.includes(p.category)) &&
            (skip === 'brand' || !f.brand.length || f.brand.includes(p.brand)) &&
            (!f.min || (p.price != null && p.price >= Number(f.min))) &&
            (!f.max || (p.price != null && p.price <= Number(f.max))) &&
            (!f.off || PMS.discount(p.price, p.mrp) >= f.off) &&
            (!f.stars || (p.rating_count && p.rating_avg >= f.stars)) &&
            (!f.stock || p.in_stock) &&
            (!f.video || p.videos.length));
    }
    function sortList(list, sort) {
        const by = {
            newest: (a, b) => String(b.created_at).localeCompare(String(a.created_at)),
            'price-low': (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
            'price-high': (a, b) => (b.price ?? -1) - (a.price ?? -1),
            discount: (a, b) => PMS.discount(b.price, b.mrp) - PMS.discount(a.price, a.mrp),
            rating: (a, b) => b.rating_avg - a.rating_avg || b.rating_count - a.rating_count,
            name: (a, b) => a.name.localeCompare(b.name)
        }[sort];
        const sorted = by ? list.slice().sort(by) : list.slice();
        return sorted.sort((a, b) => !!b.in_stock - !!a.in_stock); // sold-out items last
    }

    PMS.views.store = async function (el, params, alive) {
        el.innerHTML = `<div class="container">${PMS.skeletons(8)}</div>`;
        const [products, categories] = await Promise.all([PMS.db.shopProducts(), PMS.db.categories().catch(() => [])]);
        if (!alive()) return;
        const f = readFilters(params);
        let shown = PAGE;

        el.innerHTML = `<div class="container store">
            <aside class="filters" id="filters">
                <div class="filters-head"><h3>Filters</h3><button class="link-btn" data-clear>Clear all</button><button class="icon-btn only-mobile" data-sheet aria-label="Close filters">${icon('close')}</button></div>
                <div id="filter-body"></div>
                <div class="filters-foot only-mobile"><button class="btn btn-accent btn-block" data-sheet id="show-results"></button></div>
            </aside>
            <div class="scrim" data-sheet></div>
            <section class="results">
                <div class="results-bar">
                    <div><h1 id="res-title"></h1><span class="muted" id="res-count"></span></div>
                    <div class="row">
                        <button class="btn btn-outline only-mobile" data-sheet>${icon('filter')} Filters</button>
                        <select class="input" id="sort" aria-label="Sort by">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
                    </div>
                </div>
                <div class="chips" id="chips"></div>
                <div class="product-grid" id="grid"></div>
                <div class="center" id="more"></div>
            </section></div>`;

        const options = (key, values) => {
            const base = applyFilters(products, f, key);
            const prop = key === 'cat' ? 'category' : 'brand';
            return values.map(v => {
                const n = base.filter(p => p[prop] === v).length, on = f[key].includes(v);
                return (n || on) ? `<label class="check"><input type="checkbox" data-list="${key}" value="${esc(v)}" ${on ? 'checked' : ''}><span>${esc(v)}</span><small>${n}</small></label>` : '';
            }).join('');
        };
        const group = (title, body, open) => body ? `<details class="fgroup" data-g="${title}" ${open ? 'open' : ''}><summary>${title}</summary><div class="fgroup-body">${body}</div></details>` : '';
        const radios = (key, list) => list.map(([v, label]) => `<label class="check"><input type="radio" name="f-${key}" data-num="${key}" value="${v}" ${f[key] === v ? 'checked' : ''}><span>${label}</span></label>`).join('');

        function drawFilters() {
            const openState = Object.fromEntries($$('.fgroup', el).map(d => [d.dataset.g, d.open]));
            const isOpen = (name, dflt) => openState[name] ?? dflt;
            const catNames = [...new Set([...categories.map(c => c.name), ...products.map(p => p.category).filter(Boolean)])];
            const brands = [...new Set(products.map(p => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b));
            $('#filter-body', el).innerHTML =
                group('Category', options('cat', catNames), isOpen('Category', true)) +
                group('Price', `<div class="range"><input class="input" type="number" min="0" placeholder="Min ₹" data-range="min" value="${esc(f.min)}"><span>to</span><input class="input" type="number" min="0" placeholder="Max ₹" data-range="max" value="${esc(f.max)}"></div>`, isOpen('Price', true)) +
                group('Brand', options('brand', brands), isOpen('Brand', f.brand.length > 0)) +
                group('Discount', radios('off', [[0, 'Any'], [10, '10% or more'], [25, '25% or more'], [50, '50% or more']]), isOpen('Discount', f.off > 0)) +
                (products.some(p => p.rating_count) ? group('Customer rating', radios('stars', [[0, 'Any'], [4, '4★ and above'], [3, '3★ and above']]), isOpen('Customer rating', true)) : '') +
                group('Availability & media', `<label class="check"><input type="checkbox" data-bool="stock" ${f.stock ? 'checked' : ''}><span>In stock only</span></label>
                    <label class="check"><input type="checkbox" data-bool="video" ${f.video ? 'checked' : ''}><span>Has video</span></label>`, isOpen('Availability & media', true));
        }

        function chips() {
            const c = [];
            if (f.q) c.push(['q', '', `“${f.q}”`]);
            f.cat.forEach(v => c.push(['cat', v, v]));
            f.brand.forEach(v => c.push(['brand', v, v]));
            if (f.min) c.push(['min', '', 'From ₹' + f.min]);
            if (f.max) c.push(['max', '', 'Up to ₹' + f.max]);
            if (f.off) c.push(['off', '', f.off + '%+ off']);
            if (f.stars) c.push(['stars', '', f.stars + '★ & up']);
            if (f.stock) c.push(['stock', '', 'In stock']);
            if (f.video) c.push(['video', '', 'Has video']);
            $('#chips', el).innerHTML = c.map(([k, v, label]) => `<button class="chip" data-chip="${k}" data-v="${esc(v)}">${esc(label)} ${icon('close')}</button>`).join('');
        }

        function drawResults() {
            const list = sortList(applyFilters(products, f), f.sort);
            $('#res-title', el).textContent = f.q ? `Results for “${f.q}”` : f.cat.length === 1 ? f.cat[0] : 'All products';
            $('#res-count', el).textContent = `${list.length} product${list.length === 1 ? '' : 's'}`;
            $('#show-results', el).textContent = `Show ${list.length} result${list.length === 1 ? '' : 's'}`;
            $('#sort', el).value = f.sort;
            $('#grid', el).innerHTML = list.slice(0, shown).map(card).join('');
            $('#more', el).innerHTML = !list.length ? PMS.empty('search', 'No products found', 'Try removing a filter.', '<button class="btn btn-primary" data-clear>Clear filters</button>')
                : list.length > shown ? `<button class="btn btn-outline" data-more>Load more (${list.length - shown} left)</button>` : '';
        }

        // Filters live in the address bar, so Back and shared links keep them.
        function update() {
            shown = PAGE;
            history.replaceState(null, '', link('store', toParams(f)));
            drawFilters(); chips(); drawResults();
        }

        const root = $('.store', el);
        root.addEventListener('change', e => {
            const t = e.target;
            if (t.dataset.list) { const set = new Set(f[t.dataset.list]); set[t.checked ? 'add' : 'delete'](t.value); f[t.dataset.list] = [...set]; }
            else if (t.dataset.bool) f[t.dataset.bool] = t.checked;
            else if (t.dataset.num) f[t.dataset.num] = Number(t.value);
            else if (t.dataset.range) f[t.dataset.range] = t.value;
            else if (t.id === 'sort') f.sort = t.value;
            else return;
            update();
        });
        root.addEventListener('click', e => {
            const chip = e.target.closest('[data-chip]');
            if (chip) {
                const k = chip.dataset.chip;
                if (LIST_KEYS.includes(k)) f[k] = f[k].filter(v => v !== chip.dataset.v);
                else f[k] = typeof f[k] === 'boolean' ? false : typeof f[k] === 'number' ? 0 : '';
                if (k === 'q') { f.sort = 'newest'; $('#search').value = ''; }
                update();
            } else if (e.target.closest('[data-clear]')) {
                Object.assign(f, readFilters({}));
                $('#search').value = '';
                update();
            } else if (e.target.closest('[data-more]')) { shown += PAGE; drawResults(); }
            else if (e.target.closest('[data-sheet]')) document.body.classList.toggle('sheet-open');
        });

        $('#search').value = f.q;
        drawFilters(); chips(); drawResults();
    };

    // One photo or video, as shown on the product page and in the viewer.
    const mediaSlide = (m, title, imgClass) => m.type === 'img'
        ? `<img src="${esc(m.src)}" alt="${esc(title)}" class="${imgClass}" draggable="false">`
        : `<button type="button" class="video-poster" aria-label="Play video"><img src="${esc(PMS.drive.thumbUrl(m.id, 1000))}" alt="" draggable="false"><span class="play-badge">${icon('play')}</span><span class="video-title">${esc(m.title || 'Product video')}</span></button>`;
    const videoPlayer = (m, title) => `<iframe src="${esc(PMS.drive.embedUrl(m.id))}" title="${esc(m.title || title)}" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    const mediaThumb = (m, i, attr) => `<button type="button" class="gthumb" ${attr}="${i}" aria-label="${m.type === 'video' ? 'Video' : 'Image'} ${i + 1}">
        <img src="${esc(m.type === 'img' ? PMS.img(m.src, 160) : PMS.drive.thumbUrl(m.id, 160))}" alt="" loading="lazy">${m.type === 'video' ? icon('play', 'on-thumb') : ''}</button>`;

    // Full-size viewer: arrow buttons, keyboard arrows, drag or swipe, mouse wheel, thumbnails.
    function viewMedia(title, media, start, onClose) {
        const many = media.length > 1;
        let at = start, fromX = null, wheelAt = 0;
        const m = PMS.modal({
            title, size: 'xl',
            body: `<div class="viewer">
                <div class="viewer-stage ${many ? 'many' : ''}"><div class="viewer-slide"></div>
                    ${many ? `<button type="button" class="stage-nav prev" data-v="-1" aria-label="Previous">${icon('left')}</button>
                    <button type="button" class="stage-nav next" data-v="1" aria-label="Next">${icon('right')}</button>` : ''}</div>
                ${many ? `<p class="viewer-count muted" aria-live="polite"></p>
                    <div class="viewer-thumbs">${media.map((x, i) => mediaThumb(x, i, 'data-to')).join('')}</div>` : ''}</div>`,
            onClose: () => { document.removeEventListener('keydown', onKey); onClose(at); }
        });
        const slide = $('.viewer-slide', m.el), area = $('.viewer-stage', m.el);

        // Replacing the slide also stops a video that was playing.
        function go(i, play) {
            at = (i + media.length) % media.length;
            const item = media[at];
            slide.innerHTML = play && item.type === 'video' ? videoPlayer(item, title) : mediaSlide(item, title, 'zoomed');
            if (!many) return;
            $('.viewer-count', m.el).textContent = `${at + 1} / ${media.length}`;
            $$('[data-to]', m.el).forEach((t, n) => t.classList.toggle('active', n === at));
            $(`[data-to="${at}"]`, m.el).scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        function onKey(e) {
            if (!m.el.isConnected) return document.removeEventListener('keydown', onKey); // page changed
            const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (step && many) { e.preventDefault(); go(at + step); }
        }
        document.addEventListener('keydown', onKey);

        m.el.addEventListener('click', e => {
            if (e.target.closest('.video-poster')) return go(at, true);
            const b = e.target.closest('[data-v],[data-to]');
            if (b) go(b.dataset.to ? Number(b.dataset.to) : at + Number(b.dataset.v));
        });
        if (many) {
            area.addEventListener('pointerdown', e => { if (!e.target.closest('.stage-nav')) fromX = e.clientX; });
            area.addEventListener('pointermove', e => {
                if (fromX != null && e.buttons && Math.abs(e.clientX - fromX) > 10) area.setPointerCapture(e.pointerId);
            });
            area.addEventListener('pointerup', e => {
                if (fromX != null && Math.abs(e.clientX - fromX) > 40) go(at + (e.clientX < fromX ? 1 : -1));
                fromX = null;
            });
            area.addEventListener('pointercancel', () => { fromX = null; });
            area.addEventListener('wheel', e => {
                e.preventDefault();
                const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
                // One step per gesture: trackpads send a burst of small events.
                if (Math.abs(delta) < 8 || Date.now() - wheelAt < 350) return;
                wheelAt = Date.now();
                go(at + (delta > 0 ? 1 : -1));
            }, { passive: false });
        }
        go(at, true); // a video opened from the page starts loading straight away
    }

    // ---------- Product page ----------
    PMS.views.product = async function (el, params, alive) {
        el.innerHTML = PMS.spinner();
        const p = params.id ? await PMS.db.product(params.id) : null;
        if (!alive()) return;
        if (!p || (!p.is_active && !PMS.auth.isStaff)) { el.innerHTML = PMS.empty('box', 'Product not found', '', '<a class="btn btn-primary" href="#/store">Back to store</a>'); return; }

        const price = PMS.price(p.price), off = PMS.discount(p.price, p.mrp), saved = PMS.db.wishlist.has(p.id);
        const media = [
            ...p.images.map(src => ({ type: 'img', src })),
            ...p.videos.map(v => ({ type: 'video', id: v.id, title: v.title }))
        ];
        const specs = Object.entries(p.specifications);
        const related = (await PMS.db.shopProducts()).filter(x => x.category === p.category && x.id !== p.id).slice(0, 12);
        if (!alive()) return;

        el.innerHTML = `<div class="container">
            <nav class="crumbs"><a href="#/">Home</a> ${icon('right')} <a href="#/store">Store</a>
                ${p.category ? `${icon('right')} <a href="${esc(link('store', { cat: p.category }))}">${esc(p.category)}</a>` : ''}</nav>
            ${!p.is_active ? '<div class="notice">Hidden from customers. Only staff can see this page.</div>' : ''}
            <div class="pdp">
                <div class="gallery">
                    <div class="thumbs" id="thumbs">${media.map((x, i) => mediaThumb(x, i, 'data-i')).join('')}</div>
                    <div class="stage-wrap"><div class="stage" id="stage"></div>
                        ${media.length > 1 ? `<button class="stage-nav prev" data-step="-1" aria-label="Previous">${icon('left')}</button><button class="stage-nav next" data-step="1" aria-label="Next">${icon('right')}</button>` : ''}
                    </div>
                </div>
                <div class="pdp-info">
                    <span class="eyebrow">${esc(p.brand || p.category || '')}</span>
                    <h1>${esc(p.name)}</h1>
                    ${PMS.stars(p.rating_avg, p.rating_count)}
                    <div class="price-row lg">${price ? `<strong>${price}</strong>${off ? `<s>${PMS.price(p.mrp)}</s><em>${off}% off</em>` : ''}` : '<span class="price-ask">Price on request</span>'}</div>
                    <p class="stock ${p.in_stock ? 'in' : 'out'}">${p.in_stock ? 'In stock' : 'Out of stock'}</p>
                    <div class="buybox">
                        ${price && p.in_stock ? `<label class="qty-label">Qty <input class="input qty-input" id="qty" type="number" min="1" max="9999" value="1"></label>
                            <button class="btn btn-accent btn-lg" id="d-add">${icon('cart')} Add to cart</button>
                            <button class="btn btn-primary btn-lg" id="d-buy">Buy now</button>` : ''}
                        <button class="btn btn-whatsapp btn-lg" id="d-ask">${icon('chat')} Enquire</button>
                        <button class="wish inline ${saved ? 'on' : ''}" data-act="wish" data-id="${p.id}" aria-pressed="${saved}" aria-label="Save to wishlist">${icon('heart')}</button>
                    </div>
                    ${PMS.auth.isStaff ? `<button class="btn btn-outline btn-sm" id="d-edit">${icon('edit')} Edit product</button>` : ''}
                    ${p.description ? `<h3>Description</h3><p class="pre">${esc(p.description)}</p>` : ''}
                    ${specs.length ? `<h3>Specifications</h3><table class="specs">${specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>` : ''}
                    ${p.return_policy_days ? `<h3>Return policy</h3><p>${Number(p.return_policy_days)} days return available.</p>` : ''}
                    ${p.terms_conditions ? `<h3>Terms & conditions</h3><p class="pre">${esc(p.terms_conditions)}</p>` : ''}
                </div>
            </div>
            <section class="block panel" id="reviews" hidden></section>
            ${related.length ? `<section class="block"><div class="block-head"><h2>Similar products</h2></div><div class="rail">${related.map(card).join('')}</div></section>` : ''}
        </div>`;

        // ----- gallery: the video player loads only in the viewer, when asked for -----
        let at = 0;
        const stage = $('#stage', el);
        function show(i) {
            if (!media.length) { stage.innerHTML = `<span class="no-img">${icon('box', 'xl')}</span>`; return; }
            at = (i + media.length) % media.length;
            stage.innerHTML = mediaSlide(media[at], p.name, 'zoomable');
            $$('#thumbs .gthumb', el).forEach((t, n) => t.classList.toggle('active', n === at));
        }
        show(0);
        $('#thumbs', el).onclick = e => { const t = e.target.closest('[data-i]'); if (t) show(Number(t.dataset.i)); };
        $$('[data-step]', el).forEach(b => b.onclick = () => show(at + Number(b.dataset.step)));
        let startX = null;
        stage.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, { passive: true });
        stage.addEventListener('touchend', e => {
            const dx = e.changedTouches[0].clientX - startX;
            if (startX != null && Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
            startX = null;
        });
        stage.addEventListener('click', e => {
            if (e.target.closest('.zoomable, .video-poster')) viewMedia(p.name, media, at, show);
        });

        const qty = () => Math.max(1, Math.min(9999, parseInt($('#qty', el)?.value, 10) || 1));
        $('#d-add', el)?.addEventListener('click', () => PMS.cart.add(p, qty()));
        $('#d-buy', el)?.addEventListener('click', () => { PMS.cart.add(p, qty()); PMS.go('cart'); });
        $('#d-ask', el).onclick = () => PMS.enquire(p, qty());
        $('#d-edit', el)?.addEventListener('click', () => PMS.editProduct(p, () => PMS.reload()));

        if (PMS.db.upgraded) drawReviews($('#reviews', el), p, alive);
    };

    PMS.reviewDialog = function (product, review, done) {
        PMS.formDialog({
            title: review ? 'Edit your review' : 'Write a review', submit: review ? 'Update' : 'Publish',
            fields: [
                { name: 'rating', label: 'Rating (stars)', type: 'select', options: ['5', '4', '3', '2', '1'], value: String(review?.rating || 5) },
                { name: 'title', label: 'Headline', value: review?.title, full: true },
                { name: 'body', label: 'Your review', type: 'textarea', value: review?.body, full: true }
            ],
            onSubmit: async d => {
                await PMS.db.saveReview({
                    product_id: product.id, rating: Number(d.rating), title: d.title, body: d.body,
                    author_name: review?.author_name || PMS.auth.user.user_metadata.full_name || 'Customer'
                }, review?.id);
                PMS.toast('Review saved.');
                done();
            }
        });
    };

    async function drawReviews(box, p, alive) {
        let list;
        try { list = await PMS.db.reviews(p.id); } catch (e) { return; }
        if (!alive()) return;
        const uid = PMS.auth.user?.id;
        const mine = list.find(r => r.user_id === uid);
        const visible = list.filter(r => !r.hidden);
        const avg = visible.length ? visible.reduce((s, r) => s + r.rating, 0) / visible.length : 0;
        box.hidden = false;
        box.innerHTML = `<div class="block-head"><h2>Ratings & reviews</h2>
            ${!uid ? '<button class="btn btn-outline btn-sm" data-signin>Sign in to review</button>' : mine ? '' : '<button class="btn btn-primary btn-sm" data-new>Write a review</button>'}</div>
            ${visible.length ? `<p>${PMS.stars(avg, visible.length)}</p>` : '<p class="muted">No reviews yet.</p>'}
            ${list.map(r => `<article class="review ${r.hidden ? 'is-hidden' : ''}">
                <div class="row"><span class="rating-pill">${r.rating} ${icon('star', 'fill')}</span><strong>${esc(r.title)}</strong>${r.hidden ? '<span class="status status-cancelled">hidden</span>' : ''}</div>
                <p class="pre">${esc(r.body)}</p>
                <div class="row between"><small class="muted">${esc(r.author_name)} · ${PMS.date(r.created_at)}</small>
                <span class="row">${r.user_id === uid ? `<button class="link-btn" data-edit="${r.id}">Edit</button>` : ''}
                ${PMS.auth.isStaff ? `<button class="link-btn" data-hide="${r.id}">${r.hidden ? 'Show' : 'Hide'}</button>` : ''}
                ${r.user_id === uid || PMS.auth.isStaff ? `<button class="link-btn danger" data-del="${r.id}">Delete</button>` : ''}</span></div></article>`).join('')}`;
        const again = () => PMS.reload();
        box.onclick = async e => {
            const t = e.target.closest('button');
            if (!t) return;
            try {
                if ('signin' in t.dataset) PMS.auth.signIn();
                else if ('new' in t.dataset) PMS.reviewDialog(p, null, again);
                else if (t.dataset.edit) PMS.reviewDialog(p, list.find(r => r.id === t.dataset.edit), again);
                else if (t.dataset.hide) { const r = list.find(x => x.id === t.dataset.hide); await PMS.db.saveReview({ hidden: !r.hidden }, r.id); again(); }
                else if (t.dataset.del && await PMS.confirm('Delete review', 'Delete this review permanently?')) { await PMS.db.deleteReview(t.dataset.del); again(); }
            } catch (err) { PMS.fail(err); }
        };
    }

    // ---------- Pay ----------
    PMS.views.pay = function (el) {
        const S = PMS.STORE;
        const upi = 'upi://pay?pa=' + encodeURIComponent(S.upiId) + '&pn=' + encodeURIComponent(S.upiName);
        el.innerHTML = `<div class="container narrow"><div class="panel center">
            <h1>Pay via UPI</h1><p class="muted">Scan with Google Pay, PhonePe, Paytm or any UPI app.</p>
            <img class="qr" id="qr" src="${esc(S.upiQr)}" alt="UPI QR code">
            <p><strong>${esc(S.upiName)}</strong><br><code>${esc(S.upiId)}</code></p>
            <div class="row center"><button class="btn btn-primary" id="copy">${icon('copy')} Copy UPI ID</button><a class="btn btn-whatsapp" href="${esc(upi)}">Open UPI app</a></div>
            <p class="notice">After paying, share the screenshot on <a href="https://wa.me/${S.whatsapp}" target="_blank" rel="noopener">WhatsApp</a> to confirm your order.</p>
        </div></div>`;
        const qr = $('#qr', el);
        qr.onerror = () => { qr.onerror = null; qr.src = 'https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=' + encodeURIComponent(upi); };
        $('#copy', el).onclick = () => navigator.clipboard.writeText(S.upiId).then(() => PMS.toast('UPI ID copied.'), () => PMS.toast('Copy failed. Please copy it by hand.', 'warning'));
    };

})(PMS);
