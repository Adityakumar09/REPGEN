# Project: VAPT Report Auto-Generator
## Tech Stack: MERN (MongoDB, Express, React, Node.js), better-sqlite3, Puppeteer

## Core Objective
Build a full-stack web application that automates Cybersecurity Vulnerability Assessment and Penetration Testing (VAPT) reporting. The system ingests CherryTree (.ctb) SQLite databases, extracts nodes and images, maps them against a vulnerability knowledge base, allows manual triage via a React interface, and exports a finalized PDF using Puppeteer.

## Key Workflows
1. Upload & Parse: Upload .ctb file -> parse SQLite `node` and `image` tables -> convert image BLOBs to Base64.
2. AI & KB Enrichment: Match CherryTree node titles against MongoDB Knowledge Base (CVSS, remediations) and send extracted images to Vision AI (Gemini 2.5 / Qwen-VL) for evidence captioning.
3. Interactive Triage: React dashboard styled like a live report draft where auditors edit findings, review AI descriptions, and adjust CVSS scores.
4. Export: Render finalized report to HTML/CSS and use Puppeteer to print a formatted PDF with page breaks.