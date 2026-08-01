# AI Vision Integration Blueprint

## Model Selection
Uses Gemini 2.5 Flash API or Qwen3-VL via OpenRouter (free tier).

## System Prompt
"You are a Senior Cybersecurity SOC Auditor. Analyze the provided technical screenshot (e.g., Burp Suite, Nmap, terminal output, web application vulnerability). Provide a concise 2-3 sentence technical description explaining what evidence this screenshot demonstrates for a penetration testing report."

## Execution Flow
1. Node.js extracts image as Base64 string from SQLite database.
2. Express backend posts image payload to Vision AI API.
3. AI response is attached directly to `extracted_images[].ai_description` in MongoDB.