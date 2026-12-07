// ===== Router, header and start-up =====
(function (PMS) {
    const { $, $$, esc, icon } = PMS;
    let sequence = 0;

    function parse() {
        // Accepts "#/store?x=1" and the older "#store?x=1".
        const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
        return { page: path || 'home', params: Object.fromEntries(new URLSearchParams(query || '')) };
    }

    async function render(keepScroll) {
        const { page, params } = parse();
        const view = PMS.views[page] || PMS.views.home;
        const mine = ++sequence;
        const alive = () => mine === sequence;
        $$('.overlay').forEach(o => o.remove());
        document.body.classList.remove('no-scroll', 'sheet-open', 'menu-open');
        $('#suggest').hidden = true;
        PMS.onWishlist = null;
        $('#app-info').hidden = view !== PMS.views.home;

        // A fresh element per page, so no earlier page's handlers survive.
        const old = $('#app-content');
        const el = old.cloneNode(false);
        const y = window.scrollY;
        if (keepScroll) el.style.minHeight = old.offsetHeight + 'px';
        old.replaceWith(el);
        if (page !== 'store') $('#search').value = '';
        $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === (PMS.views[page] ? page : 'home')));

        try {
            await view(el, params, alive);
            if (!alive()) return;
            el.style.minHeight = '';
            window.scrollTo(0, keepScroll ? y : 0);
        } catch (err) {
            console.error(err);
            if (alive()) el.innerHTML = PMS.empty('box', 'Could not load this page', 'Check your connection.', '<button class="btn btn-primary" onclick="PMS.reload()">Try again</button>');
        }
    }

    PMS.reload = () => render(true);
    PMS.go = (page, params) => {
        const target = PMS.link(page === 'home' ? '' : page, params);
        if (location.hash === target) render(); else location.hash = target;
    };

    // ---------- Header ----------
    function drawAccount() {
        const user = PMS.auth.user;
        $('#account').innerHTML = user ? `<button class="head-btn" id="account-btn" aria-haspopup="true">
                ${user.user_metadata.avatar_url ? `<img class="avatar" src="${esc(user.user_metadata.avatar_url)}" alt="" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.removeAttribute('hidden')">` : ''}
                <span ${user.user_metadata.avatar_url ? 'hidden' : ''}>${icon('user')}</span>
                <span class="hide-mobile">${esc((user.user_metadata.full_name || user.email).split(' ')[0])}</span></button>
            <div class="menu" id="account-menu" hidden>
                <div class="menu-head"><strong>${esc(user.user_metadata.full_name || 'Account')}</strong><small>${esc(user.email)}</small></div>
                <a href="#/account?tab=orders">${icon('box')} My orders</a>
                <a href="#/account?tab=wishlist">${icon('heart')} Wishlist</a>
                <a href="#/account?tab=addresses">${icon('pin')} Addresses</a>
                <a href="#/account?tab=profile">${icon('user')} Profile</a>
                ${PMS.auth.isStaff ? `<a href="#/admin">${icon('settings')} Store dashboard</a>` : ''}
                <button id="sign-out">${icon('logout')} Sign out</button></div>`
            : `<button class="head-btn login" id="sign-in">${icon('user')} <span>Sign in</span></button>`;
        $$('[data-staff]').forEach(a => a.hidden = !PMS.auth.isStaff);
        $('#sign-in')?.addEventListener('click', () => PMS.auth.signIn());
        $('#sign-out')?.addEventListener('click', () => PMS.auth.signOut());
    }

    async function drawCategoryBar() {
        const cats = await PMS.db.categories().catch(() => []);
        $('#catbar').innerHTML = `<a href="#/store">All products</a>` + cats.map(c => `<a href="${esc(PMS.link('store', { cat: c.name }))}">${esc(c.name)}</a>`).join('');
    }

    function setupSearch() {
        const form = $('#search-form'), input = $('#search'), box = $('#suggest');
        const submit = () => { box.hidden = true; input.blur(); const q = input.value.trim(); PMS.go('store', q ? { q } : {}); };
        form.onsubmit = e => { e.preventDefault(); submit(); };
        input.oninput = PMS.debounce(async () => {
            const q = input.value.trim();
            if (q.length < 2) { box.hidden = true; return; }
            const found = PMS.search(await PMS.db.shopProducts(), q).slice(0, 6);
            if (input.value.trim() !== q || document.activeElement !== input) return;
            box.innerHTML = found.map(p => `<a href="${esc(PMS.link('product', { id: p.id }))}">
                <span class="mini-thumb">${p.images[0] ? `<img src="${esc(PMS.img(p.images[0], 160))}" alt="">` : icon('box')}</span>
                <span class="line-main">${esc(p.name)}<small class="muted">${esc(p.category || '')}</small></span><strong>${PMS.price(p.price) || ''}</strong></a>`).join('')
                + `<a class="all" href="${esc(PMS.link('store', { q }))}">${icon('search')} See all results for “${esc(q)}”</a>`;
            box.hidden = false;
        }, 150);
        input.onkeydown = e => { if (e.key === 'Escape') box.hidden = true; };
        box.onclick = () => { box.hidden = true; input.blur(); };
        document.addEventListener('click', e => { if (!form.contains(e.target)) box.hidden = true; });
    }

    document.addEventListener('DOMContentLoaded', async () => {
        $$('[data-icon]').forEach(n => n.insertAdjacentHTML('afterbegin', icon(n.dataset.icon)));
        PMS.cart.badge();

        if (!window.supabase) {
            $('#app-content').innerHTML = PMS.empty('box', 'Could not load the store', 'Check your internet connection and refresh.');
            return;
        }
        // Supabase reads the sign-in token from the address bar, so create it before routing.
        const returning = /access_token=|error_description=/.test(location.hash) || /[?&]code=/.test(location.search);
        PMS.sb = supabase.createClient(PMS.supabaseUrl, PMS.supabaseKey);
        PMS.auth.init();
        setupSearch();

        document.addEventListener('click', e => {
            const menu = $('#account-menu');
            if (menu) menu.hidden = e.target.closest('#account-btn') ? !menu.hidden : true;
        });

        let first = true;
        PMS.auth.onChange(() => {
            drawAccount();
            if (!first) render(true);
        });

        await Promise.all([PMS.db.checkSchema().catch(() => {}), PMS.auth.ready]);
        if (returning) history.replaceState(null, '', location.pathname + (sessionStorage.getItem('pms_return') || ''));
        sessionStorage.removeItem('pms_return');
        first = false;

        drawAccount();
        drawCategoryBar();
        window.addEventListener('hashchange', () => render());
        // Fresh data arrived after painting the cached copy.
        window.addEventListener('pms:catalog', () => {
            const { page } = parse();
            if (['home', 'store', 'product'].includes(page) && !document.querySelector('.overlay, .stage iframe') && !document.body.classList.contains('sheet-open')) render(true);
        });
        render();
    });

})(PMS);

// ===== Sideways-scrolling strips: arrows, mouse drag and wheel (touch already swipes) =====
(function (PMS) {
    const STRIPS = '.catbar .container, .tabs, .rail, .cat-tiles';

    function enhance(strip) {
        if (strip.dataset.scroller) return;
        strip.dataset.scroller = '1';
        const wrap = document.createElement('div');
        wrap.className = 'scroller';
        strip.before(wrap);
        wrap.append(strip);

        const button = (direction, side, label) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'scroll-btn ' + side;
            b.setAttribute('aria-label', label);
            b.innerHTML = PMS.icon(side);
            b.onclick = () => strip.scrollBy({ left: direction * strip.clientWidth * 0.7, behavior: 'smooth' });
            wrap.append(b);
            return b;
        };
        const prev = button(-1, 'left', 'Scroll left'), next = button(1, 'right', 'Scroll right');
        const room = () => strip.scrollWidth - strip.clientWidth;
        const update = () => {
            prev.hidden = strip.scrollLeft <= 2;
            next.hidden = strip.scrollLeft >= room() - 2;
        };
        strip.addEventListener('scroll', update, { passive: true });
        new ResizeObserver(update).observe(strip);
        new MutationObserver(update).observe(strip, { childList: true });

        let startX = null, startLeft = 0, dragged = false;
        strip.addEventListener('pointerdown', e => {
            dragged = false;
            if (e.pointerType !== 'mouse' || e.button) return;
            startX = e.clientX;
            startLeft = strip.scrollLeft;
        });
        strip.addEventListener('pointermove', e => {
            if (startX == null) return;
            if (!e.buttons) { startX = null; return; }
            const dx = e.clientX - startX;
            if (!dragged && Math.abs(dx) > 6 && room() > 0) {
                dragged = true;
                strip.setPointerCapture(e.pointerId);
                strip.classList.add('dragging');
            }
            if (dragged) strip.scrollLeft = startLeft - dx;
        });
        const end = () => { startX = null; strip.classList.remove('dragging'); };
        strip.addEventListener('pointerup', end);
        strip.addEventListener('pointercancel', end);
        strip.addEventListener('dragstart', e => e.preventDefault());
        // A drag must not also open the link or press the button underneath.
        strip.addEventListener('click', e => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);

        // The wheel moves the thin menu strips only; over product rows it keeps scrolling the page.
        if (strip.matches('.catbar .container, .tabs')) strip.addEventListener('wheel', e => {
            if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
            const can = e.deltaY > 0 ? strip.scrollLeft < room() - 1 : strip.scrollLeft > 0;
            if (!can) return;
            e.preventDefault();
            strip.scrollLeft += e.deltaY;
        }, { passive: false });
        update();
    }

    const scan = () => document.querySelectorAll(STRIPS).forEach(enhance);
    document.addEventListener('DOMContentLoaded', () => {
        new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
        scan();
    });
})(PMS);
