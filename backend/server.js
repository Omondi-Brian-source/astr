require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const port = 3000;

// Enable CORS for extension requests
app.use(cors({
    origin: '*', // Allow all origins (for now) to fix extension access
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(bodyParser.json({ limit: '50mb' }));

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const analyzeHandler = async (req, res) => {
    try {
        const { image } = req.body; // Expecting base64 string

        if (!image) {
            return res.status(400).json({ error: 'No image provided' });
        }

        // Remove header if present (e.g., "data:image/png;base64,")
        const base64Data = image.replace(/^data:image\/\w+;base64,/, "");

        // For Gemini 2.5 Pro (requested high performance model)
        const model = genAI.getGenerativeModel({
            model: "gemini-2.5-pro",
            generationConfig: {
                responseMimeType: "application/json"
            },
            safetySettings: [
                { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
                { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_ONLY_HIGH" }, // Allowed for NSFW chat context
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" }
            ]
        });

        const systemPrompt = `
    You are a high-performance conversational copilot for NSFW chat operators.
    Your goal is to generate exactly 2 suggested reply messages based on a screenshot of an active chat.

    ## Input
    - A screenshot of an active chat conversation.

    ## Analysis Requirements (Internal)
    - Reconstruct the latest conversational state.
    - Identify who spoke last, emotional tone, and user intent.
    - Detect implied constraints.

    ## Output Requirements (Strict)
    Return ONLY a JSON object with this exact schema:
    {
      "reply_1": "string",
      "reply_2": "string"
    }

    - No explanations, markdown, or meta commentary.
    - Replies must be human, natural, and continuous with prior messages.
    - Content may range from casual to flirtatious/explicit depending on context.
    - Do NOT ask unnecessary questions.
    - Do NOT repeat prior messages verbatim.
    - If the screenshot is unclear, return best-guess replies.
    `;

        const imagePart = {
            inlineData: {
                data: base64Data,
                mimeType: "image/png",
            },
        };

        const result = await model.generateContent([systemPrompt, imagePart]);
        const response = await result.response;
        const text = response.text();

        res.json(JSON.parse(text));

    } catch (error) {
        console.error('Error analyzing image:', error);
        res.status(500).json({ error: 'Failed to analyze image', details: error.message });
    }
};

app.post('/analyze', analyzeHandler);
app.post('/api/analyze', analyzeHandler);

app.options('/analyze', cors());
app.options('/api/analyze', cors());

app.get('/', (req, res) => {
    res.send('Chat Copilot Backend is running!');
});

// Export the app for Vercel (serverless)
module.exports = app;

// Only start the server if running locally (not imported)
if (require.main === module) {
    app.listen(port, () => {
        console.log(`Server running at http://localhost:${port}`);
    });
}
