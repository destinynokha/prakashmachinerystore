// ===== Data layer (Supabase) =====
(function (PMS) {

    const CACHE = 'pms_catalog_v2';
    let products = null, loading = null, categories = null, generation = 0;

    const unwrap = res => { if (res.error) throw res.error; return res.data; };
    const run = q => q.then(unwrap);
    // For writes: row level security silently affects 0 rows, so ask for the rows back.
    const changed = q => q.select().then(res => {
        const data = unwrap(res);
        if (!data.length) throw new Error('Not allowed, or the record no longer exists.');
        return data;
    });

    // Supabase returns at most 1000 rows per request.
    async function all(build) {
        const out = [];
        for (let from = 0; ; from += 1000) {
            const rows = await run(build().range(from, from + 999));
            out.push(...rows);
            if (rows.length < 1000) return out;
        }
    }

    function normalise(p) {
        p.images = p.images || [];
        p.videos = Array.isArray(p.videos) ? p.videos : [];
        p.specifications = p.specifications || {};
        p.price = p.price == null ? null : Number(p.price);
        p.mrp = p.mrp == null ? null : Number(p.mrp);
        p.rating_avg = Number(p.rating_avg || 0);
        p.rating_count = p.rating_count || 0;
        p.is_active = p.is_active !== false;
        return p;
    }

    function readCache() {
        try { return JSON.parse(localStorage.getItem(CACHE)); } catch (e) { return null; }
    }

    function refresh() {
        if (loading) return loading;
        const gen = generation;
        loading = all(() => PMS.sb.from('products').select('*').order('created_at', { ascending: false }).order('id'))
            .then(rows => {
                rows = rows.map(normalise);
                if (gen !== generation) return rows;
                const before = JSON.stringify(products);
                products = rows;
                loading = null;
                const json = JSON.stringify(rows.filter(p => p.is_active));
                try { localStorage.setItem(CACHE, json); } catch (e) { /* storage full */ }
                if (before !== 'null' && before !== JSON.stringify(rows)) window.dispatchEvent(new Event('pms:catalog'));
                return rows;
            }, err => { if (gen === generation) loading = null; throw err; });
        return loading;
    }

    let fresh = false;
    const db = PMS.db = {
        // true once supabase-setup.sql (this version) has been run
        upgraded: true,

        // Once seen as upgraded, later visits do not wait for this check.
        checkSchema() {
            const check = PMS.sb.from('products').select('videos').limit(1).then(res => {
                db.upgraded = !(res.error && /videos|column/i.test(res.error.message));
                if (!res.error) localStorage.setItem('pms_schema', '2');
                else if (!db.upgraded) localStorage.removeItem('pms_schema');
            });
            if (localStorage.getItem('pms_schema') !== '2') return check;
            check.then(null, () => {});
            return Promise.resolve();
        },

        // Paints from the last visit's copy at once, then refreshes in the background.
        products(force) {
            if (force) { generation++; loading = null; fresh = true; return refresh(); }
            if (!products) products = readCache();
            if (products) {
                if (!fresh) { fresh = true; refresh().catch(err => console.error(err)); }
                return Promise.resolve(products);
            }
            fresh = true;
            return refresh();
        },
        invalidate() { generation++; loading = null; fresh = false; categories = null; },
        // Public listing: hidden products never show in the shop, even to staff.
        async shopProducts() { return (await db.products()).filter(p => p.is_active); },
        async product(id) {
            let p = (await db.products()).find(x => x.id === id);
            if (!p) p = (await db.products(true)).find(x => x.id === id);
            return p || null;
        },

        async saveProduct(data, id) {
            data.updated_at = new Date().toISOString();
            if (!db.upgraded) { delete data.videos; delete data.is_active; }
            const rows = id
                ? await changed(PMS.sb.from('products').update(data).eq('id', id))
                : await changed(PMS.sb.from('products').insert(data));
            await db.products(true);
            return rows[0];
        },
        async updateProducts(ids, patch) {
            await changed(PMS.sb.from('products').update({ ...patch, updated_at: new Date().toISOString() }).in('id', ids));
            await db.products(true);
        },
        async deleteProducts(ids) {
            await changed(PMS.sb.from('products').delete().in('id', ids));
            await db.products(true);
        },

        async categories(force) {
            if (force || !categories) categories = await run(PMS.sb.from('categories').select('*').order('sort_order').order('name'));
            return categories;
        },
        async saveCategory(data, id) {
            await changed(id ? PMS.sb.from('categories').update(data).eq('id', id) : PMS.sb.from('categories').insert(data));
            categories = null;
        },
        async deleteCategory(id) { await changed(PMS.sb.from('categories').delete().eq('id', id)); categories = null; },

        // ---------- Wishlist ----------
        wishlist: new Set(),
        async loadWishlist() {
            db.wishlist = new Set();
            if (!PMS.auth.user) return;
            const rows = await run(PMS.sb.from('wishlists').select('product_id').eq('user_id', PMS.auth.user.id));
            db.wishlist = new Set(rows.map(r => r.product_id));
        },
        async setWishlist(pid, on) {
            const uid = PMS.auth.user.id;
            if (on) await run(PMS.sb.from('wishlists').upsert({ user_id: uid, product_id: pid }, { onConflict: 'user_id,product_id' }));
            else await run(PMS.sb.from('wishlists').delete().eq('user_id', uid).eq('product_id', pid));
            db.wishlist[on ? 'add' : 'delete'](pid);
        },

        // ---------- Orders ----------
        async createOrder(data) {
            if (!db.upgraded) { delete data.customer_phone; delete data.address; delete data.note; }
            return (await changed(PMS.sb.from('orders').insert({ ...data, status: 'new' })))[0];
        },
        myOrders: () => all(() => PMS.sb.from('orders').select('*').eq('user_id', PMS.auth.user.id).order('created_at', { ascending: false })),
        allOrders: () => all(() => PMS.sb.from('orders').select('*').order('created_at', { ascending: false })),
        async updateOrder(id, patch) {
            return (await changed(PMS.sb.from('orders').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)))[0];
        },
        deleteOrder: id => changed(PMS.sb.from('orders').delete().eq('id', id)),

        // ---------- Profile & addresses ----------
        async getProfile() {
            if (!PMS.auth.user) return null;
            return run(PMS.sb.from('profiles').select('*').eq('user_id', PMS.auth.user.id).maybeSingle());
        },
        async saveProfile(data) {
            if (!PMS.auth.user) return;
            await run(PMS.sb.from('profiles').upsert({ ...data, user_id: PMS.auth.user.id, updated_at: new Date().toISOString() }));
        },
        addresses: () => run(PMS.sb.from('addresses').select('*').eq('user_id', PMS.auth.user.id).order('is_default', { ascending: false }).order('created_at')),
        async saveAddress(data, id) {
            const uid = PMS.auth.user.id;
            if (data.is_default) await run(PMS.sb.from('addresses').update({ is_default: false }).eq('user_id', uid));
            await changed(id ? PMS.sb.from('addresses').update(data).eq('id', id) : PMS.sb.from('addresses').insert({ ...data, user_id: uid }));
        },
        deleteAddress: id => changed(PMS.sb.from('addresses').delete().eq('id', id)),

        // ---------- Reviews ----------
        reviews: pid => run(PMS.sb.from('reviews').select('*').eq('product_id', pid).order('created_at', { ascending: false })),
        myReviews: () => run(PMS.sb.from('reviews').select('*').eq('user_id', PMS.auth.user.id).order('created_at', { ascending: false })),
        allReviews: () => all(() => PMS.sb.from('reviews').select('*').order('created_at', { ascending: false })),
        async saveReview(data, id) {
            await changed(id ? PMS.sb.from('reviews').update(data).eq('id', id) : PMS.sb.from('reviews').insert({ ...data, user_id: PMS.auth.user.id }));
            await db.products(true);
        },
        async deleteReview(id) { await changed(PMS.sb.from('reviews').delete().eq('id', id)); await db.products(true); },

        // ---------- Leads & staff ----------
        // No .select() here: customers may add a lead but not read leads back.
        createLead: data => run(PMS.sb.from('leads').insert({ ...data, user_id: PMS.auth.user?.id || null })),
        leads: () => all(() => PMS.sb.from('leads').select('*').order('created_at', { ascending: false })),
        updateLead: (id, patch) => changed(PMS.sb.from('leads').update(patch).eq('id', id)),
        deleteLead: id => changed(PMS.sb.from('leads').delete().eq('id', id)),
        async getSetting(key) {
            const row = await run(PMS.sb.from('settings').select('value').eq('key', key).maybeSingle());
            return row ? row.value : null;
        },
        saveSetting: (key, value) => changed(PMS.sb.from('settings').upsert({ key, value, updated_at: new Date().toISOString() })),
        staff: () => run(PMS.sb.from('staff').select('*').order('created_at')),
        addStaff: data => changed(PMS.sb.from('staff').upsert(data)),
        removeStaff: email => changed(PMS.sb.from('staff').delete().eq('email', email))
    };

})(PMS);
