// ===== Global Namespace & Config =====
var PMS = window.PMS || {};
PMS.views = {};

// Supabase config — replace with your project values
PMS.supabaseUrl = "https://ginjegfhiiwmvvhdbsac.supabase.co";
PMS.supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdpbmplZ2ZoaWl3bXZ2aGRic2FjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE2NTkyNDgsImV4cCI6MjA4NzIzNTI0OH0.eU4r2LGa7gNT8K01VQ9TGdpyMEMyxkDJZD314jzU2Xk";

// Must match the owner address in supabase-setup.sql (is_staff function).
PMS.OWNER_EMAIL = "prakashmachinerystore03@gmail.com";

// Photo and video upload is switched on in Dashboard -> Settings (see GOOGLE_DRIVE_SETUP.md).
// Pre-fills the Settings field. Public value; upload stays off until saved there.
PMS.GOOGLE_CLIENT_ID = "75759391284-und33un9htdka99l6nduu2g05r488c65.apps.googleusercontent.com";
PMS.DRIVE_FOLDER_NAME = "PMS Product Media";

PMS.STORE = {
    name: "Prakash Machinery Store",
    phone: "+919414548021",
    whatsapp: "919414548021",
    email: "navneetsharma94145@gmail.com",
    ordersEmail: "orders@prakashmachinerystore.com",
    address: "Khasra No. 571, Plot No. 49, Kalu Khan Ki Bari, Behind Laxmi Tara Cinema, Nagaur, Rajasthan - 341001",
    hours: "Monday - Saturday: 9:00 AM - 7:00 PM | Sunday: Closed",
    mapUrl: "https://www.google.com/maps/embed?pb=!1m13!1m8!1m3!1d456488.5720454186!2d73.48654461342886!3d26.638331985029755!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMjfCsDExJzM4LjMiTiA3M8KwNDQnNTguMCJF!5e0!3m2!1sen!2sin!4v1771969199077!5m2!1sen!2sin",
    upiId: "prakashmachinerystore03-2@okhdfcbank",
    upiName: "Prakash Machinery Store",
    upiQr: "img/upi-qr.jpg"
};
