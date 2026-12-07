// ===== Photo upload (Google Drive) =====
(function (PMS) {

    function compress(file, maxSide, quality) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#fff'; // transparent PNGs would otherwise turn black
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                URL.revokeObjectURL(url);
                canvas.toBlob(b => b ? resolve(b) : reject(new Error('Could not process image.')), 'image/jpeg', quality);
            };
            img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read ' + file.name)); };
            img.src = url;
        });
    }

    // Photos are stored in Google Drive. Nothing new goes to Supabase Storage.
    PMS.uploadImage = async function (file) {
        const blob = await compress(file, 1200, 0.82);
        const name = (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg';
        const saved = await PMS.drive.upload(new File([blob], name, { type: 'image/jpeg' }));
        return PMS.drive.thumbUrl(saved.id, 1200);
    };

    // Ask Drive for a smaller copy where only a small picture is shown. Other links are left alone.
    PMS.img = (url, width) => String(url || '').startsWith('https://drive.google.com/thumbnail?')
        ? url.replace(/([?&]sz=w)\d+/, '$1' + width) : url;

})(PMS);
