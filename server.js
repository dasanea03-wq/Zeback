import express from 'express';
import cors from 'cors';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';

// --- Configuration ---
const app = express();
// Use the PORT provided by Render, default to 5000 for local testing
const port = process.env.PORT || 5000; 

// Setup for ES module style directory resolution
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// The SDK automatically reads the GEMINI_API_KEY from the environment
// (Set this on the Render dashboard!)
const ai = new GoogleGenAI({}); 
const model = "gemini-1.5-flash";

// --- Middleware ---
// Enable CORS for cross-origin requests from your frontend
app.use(cors()); 
app.use(express.json());

// --- Serve Frontend (Optional: If you deploy your HTML on the same service) ---
// This serves your 'nishal ZenoAi.html' file when accessing the root URL
app.use(express.static(__dirname));
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'nishal ZenoAi.html'));
});


// --- Chat Endpoint (/chat) ---
app.post("/chat", async (req, res) => {
    const userMsg = req.body.message ? req.body.message.trim() : '';

    if (!userMsg) {
        return res.status(400).json({ error: "⚠️ Empty message." });
    }

    // Set headers for Server-Sent Events (SSE)
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
    });

    try {
        const responseStream = await ai.models.generateContentStream({
            model: model,
            contents: [{ role: "user", parts: [{ text: userMsg }] }],
        });

        for await (const chunk of responseStream) {
            const token = chunk.text;
            if (token) {
                // Send data in SSE format: data: {JSON payload}\n\n
                const payload = JSON.stringify({ token: token });
                res.write(`data: ${payload}\n\n`);
            }
        }
        
        // Signal the end of the stream
        res.write('data: [DONE]\n\n');

    } catch (error) {
        console.error("Gemini API Error:", error);
        // Send error back to frontend via SSE
        const errorPayload = JSON.stringify({ error: `Server Error: ${error.message}` });
        res.write(`data: ${errorPayload}\n\n`);
    } finally {
        res.end(); // Close the connection
    }
});


// --- Start Server ---
app.listen(port, () => {
    console.log(`🚀 Node.js Backend listening on port ${port}`);
});
