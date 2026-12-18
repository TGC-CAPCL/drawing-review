# TGC Drawing Review (pilot)

Phase 0 prototype of the Garrett Construction drawing-review platform: open a set-vs-set review,
decide on each finding (Agree / Not an issue / Needs info), and turn agreed findings into RFI drafts.

- Live site: GitHub Pages from `main` (root).
- Plain HTML, CSS and JavaScript. No build step: edit and push.
- **Sample data only.** This repository and its site are public, so they never hold drawings,
  real findings, pricing or people's decisions. Real reviews load after Microsoft sign-in, from
  Garrett's SharePoint, in Phase 1.
- Decisions in the prototype save in the viewer's browser (localStorage) only.

Rules: Claude prepares, a person decides. Nothing is sent to subcontractors, owners or architects
from this site. Procore and Sage Intacct remain the systems of record.

Files: `index.html` (shell), `assets/app.css`, `assets/app.js` (router and screens),
`assets/data.js` (sample data).
