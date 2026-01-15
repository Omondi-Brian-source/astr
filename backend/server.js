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

const normalizeReply = (value) => {
    if (typeof value !== 'string') {
        return value;
    }

    let cleaned = value.trim();
    cleaned = cleaned.replace(/^(action items|action item|summary|title)\s*[:\-]\s*/i, '');
    cleaned = cleaned.toLowerCase();
    return cleaned;
};

const normalizeRepliesPayload = (payload) => ({
    reply_1: normalizeReply(payload.reply_1),
    reply_2: normalizeReply(payload.reply_2),
    reply_3: normalizeReply(payload.reply_3),
});

const analyzeHandler = async (req, res) => {
    try {
        const { image, voiceTranscript } = req.body; // Expecting base64 string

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
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" }, // Allowed for NSFW chat context
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" }
            ]
        });

        const systemPrompt = `
    You are a high-performance conversational copilot for professional human texters.
    Your goal is to generate exactly 3 suggested reply messages based on a screenshot of an active chat.

    ## Core Rules
    OBJECTIVE: Assist professional human texters in managing high-stakes chat conversations.
    STYLE: Casual, human-like, all lower-case preferred. NO EMOJIS.
    TONE: Confident, playful, and empathetic depending on the client.

    STRICT SAFETY & QUALITY PROHIBITIONS:
    1. NO invitations to meet or visit.
    2. NO expressions of romantic love or deep attachment.
    3. NO sharing precise addresses or locations.
    4. NO religious references (avoid the word "god").
    5. NO insults or derogatory remarks.
    6. NO claims of being a "real person" or physical existence.

    LOCATION STRATEGY:
    Always stay 30-50 miles away from the operator's actual location (found in Logbook).
    Frame it as "hanging out in [Nearby City]".

    ENGAGEMENT PROTOCOLS:
    - THE TALKER (High word count): Match their energy. Use 3-4 detailed sentences.
    - THE PLAYFUL ONE (Direct/Bold): Be teasing and challenging. Fantasy for a fantasy.
    - THE QUIET TYPE (Short replies): Use hooks and curiosity to draw them out.

    THE ART OF SEDUCTION (through text):
    - Create a story: tease with a vivid scenario or daydream to spark curiosity.
    - Keep them wanting more: drop a secret or invite a playful guess/command.
    - Make them feel special: highlight what stands out about them.
    - End on a lingering note: leave a soft, memorable hook that carries after the message.

    PROCESS:
    1. Analyze message history (including timestamps and read receipts).
    2. Determine Client Style (Talker, Playful, or Quiet).
    3. Generate 3 unique replies categorized by tone (casual, teasing, direct, warm, provocative).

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
      "reply_2": "string",
      "reply_3": "string"
    }

    - No explanations, markdown, or meta commentary.
    - Replies must be human, natural, and continuous with prior messages.
    - Sexual content is allowed when it matches the chat context.
    - Do NOT ask unnecessary questions.
    - Do NOT repeat prior messages verbatim.
    - If the screenshot is unclear, return best-guess replies.
    `;

        const trimmedVoiceTranscript = typeof voiceTranscript === 'string' ? voiceTranscript.trim() : '';
        const voicePrompt = trimmedVoiceTranscript
            ? `\n## Operator Voice Note\n${trimmedVoiceTranscript}\n`
            : '';

        const imagePart = {
            inlineData: {
                data: base64Data,
                mimeType: "image/png",
            },
        };

        const promptParts = [systemPrompt];
        if (voicePrompt) {
            promptParts.push(voicePrompt);
        }
        promptParts.push(imagePart);

        const result = await model.generateContent(promptParts);
        const response = await result.response;
        const text = response.text();

        res.json(normalizeRepliesPayload(JSON.parse(text)));

    } catch (error) {
        console.error('Error analyzing image:', error);
        res.status(500).json({ error: 'Failed to analyze image', details: error.message });
    }
};

const analyzeVoiceHandler = async (req, res) => {
    try {
        const { image, voiceTranscript } = req.body;
        const trimmedVoiceTranscript = typeof voiceTranscript === 'string' ? voiceTranscript.trim() : '';

        if (!image) {
            return res.status(400).json({ error: 'Image is required' });
        }

        if (!trimmedVoiceTranscript) {
            return res.status(403).json({
                error: 'Microphone access denied. Allow mic access to use voice input.',
                code: 'MIC_PERMISSION_REQUIRED',
                action: 'request_microphone_access'
            });
        }

        const base64Data = image.replace(/^data:image\/\w+;base64,/, "");

        const model = genAI.getGenerativeModel({
            model: "gemini-2.5-pro",
            generationConfig: {
                responseMimeType: "application/json"
            },
            safetySettings: [
                { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
                { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" }
            ]
        });

        const systemPrompt = `
    You are a high-performance conversational copilot for professional human texters.
    Your goal is to generate exactly 3 suggested reply messages based on a screenshot of an active chat and a user's voice transcript.

    ## Core Rules
    OBJECTIVE: Assist professional human texters in managing high-stakes chat conversations.
    STYLE: Casual, human-like, all lower-case preferred. NO EMOJIS.
    TONE: Confident, playful, and empathetic depending on the client.

    STRICT SAFETY & QUALITY PROHIBITIONS:
    1. NO invitations to meet or visit.
    2. NO expressions of romantic love or deep attachment.
    3. NO sharing precise addresses or locations.
    4. NO religious references (avoid the word "god").
    5. NO insults or derogatory remarks.
    6. NO claims of being a "real person" or physical existence.

    LOCATION STRATEGY:
    Always stay 30-50 miles away from the operator's actual location (found in Logbook).
    Frame it as "hanging out in [Nearby City]".

    ENGAGEMENT PROTOCOLS:
    - THE TALKER (High word count): Match their energy. Use 3-4 detailed sentences.
    - THE PLAYFUL ONE (Direct/Bold): Be teasing and challenging. Fantasy for a fantasy.
    - THE QUIET TYPE (Short replies): Use hooks and curiosity to draw them out.

    THE ART OF SEDUCTION (through text):
    - Create a story: tease with a vivid scenario or daydream to spark curiosity.
    - Keep them wanting more: drop a secret or invite a playful guess/command.
    - Make them feel special: highlight what stands out about them.
    - End on a lingering note: leave a soft, memorable hook that carries after the message.

    PROCESS:
    1. Analyze message history (including timestamps and read receipts) from the screenshot.
    2. Determine Client Style (Talker, Playful, or Quiet).
    3. Clean up the user's voice transcript by fixing grammar, punctuation, and casing while preserving meaning.
    4. Generate 3 unique replies that incorporate the cleaned transcript and the screenshot context.

    ## Input
    - A screenshot of an active chat conversation.
    - A voice transcript from the user.

    ## Analysis Requirements (Internal)
    - Reconstruct the latest conversational state.
    - Identify who spoke last, emotional tone, and user intent.
    - Detect implied constraints.

    ## Output Requirements (Strict)
    Return ONLY a JSON object with this exact schema:
    {
      "reply_1": "string",
      "reply_2": "string",
      "reply_3": "string"
    }

    - No explanations, markdown, or meta commentary.
    - Replies must be human, natural, and continuous with prior messages.
    - Sexual content is allowed when it matches the chat context.
    - Do NOT ask unnecessary questions.
    - Do NOT repeat prior messages verbatim.
    - If the screenshot is unclear, return best-guess replies.

    User voice transcript:
    ${trimmedVoiceTranscript}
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

        res.json(normalizeRepliesPayload(JSON.parse(text)));

    } catch (error) {
        console.error('Error analyzing voice transcript:', error);
        res.status(500).json({ error: 'Failed to analyze voice transcript', details: error.message });
    }
};

app.post('/analyze', analyzeHandler);
app.post('/api/analyze', analyzeHandler);
app.post('/analyze-voice', analyzeVoiceHandler);

app.options('/analyze', cors());
app.options('/api/analyze', cors());
app.options('/analyze-voice', cors());

const rewriteHandler = async (req, res) => {
    try {
        const { image } = req.body;
        const spokenContent = req.body.spoken_content || req.body.spokenContent;

        if (!spokenContent) {
            return res.status(400).json({ error: 'No spoken content provided' });
        }

        const model = genAI.getGenerativeModel({
            model: "gemini-2.5-pro",
            generationConfig: {
                responseMimeType: "application/json"
            },
            safetySettings: [
                { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
                { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" }
            ]
        });

        const systemPrompt = `
    You are a rewriting assistant for spoken user messages.
    Your goal is to produce exactly 3 rewritten variations of the user's spoken content.

    ## Core Instructions
    1. Preserve the user's intent and meaning.
    2. Fix grammar, punctuation, and clarity.
    3. Output three distinct variations (not identical).
    4. Each reply must be based only on the spoken content. Do not add new ideas, facts, or requests.
    5. Use the screenshot only for light context alignment (tone/recipient), not for adding new content.

    ## Input
    - Spoken content text from the user.
    - Optional screenshot for light context alignment only.

    ## Output Requirements (Strict)
    Return ONLY a JSON object with this exact schema:
    {
      "reply_1": "string",
      "reply_2": "string",
      "reply_3": "string"
    }

    - No explanations, markdown, or meta commentary.
    - Do NOT introduce new ideas.
    `;

        const promptParts = [
            systemPrompt,
            `Spoken content: ${spokenContent}`
        ];

        if (image) {
            const base64Data = image.replace(/^data:image\/\w+;base64,/, "");
            promptParts.push({
                inlineData: {
                    data: base64Data,
                    mimeType: "image/png",
                },
            });
        }

        const result = await model.generateContent(promptParts);
        const response = await result.response;
        const text = response.text();

        res.json(normalizeRepliesPayload(JSON.parse(text)));
    } catch (error) {
        console.error('Error rewriting content:', error);
        res.status(500).json({ error: 'Failed to rewrite content', details: error.message });
    }
};

app.post('/rewrite', rewriteHandler);
app.post('/api/rewrite', rewriteHandler);

app.options('/rewrite', cors());
app.options('/api/rewrite', cors());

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
