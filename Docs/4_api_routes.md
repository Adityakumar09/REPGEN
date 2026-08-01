# Express.js Backend Endpoints

1. `POST /api/reports/upload`
   - Handles multipart upload of `.ctb` file using `multer`.
   - Calls `cherrytree_parser.js` to extract nodes and image BLOBs.
   - Saves initial findings structure into MongoDB `ReportDraft`.
   - Triggers async AI vision enrichment for extracted images.

2. `GET /api/reports/:id`
   - Fetches a full report draft populated with findings and image descriptions.

3. `PUT /api/reports/:id/findings/:findingId`
   - Updates title, CVSS score, severity, remediation, or AI image descriptions during triage.

4. `POST /api/reports/:id/export-pdf`
   - Spins up Puppeteer instance.
   - Navigates to local React print route (`http://localhost:3000/print/:id`).
   - Generates A4 PDF output with margins and custom headers/footers.