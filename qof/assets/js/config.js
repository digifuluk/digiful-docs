/* QOF config. Public by design: the project URL and publishable key only allow calling the
   token-authed read RPC. NEVER put a client access key, service_role key or any secret in this file.
   Same values as /reports/assets/js/config.js. */
window.QOF_CONFIG = {
  SUPABASE_URL: 'https://aqiyilexnmqhawhlayqd.supabase.co',
  SUPABASE_KEY: 'sb_publishable_YQixr2dy730LWcPyJ2dGCQ_GWpUNjxj',
  RPC_NAME: 'get_qof_form',
  /* Public business number for the "WhatsApp order" button: digits only, country code first, no +.
     Leave '' to hide the button. */
  WHATSAPP_NUMBER: '447365876919'
};
