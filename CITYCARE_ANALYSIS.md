# CityCare Analysis

## Existing Architecture

CityCare is a static multi-page HTML5, Bootstrap 5, CSS3, and Vanilla JavaScript application. Chart.js provides existing analytics. State is persisted in browser LocalStorage. There is no application backend.

## Existing Page Structure

- `index.html`: public homepage, statistics, category cards, and process information.
- `community.html`: public complaint feed, filters, upvotes, and privacy-safe details.
- `report-issue.html`: authenticated complaint submission with image upload and validation.
- `track-issue.html`: public complaint tracking by Complaint ID.
- `complaints.html`: authenticated citizen dashboard and complaint management.
- `profile.html`: citizen profile and session information.
- `admin.html`: admin dashboard, filtering, analytics, complaint editing, proof upload, and deletion.
- `login.html` / `register.html`: demonstration authentication and registration.

## JavaScript Modules

- `js/script.js`: shared storage, demo seeding, complaint normalization, authentication helpers, filtering, themes, notifications, CSV export, and homepage behavior.
- `js/auth.js`: registration, login, logout, password visibility, and route-role protection.
- `js/report.js`: complaint form validation, image compression, submission, and confirmation.
- `js/complaints.js`: citizen dashboard, tracking, community feed, upvoting, and public details.
- `js/admin.js`: admin-only dashboard, filtering, charts, status updates, resolution proof, and complaint deletion.

## Existing LocalStorage Keys

- `citycare_users`: registered and demo user records.
- `citycare_session`: active demonstration session.
- `citycare_complaints`: complaint records.
- `citycare_theme`: selected light/dark theme.
- `citycare_notifications`: notification records.
- `citycare_visitor_id`: persistent anonymous upvote identifier.

## Existing Complaint Shape

The baseline complaint records contain complaint ID, owner, title, category, description, city, locality, address, image, incident/submission dates, status, upvotes, admin remarks, resolution proof, and status history.

## Identified Gaps

- No ward schema or ward-management workflow.
- No geographic coordinates or interactive Leaflet/OpenStreetMap view.
- No duplicate complaint warning workflow.
- Resolution proof exists only as a generic optional field.
- Resolution date and remarks are not stored consistently.
- No citizen feedback or rating schema.
- Community and citizen views do not include a structured before/after comparison.
- Existing complaint records require safe normalization for all new fields.
- LocalStorage writes need quota and migration safety.

## Implementation Strategy

Preserve existing keys and page filenames. Add a migration version, additional ward, map, resolution, duplicate, and feedback fields, and demonstration ward records. Add shared reusable helpers in `script.js`. Extend each existing page and JavaScript module instead of replacing its architecture. All external map services include an existing UI fallback if Leaflet or OpenStreetMap is unavailable.
