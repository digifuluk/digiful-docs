/* Public client-side settings for /reports, /bundles and /qof. The publishable key is designed to be public: it only lets
   the pages call read functions that still need the client's own access key.
   NEVER put a client access key, service_role key or any secret in this file. */
(function () {
  "use strict";
  var SUPABASE_URL = "https://aqiyilexnmqhawhlayqd.supabase.co";
  var SUPABASE_KEY = "sb_publishable_YQixr2dy730LWcPyJ2dGCQ_GWpUNjxj";

  /* reports and bundles */
  window.REPORTS_CONFIG = {
    supabaseUrl: SUPABASE_URL,
    supabaseKey: SUPABASE_KEY,
    /* Folder the report pages live in. A snapshot path stored in the database ("reports/<uuid>/x.html") is a path from the
       repo root, so it is resolved relative to those pages by dropping this folder prefix. */
    siteFolder: "reports"
  };

  /* quarter order form */
  window.QOF_CONFIG = {
    SUPABASE_URL: SUPABASE_URL,
    SUPABASE_KEY: SUPABASE_KEY,
    RPC_NAME: "get_qof_form",
    /* Public business number for the "WhatsApp order" button: digits only, country code first, no +.
       Leave "" to hide the button. */
    WHATSAPP_NUMBER: "447365876919"
  };
})();
