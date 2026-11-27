# RajabSphere

### Connect. Share. Discover.

RajabSphere is a responsive, frontend-only social-network demo built with HTML, CSS, and vanilla JavaScript. It demonstrates account flows, a social feed, post interactions, notifications, and editable user profiles. It has no server-side services; browser storage is used for demo data.

## Features

- Sign-up and sign-in forms with client-side validation, password visibility, and strength feedback.
- Demo account/session handling in `sessionStorage`; passwords are not stored as plain text.
- Responsive social feed with post creation, editing, deletion, and media previews.
- Per-post likes, reactions, comments, shares, and bookmarks.
- Feed search, sorting, filters, and post audience selection.
- In-app notifications for supported post interactions.
- User profile page with profile editing, photo and cover upload/removal, and the user's posts.
- Responsive layouts for sign-in, sign-up, feed, and profile pages.

## Technologies

- HTML5
- CSS3
- Vanilla JavaScript (ES modules are not required)
- Browser `LocalStorage`, `SessionStorage`, and Web Crypto APIs

There are no framework, build, or runtime package dependencies.

## Run locally

Serve the project directory using any static-file server. For example, with Python 3:

```powershell
py -m http.server 8000
```

Then open <http://localhost:8000/> in a browser. On systems where `py` is unavailable, use `python -m http.server 8000`. A localhost origin is recommended for consistent browser storage and Web Crypto API behavior. The server only serves static files; the application itself has no backend.

Create a demo account through the sign-up page, then use it to explore the feed and profile. Data is saved in the current browser and is not shared across browsers or devices.

## Project structure

```text
RajabSphere/
├── assets/
│   └── images/
│       ├── rajabsphere-logo.jpg
│       └── social/                  # Demo avatars, post photos, and story photos
├── css/
│   └── style.css                   # Shared page and responsive styles
├── js/
│   ├── auth.js                     # Demo account and session flows
│   ├── post-store.js               # Post and interaction persistence
│   ├── posts.js                    # Feed rendering and interactions
│   ├── profile-store.js            # Per-account profile persistence
│   ├── profile-editor.js           # Profile form and photo handling
│   └── profile.js                  # Profile rendering and post integration
├── home.html
├── index.html
├── profile.html
├── signup.html
├── .gitignore
└── README.md
```

## Data and privacy

This is a portfolio/demo application, not an authentication or social-network service. Demo accounts and sessions are stored in the browser's tab-scoped `sessionStorage`. Account records use a salted PBKDF2-derived verifier rather than storing the entered password, but client-side authentication is not a security boundary and must not be used for real accounts or sensitive data.

Posts, interactions, notifications, feed preferences, and profile data are kept in browser `LocalStorage`. They are local to the browser profile, can be inspected or changed by the user, and may be cleared or limited by the browser. Profile photos are compressed before storage; post attachment previews use temporary object URLs and may not be available after a reload.

Audience controls are demo-only. There is no friend graph or server-enforced access control; Friends posts are restricted to their author in the available demo behavior. Notifications and social interactions do not reach other users.

## Known limitations

- No backend, database, API, real authentication, or synchronization between users/devices.
- No friend relationship model; friend suggestions and related controls are illustrative.
- Browser storage is not suitable for sensitive or production data and can reach storage limits.
- Post media previews rely on temporary object URLs and do not persist across reloads.
- Some navigation and social-network affordances are illustrative rather than connected to a service.
- The sign-in page's "Remember me" and "Forgot password?" controls do not implement persistent login or password recovery.

## Release checklist

- Confirm that you have permission to publish every bundled image and provide attribution where required. The demo feed credits sample photography to [Pexels](https://www.pexels.com/license/).
- Review the applicable image licenses and choose a project license before distributing the repository.
- Do not publish real user data, passwords, private keys, or other credentials in the repository.
