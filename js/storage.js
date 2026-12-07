// ===== Image upload (Supabase Storage) =====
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

    PMS.uploadImage = async function (file) {
        const blob = await compress(file, 1200, 0.82);
        const path = 'products/' + crypto.randomUUID() + '.jpg';
        const bucket = PMS.sb.storage.from('product-images');
        const res = await bucket.upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
        if (res.error) throw res.error;
        return bucket.getPublicUrl(path).data.publicUrl;
    };

})(PMS);
