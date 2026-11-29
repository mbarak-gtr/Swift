# SWIFT — Kitui ride-hailing MVP

This is a starter web app for SWIFT. It can be hosted as a static site on GitHub Pages.

## Included
- Passenger sign-in/sign-up UI
- Driver UI and ride request acceptance
- Admin overview UI (demo only; not secure admin authorization)
- Interactive OpenStreetMap map using Leaflet
- Browser geolocation
- Distance estimate and fare estimate (KSh 150 + KSh 27/km)
- Cash selection; M-Pesa is deliberately disabled until a secure payment backend exists
- Local demo mode using browser storage
- Optional Supabase authentication and ride database

## 1. Publish on GitHub Pages
1. Create a GitHub account and a new **public** repository named `swift`.
2. Upload `index.html`, `style.css`, `app.js`, and `config.js` to the repository root.
3. In the repository, open **Settings → Pages**.
4. Under Build and deployment, choose **Deploy from a branch**.
5. Select branch `main` and folder `/ (root)`, then Save.
6. Wait for GitHub to show the published website URL.

You can test the interface in demo mode before configuring Supabase.

## 2. Configure Supabase (free tier)
1. Create a project at https://supabase.com.
2. Open Project Settings → API.
3. Copy the Project URL and the `anon` / publishable key.
4. Paste both into `config.js`:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
5. Open Supabase SQL Editor and run all of `supabase.sql`.
6. In Authentication settings, configure the site URL and redirect URL to your GitHub Pages URL.
7. For the first test, sign up as a passenger and create a ride.

Never put a `service_role` key, database password, Google secret, or M-Pesa secret in frontend files.

## 3. Current fare estimate
The prototype uses a straight-line GPS distance, not road distance:
`Estimated fare = KSh 50` for distances up to 2.3 km; beyond 2.3 km, add `KSh 27` for each additional started kilometre.
This is only a preliminary estimate. Use a routing service and validate the fare on a trusted backend before charging or dispatching a real trip.

## 4. Important launch limitations
- GitHub Pages is static hosting. It cannot safely run private server code.
- The driver/admin screens are prototypes. Do not use demo mode for real customer data.
- The current SQL is a starter, not a production security review. The admin dashboard is not yet backed by secure admin permissions.
- Public OpenStreetMap tiles, geocoding and routing services have fair-use limits. Do not build a commercial service that depends on unapproved heavy usage.
- Real M-Pesa STK Push requires a secure backend to hold Daraja credentials, verify callbacks and reconcile payments. Never expose Daraja secrets in `config.js`.
- Reliable live driver tracking, notifications, driver verification, cancellation/refunds, support and operational monitoring must be added before public launch.

## 5. Suggested next development stages
1. Complete Supabase profile and role tables with trusted role assignment.
2. Implement secure driver approval and ride assignment using database functions.
3. Add road routing and server-validated fare calculation.
4. Add a secure backend for M-Pesa Daraja.
5. Test with a small invited pilot group before public launch.


## Separate login portals
The landing page now has Passenger, Driver and Admin portal selectors. In demo mode, each opens its own dashboard. Passenger and Driver account registration is available when Supabase is configured. Public Admin registration is disabled. For real admin access, assign `role: "admin"` in the user's Supabase `app_metadata` from a trusted server-side process; never use editable `user_metadata` or a browser-only check for production authorization.

The demo preview is not secure authentication and local demo rides are stored only in that browser. Do not use this prototype to accept real paid rides until database policies, driver verification, server-side role checks and payment processing are secured.
