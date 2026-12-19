# Horizon Daily: multi-page news site (AdSense-ready structure)

Pages: index, article (/article/your-slug), about, contact, privacy-policy, disclaimer, terms, 404, admin (password protected).

## Set up (about 15 minutes)
1. Create a free project at supabase.com. In the SQL Editor, paste and run `supabase/schema.sql` (safe to run again).
2. Authentication > Providers: keep Email on, and turn on "Allow anonymous sign-ins" (visitors comment and react without a login).
3. Create your admin account: Authentication > Users > Add user (email + password). Then run in the SQL Editor:
   `update public.profiles set is_admin = true where id = (select id from auth.users where email = 'YOU@EMAIL.COM');`
4. Edit `config.js`: SUPABASE_URL, SUPABASE_ANON_KEY (the public anon key only; never the service_role key), SITE_URL, CONTACT_EMAIL.
5. Deploy on Netlify or Vercel from this folder. Build command `node scripts/build.mjs`, output folder `dist` (already set in netlify.toml / vercel.json).
6. Open `/admin.html`, sign in, publish your stories.

Optional: create a Build Hook in Netlify/Vercel and paste it in `BUILD_HOOK_URL`. Each publish then pre-renders the story page for search engines.

## Before applying to Google AdSense
- Delete all sample content; publish original articles (aim for 20+ of your own).
- Replace yourdomain.com / contact email, and read the About, Privacy and Disclaimer pages so they describe YOUR site.
- Visitors in the EEA, UK and Switzerland need a Google-certified consent banner (CMP) once ads are on. The built-in bar is only a notice.
- After approval: put your publisher id and slot ids in `config.js` (ADSENSE) and the line AdSense gives you in `ads.txt`.
- Approval is Google's decision. This structure covers the technical requirements, not the approval itself.

## Install as an app (PWA)
Visitors can install Horizon Daily from their browser ("Install app" button or Add to Home screen). It is the same website, so AdSense ads work the same way.
- `sw.js` only handles this site's own pages and files. It never touches AdSense, Google Fonts or Supabase, so ads and live data always load fresh.
- After AdSense is live, open the installed app once on your phone and check that the sticky ad does not cover any button.
- When you change `sw.js`, bump `VERSION` inside it.
