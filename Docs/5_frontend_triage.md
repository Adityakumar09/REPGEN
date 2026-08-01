# React Dashboard Architecture

## Components
1. `UploadZone`: Drag-and-drop component for `.ctb` files with upload progress indicator.
2. `TriageLayout`: Two-pane interface mimicking an active security audit report.
   - Left Sidebar: Interactive tree view listing all parsed CherryTree nodes with status badges (Pending/Reviewed).
   - Right Main Panel: Rich text editor displaying matched KB remediations, CVSS score controls, and inline Base64 images with AI captions.
3. `PrintView`: Clean print route (`/print/:id`) without UI elements or buttons. Styled with `@media print` rules for page break controls.