// Edit the values below, then redeploy.
window.HD_CONFIG = {
  // Supabase: Project Settings > API. The anon key is public by design; never paste the service_role key.
  SUPABASE_URL: "https://llkfzbkpqdrfmgtypzmg.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_zPbVYHw_a-XIxfwccxPsxg_O1W0q0uB",

  // Your live address, with https and no trailing slash. Used for canonical links, social previews and the sitemap.
  SITE_URL: "https://yourdomain.com",

  // Shown on the Contact and Privacy pages.
  CONTACT_EMAIL: "contact98047@gmail.com",

  // Google AdSense. Leave client empty until your account is approved; the grey placeholder boxes stay in place.
  // After approval, add your publisher id and one ad unit id per slot type. The site fills every matching slot.
  ADSENSE: {
    client: "",              // e.g. "ca-pub-1234567890123456"
    slots: {
      leader: "",            // leaderboard under the navbar
      belowtitle: "",        // under the headline and featured image
      inarticle: "",         // inside the article body
      rect: "",              // sidebar 300x250
      tall: "",              // sidebar 300x600
      sticky: ""             // sticky mobile bar
    }
  },

  // Optional: a Netlify or Vercel deploy-hook URL. When set, publishing in the admin panel also triggers a rebuild
  // so new stories get their own pre-rendered page for search engines and social previews.
  BUILD_HOOK_URL: "",

  // Clean addresses like /article/my-story. Needs the rewrite rules shipped in _redirects and vercel.json.
  // On localhost the site automatically falls back to article.html?s=my-story.
  CLEAN_URLS: true
};
