// ===== Google Drive photos and videos =====
(function (PMS) {

    const SCOPE = 'https://www.googleapis.com/auth/drive.file'; // only files this portal creates
    const API = 'https://www.googleapis.com/drive/v3';
    let token = null, expires = 0, gis = null, folder = null;
    const OFF = { enabled: false, clientId: '' };

    const drive = PMS.drive = {
        // Accepts any Drive share link, or a bare file id.
        parseId(input) {
            const s = String(input || '').trim();
            if (/^[\w-]{25,}$/.test(s)) return s;
            let url;
            try { url = new URL(s); } catch (e) { return null; }
            if (!/(^|\.)(drive|docs)\.google\.com$/.test(url.hostname)) return null;
            const m = url.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})/);
            if (m) return m[1];
            const q = url.searchParams.get('id');
            return q && /^[\w-]{10,}$/.test(q) ? q : null;
        },
        embedUrl: id => `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`,
        viewUrl: id => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`,
        thumbUrl: (id, w) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${w || 800}`,

        // Set in Dashboard -> Settings. Only staff can read or change it.
        settings: { ...OFF },
        available: true, // false until the settings table exists
        async loadSettings() {
            drive.disconnect(false);
            drive.settings = { ...OFF };
            if (!PMS.auth.isStaff) return;
            try {
                drive.settings = { ...OFF, ...(await PMS.db.getSetting('drive')) };
                drive.available = true;
            } catch (e) { drive.available = false; }
        },
        async saveSettings(next) {
            if (next.clientId && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(next.clientId)) throw new Error('That is not a Google Client ID. It ends in .apps.googleusercontent.com');
            if (next.enabled && !next.clientId) throw new Error('Enter the Google Client ID first.');
            await PMS.db.saveSetting('drive', next);
            if (next.clientId !== drive.settings.clientId || !next.enabled) drive.disconnect(false);
            drive.settings = { ...next };
        },

        canUpload: () => !!(drive.settings.enabled && drive.settings.clientId),
        connected: () => !!token && Date.now() < expires,
        // revoke=true also withdraws the permission at Google.
        disconnect(revoke) {
            if (revoke && token) window.google?.accounts?.oauth2?.revoke(token);
            token = null;
            expires = 0;
            folder = null;
        },
        async account() {
            const about = await (await call(API + '/about?fields=user(emailAddress)')).json();
            return about.user.emailAddress;
        },

        // Load Google's script early so the consent popup opens straight from the click.
        prepare() {
            if (!drive.settings.clientId) return Promise.resolve();
            return gis || (gis = new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = 'https://accounts.google.com/gsi/client';
                s.onload = resolve;
                s.onerror = () => { gis = null; reject(new Error('Could not reach Google.')); };
                document.head.appendChild(s);
            }));
        },

        authorize() {
            if (!drive.canUpload()) return Promise.reject(new Error('Upload to Google Drive is switched off in Dashboard → Settings.'));
            if (drive.connected()) return Promise.resolve(token);
            if (!window.google?.accounts?.oauth2) return drive.prepare().then(() => { throw new Error('Google is ready now — please click Upload again.'); });
            return new Promise((resolve, reject) => {
                google.accounts.oauth2.initTokenClient({
                    client_id: drive.settings.clientId,
                    scope: SCOPE,
                    hint: PMS.auth.user?.email,
                    callback: res => {
                        if (res.error) return reject(new Error('Google Drive access was not granted.'));
                        token = res.access_token;
                        expires = Date.now() + (res.expires_in - 60) * 1000;
                        resolve(token);
                    },
                    error_callback: () => reject(new Error('Google sign-in window was closed or blocked.'))
                }).requestAccessToken();
            });
        },

        async upload(file, onProgress) {
            await drive.authorize();
            // Looked up once, so several files never create several folders.
            const parent = await (folder || (folder = folderId().catch(err => { folder = null; throw err; })));
            const start = await call('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': file.type || 'video/mp4' },
                body: JSON.stringify({ name: file.name, parents: [parent] })
            });
            const location = start.headers.get('Location');
            if (!location) throw new Error('Drive did not accept the upload.');
            const created = await new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open('PUT', location);
                xhr.upload.onprogress = e => { if (e.lengthComputable && onProgress) onProgress(Math.round(e.loaded / e.total * 100)); };
                xhr.onload = () => xhr.status < 300 ? resolve(JSON.parse(xhr.responseText)) : reject(new Error('Upload failed (' + xhr.status + ').'));
                xhr.onerror = () => reject(new Error('Upload failed. Check the connection.'));
                xhr.send(file);
            });
            // Customers can only watch a file that anyone with the link may view.
            try {
                await call(`${API}/files/${created.id}/permissions`, {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ role: 'reader', type: 'anyone' })
                });
            } catch (e) {
                throw new Error('Uploaded to Drive, but link sharing could not be turned on. Share it as "Anyone with the link" and paste the link here.');
            }
            return { id: created.id, title: file.name.replace(/\.[^.]+$/, '') };
        }
    };

    async function call(url, opts) {
        const res = await fetch(url, { ...opts, headers: { ...(opts?.headers || {}), Authorization: 'Bearer ' + token } });
        if (!res.ok) {
            if (res.status === 401) token = null;
            const body = await res.json().catch(() => ({}));
            throw new Error(body.error?.message || 'Google Drive error ' + res.status);
        }
        return res;
    }

    async function folderId() {
        const name = PMS.DRIVE_FOLDER_NAME.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        const q = `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
        const found = await (await call(`${API}/files?fields=files(id)&q=${encodeURIComponent(q)}`)).json();
        if (found.files.length) return found.files[0].id;
        const made = await call(`${API}/files?fields=id`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: PMS.DRIVE_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' })
        });
        return (await made.json()).id;
    }

})(PMS);
