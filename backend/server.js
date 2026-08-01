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

// Primary and Fallback AI Models
const PRIMARY_MODEL = "gemini-3.6-flash";
const FALLBACK_MODELS = [
    "gemini-2.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-2.5-pro"
];

app.use(cors());
app.use(express.json({ limit: '50mb' }));

const upload = multer({ dest: 'uploads/' });

// --- LOCAL STORAGE DATABASE ---
const DB_FILE = path.join(__dirname, 'enriched_db.json');
const loadDB = () => fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) : {};
const saveDB = (data) => fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Helper: Try executing AI model with multi-model fallback strategy
async function generateWithFallback(promptParts) {
    const modelsToTry = [PRIMARY_MODEL, ...FALLBACK_MODELS];
    
    for (const modelName of modelsToTry) {
        try {
            console.log(`[+] Attempting generation with model: ${modelName}`);
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent(promptParts);
            return result.response.text();
        } catch (error) {
            console.warn(`[-] Model ${modelName} failed with status: ${error.status || error.message}. Trying next fallback...`);
            if (error.status === 429) {
                await sleep(2000); // Short delay before attempting fallback model
            }
        }
    }
    throw new Error("All AI Models (Primary + Fallbacks) exhausted or rate-limited.");
}

app.post('/api/upload', upload.single('ctb_file'), (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });
        const parsedData = parseCherryTree(req.file.path);
        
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
    const imageCount = images ? images.length : 0;
    
    let severityInstruction = "4. REALISTIC SCORING: Assign an accurate CVSS v3.1 score and Severity based on standard metrics.";
    if (requested_severity) {
        severityInstruction = `4. SEVERITY OVERRIDE: Set severity to "${requested_severity}" and adjust CVSS v3.1 score to match.`;
    }

    console.log(`[+] Analyzing: "${targetTitle}" (${imageCount} images)...`);

    const captionPlaceholders = imageCount > 0 
        ? Array.from({ length: imageCount }, (_, i) => `"User-friendly explanation for Image ${i + 1}"`).join(',\n              ')
        : `""`;

    const promptParts = [
        `You are a Senior Web Application Security Auditor writing a Level-1 VAPT report.
        CRITICAL INSTRUCTIONS:
        1. TITLE PRESERVATION: The vulnerability is titled "${targetTitle}". Use this EXACT string in "title".
        2. SUGGESTED TITLES: Provide 2 alternative professional titles in "suggested_titles".
        3. LASER FOCUS: Analyze ONLY for the vulnerability indicated by "${targetTitle}".
        ${severityInstruction}
        5. CONCISE ARRAYS (2-4 POINTS MAX): "impact" and "recommendation" MUST be arrays of 2 to 4 short, actionable bullet points.
        6. POC CAPTIONS: You MUST provide an array of EXACTLY ${imageCount} captions matching the images.
        
        Return ONLY valid JSON matching this schema:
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

    try {
        const rawAiResponse = await generateWithFallback(promptParts);
        let cleanedResponse = rawAiResponse.replace(/```json/g, '').replace(/```/g, '').trim();
        const structuredData = JSON.parse(cleanedResponse);

        // Fallback array padding if captions count mismatches
        if (structuredData.vulnerability.poc_captions && structuredData.vulnerability.poc_captions.length < imageCount) {
            while (structuredData.vulnerability.poc_captions.length < imageCount) {
                structuredData.vulnerability.poc_captions.push("Proof of concept evidence.");
            }
        }

        const db = loadDB();
        db[targetTitle] = structuredData.vulnerability;
        saveDB(db);

        res.json({ success: true, enrichedData: structuredData });

    } catch (error) {
        console.error('[-] AI Pipeline Failed:', error.message);
        res.status(500).json({ error: 'AI Enrichment failed across all models.' });
    }
});

app.listen(5000, () => console.log(`[+] VAPT Backend running on http://localhost:5000`));