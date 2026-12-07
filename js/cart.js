// ===== Cart (localStorage) =====
(function (PMS) {
    const KEY = 'pms_cart';

    const cart = PMS.cart = {
        items() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } },
        save(list) { localStorage.setItem(KEY, JSON.stringify(list)); cart.badge(); },
        add(product, qty) {
            if (!product.in_stock) { PMS.toast('This item is out of stock.', 'warning'); return; }
            const list = cart.items();
            const found = list.find(i => i.productId === product.id);
            if (found) found.qty = Math.min(9999, found.qty + (qty || 1));
            else list.push({ productId: product.id, name: product.name, price: product.price, image: product.images[0] || '', qty: qty || 1 });
            cart.save(list);
            PMS.toast('Added to cart: ' + product.name);
        },
        setQty(id, qty) {
            const list = cart.items();
            const it = list.find(i => i.productId === id);
            if (!it) return;
            it.qty = Math.max(1, Math.min(9999, Math.floor(qty) || 1));
            cart.save(list);
        },
        remove(id) { cart.save(cart.items().filter(i => i.productId !== id)); },
        clear() { cart.save([]); },
        // Prices and names may have changed since the item was added.
        sync(products) {
            const list = cart.items();
            const next = list.map(i => {
                const p = products.find(x => x.id === i.productId);
                return p ? { ...i, name: p.name, price: p.price, image: p.images[0] || '', unavailable: !p.in_stock || !p.is_active } : { ...i, unavailable: true };
            });
            cart.save(next);
            return next;
        },
        badge() {
            const n = cart.items().reduce((s, i) => s + i.qty, 0);
            document.querySelectorAll('[data-cart-count]').forEach(b => { b.textContent = n; b.hidden = !n; });
        }
    };

    window.addEventListener('storage', e => { if (e.key === KEY) cart.badge(); });
})(PMS);
