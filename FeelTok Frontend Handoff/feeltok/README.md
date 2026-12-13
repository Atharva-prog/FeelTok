# FeelTok frontend — development handoff

Responsive HTML, CSS and JavaScript implementation of the Sprint 1–2 wireframes. No build step or third-party runtime dependency. This is the frontend prototype; the backend and PostgreSQL database are maintained separately.

## Run locally

1. Extract the ZIP and open the `feeltok` folder in VS Code.
2. Use Live Server on `index.html`, or run `python -m http.server 8000` from this folder and open `http://localhost:8000` in a browser.
3. Select **Explore demo** for the feed, or use sample email/password values to walk through onboarding. Do not enter real credentials.

For a static deployment, upload the entire `feeltok` folder (not just the HTML). To reset the sample data, remove the `feeltok-demo-v1` localStorage key.

## Source layout

- `index.html`: entry point and script load order.
- `assets/css/styles.css`: theme, layout, responsive styles and interaction states.
- `js/data/sample-data.js`: sample profiles, posts, messages, alerts and tags.
- `js/services/local-store.js`: local storage and local mutation operations.
- `js/services/http-client.js`: configurable fetch transport for future backend integration.
- `js/state.js`: current view, application state and lookup helpers.
- `js/ui/components.js`: reusable navigation, cards, inputs, buttons, icons and avatars.
- `js/ui/screens.js`: screen templates.
- `js/ui/render.js`: page routing and dialog rendering.
- `js/app.js`: navigation, validation and interaction handlers.
- `docs/API-INTEGRATION.md`: integration checklist and data mapping.

Classic deferred scripts intentionally share state in the listed order so the prototype needs no bundler. Do not reorder scripts without checking dependencies.

## Scope and limitations

The existing user-facing design and yellow filled-heart reaction are retained. Sample data and browser-local actions remain enabled to allow independent frontend review. Admin and connection-error reference screens are accessible by adding `?screen=admin` or `?screen=offline` to the URL; they are not linked from the normal user navigation. The admin reference is not protected and must not be treated as a real admin application.

Authentication, live feeds, notifications, messages, media uploads, server-side validation, authorization, moderation, analytics and audio playback are not integrated. The local prototype does not store passwords. The sample following/follower counts, mood matching and visibility controls do not establish server-enforced behavior. Do not use this prototype with real users or sensitive data. API endpoints, request/response schemas and authentication are pending backend-team confirmation.
