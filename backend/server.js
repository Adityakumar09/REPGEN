require('dotenv').config();
const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const parseCherryTree = require('./utils/cherrytree_parser');

const app = express();
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-3.6-flash" });

app.use(cors());
app.use(express.json({ limit: '50mb' }));

const upload = multer({ dest: 'uploads/' });

// --- LOCAL STORAGE DATABASE ---
const DB_FILE = path.join(__dirname, 'enriched_db.json');
const loadDB = () => fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) : {};
const saveDB = (data) => fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));

// Helper: Sleep function for API rate limits
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

app.post('/api/upload', upload.single('ctb_file'), (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });
        const parsedData = parseCherryTree(req.file.path);
        
        // Check local DB to see if we already enriched these nodes previously
        const db = loadDB();
        const dataWithCache = parsedData.map(node => {
            if (db[node.title]) {
                return { ...node, ai_data: db[node.title] };
            }
            return node;
        });

        res.json({ message: 'Successfully parsed', total_nodes: dataWithCache.length, data: dataWithCache });
    } catch (error) {
        res.status(500).json({ error: 'Failed to extract CTB data.' });
    }
});

app.post('/api/enrich', async (req, res) => {
    const { title, content, images, requested_severity, requested_title } = req.body;
    if (!content) return res.status(400).json({ error: 'No content to analyze.' });

    const targetTitle = requested_title || title;
    
    // FIX: Declare imageCount BEFORE using it in the console.log
    const imageCount = images ? images.length : 0;
    
    let severityInstruction = "4. REALISTIC SCORING: Assign an accurate CVSS v3.1 score and Severity based on standard metrics.";
    if (requested_severity) {
        severityInstruction = `4. SEVERITY OVERRIDE: The user has explicitly set the severity to "${requested_severity}". You MUST output "${requested_severity}" in the severity field and calculate a CVSS v3.1 score that aligns with this tier.`;
    }

    console.log(`[+] Analyzing: "${targetTitle}" with ${imageCount} images...`);

    // Dynamically force the AI to see exactly how many captions we need in the schema
    const captionPlaceholders = imageCount > 0 
        ? Array.from({ length: imageCount }, (_, i) => `"User-friendly explanation for Image ${i + 1}"`).join(',\n              ')
        : `""`;

    const promptParts = [
        `You are a Senior Web Application Security Auditor writing a Level-1 VAPT report.
        CRITICAL INSTRUCTIONS:
        1. TITLE PRESERVATION: The vulnerability is titled "${targetTitle}". You MUST use this EXACT string in the "title" field.
        2. SUGGESTED TITLES: Provide 2 alternative, highly professional titles.
        3. LASER FOCUS: Analyze ONLY for the vulnerability indicated by the title "${targetTitle}".
        ${severityInstruction}
        5. CONCISE ARRAYS (2-4 POINTS MAX): The "impact" and "recommendation" fields MUST be arrays of strings. Provide 2 to 4 short bullet items.
        6. POC CAPTIONS (STRICT REQUIREMENT): You are receiving exactly ${imageCount} screenshots. You MUST provide an array of EXACTLY ${imageCount} captions. If there are 3 images, there MUST be 3 captions. Do not combine them.
        
        Return ONLY a valid JSON object matching this exact schema:
        {
          "vulnerability": {
            "title": "${targetTitle}",
            "suggested_titles": ["Alternative 1", "Alternative 2"],
            "severity": "CRITICAL, HIGH, MEDIUM, LOW, or INFORMATIONAL",
            "cvss_score": 0.0,
            "cwe_id": "CWE-XXX",
            "description": "Clear, professional description...",
            "impact": ["Point 1", "Point 2"],
            "recommendation": ["Step 1", "Step 2"],
            "affected_endpoints": ["URL 1", "URL 2"],
            "poc_captions": [
              ${captionPlaceholders}
            ]
          }
        }
        Raw Content to Analyze:
        ${content}`
    ];

    if (images && images.length > 0) {
        images.forEach(img => {
            promptParts.push({ inlineData: { data: img.base64.split(',')[1], mimeType: "image/png" } });
        });
    }

    let retries = 3;
    let structuredData = null;

    while (retries > 0) {
        try {
            const result = await model.generateContent(promptParts);
            let aiResponse = result.response.text().replace(/```json/g, '').replace(/```/g, '').trim();
            structuredData = JSON.parse(aiResponse);
            
            // Fallback: If AI still misses captions, pad the array so the frontend doesn't crash
            if (structuredData.vulnerability.poc_captions && structuredData.vulnerability.poc_captions.length < imageCount) {
                while (structuredData.vulnerability.poc_captions.length < imageCount) {
                    structuredData.vulnerability.poc_captions.push("Proof of concept evidence.");
                }
            }
            break; 
        } catch (error) {
            if (error.status === 429) {
                console.log(`[-] API Rate Limited (429). Waiting 65 seconds for quota reset... (${retries} attempts left)`);
                await sleep(65000); 
                retries--;
            } else {
                console.error('[-] AI Enrichment Error:', error);
                return res.status(500).json({ error: 'AI Analysis failed.' });
            }
        }
    }

    if (!structuredData) return res.status(500).json({ error: 'Failed after retries due to rate limits.' });

    const db = loadDB();
    db[targetTitle] = structuredData.vulnerability;
    saveDB(db);

    res.json({ success: true, enrichedData: structuredData });
});

app.listen(5000, () => console.log(`[+] VAPT Backend running on http://localhost:5000`));