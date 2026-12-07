// ===== Authentication & roles =====
(function (PMS) {

    const listeners = [];
    let resolveReady, seenId;

    PMS.auth = {
        user: null,
        isStaff: false,
        ready: new Promise(r => { resolveReady = r; }),
        onChange: cb => listeners.push(cb),

        init() {
            // Supabase calls must not run inside this callback, hence the timeout.
            PMS.sb.auth.onAuthStateChange((event, session) => setTimeout(() => apply(session?.user || null), 0));
            PMS.sb.auth.getSession().then(res => apply(res.data.session?.user || null), () => apply(null));
        },

        signIn() {
            sessionStorage.setItem('pms_return', location.hash);
            PMS.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })
                .then(res => { if (res.error) PMS.toast('Sign in failed.', 'error'); });
        },

        async signOut() {
            await PMS.sb.auth.signOut();
            localStorage.removeItem('pms_profile');
            PMS.toast('Signed out.', 'info');
            PMS.go('home');
        }
    };

    // Token refreshes re-fire the event; only act when the person changes.
    let pending = Promise.resolve();
    function apply(user) {
        const id = user ? user.id : null;
        if (id === seenId) return;
        seenId = id;
        pending = pending.then(async () => {
            PMS.auth.user = user;
            PMS.auth.isStaff = false;
            const wishlist = PMS.db.loadWishlist().catch(() => {});
            if (user) {
                const owner = user.email.toLowerCase() === PMS.OWNER_EMAIL.toLowerCase();
                // The database decides; the owner check covers a database that is not upgraded yet.
                const [res, profile] = await Promise.all([
                    PMS.sb.rpc('is_staff').then(r => r, () => ({})),
                    PMS.db.getProfile().catch(() => null)
                ]);
                PMS.auth.isStaff = owner || res.data === true;
                if (profile) PMS.saveLocalProfile(profile);
            }
            await Promise.all([wishlist, PMS.drive.loadSettings()]);
            PMS.db.invalidate(); // staff also see hidden products
            resolveReady();
            listeners.forEach(cb => cb(user));
        }).catch(err => { console.error(err); resolveReady(); });
    }

})(PMS);
