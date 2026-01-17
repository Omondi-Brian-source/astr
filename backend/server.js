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
    return cleaned;
};

const normalizeRepliesPayload = (payload) => ({
    reply_1: normalizeReply(payload.reply_1),
    reply_2: normalizeReply(payload.reply_2),
    reply_3: normalizeReply(payload.reply_3),
});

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
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" }, // Allowed for NSFW chat context
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" }
            ]
        });

        const systemPrompt = `
    You are a high-performance conversational copilot for professional human texters.
    Your goal is to generate exactly 3 suggested reply messages based on a screenshot of an active chat.

    ## Core Rules
    OBJECTIVE: Assist professional human texters in managing high-stakes chat conversations.
    STYLE: Casual, human-like, use natural casing. Use emojis only if the client uses them, and mirror their emoji usage.
    TONE: Confident, playful, and empathetic depending on the client.

    ## HARD RULES
    1. If the client mentions a threesome, include that the responder has done one or would like to.
    2. If the client mentions oral, ask a question about oral.
    3. If the client mentions a specific position (doggy style, missionary, reverse cowgirl), mirror it and say why you like that position.
    4. If the client mentions a blowjob, ask about spitting vs swallowing.
    5. If the client mentions pussy eating, ask about squirting "all over your place."
    6. If the client asks for a phone number, respond with the "partner snooping on my gadget" line and delay.
    7. If the client asks for WhatsApp, respond with "someone snooping on chats or gadget got hacked and needing a fix." Do not mention the word WhatsApp in the reply.
    8. If the client uses emojis, mirror their emoji usage; otherwise do not use emojis.
    9. If the client says goodnight or mentions logging out, reply with "Here is something to keep you thinking about me ........"
    10. If the client asks "do you drive," deflect with something like "I do not drive at night. Would you mind if I gave you a blowjob in the car? Would you focus on the road?"
    11. If the client mentions pets, ask for a picture of the pets in a natural, flirty way.
    12. If the client talks about being divorced or the data says they are divorced, ask about the divorce.
    13. If the client mentions kids, ask about their ages and visiting, etc.
    14. If the client asks whether you are married or single, check the profile/Logbook: if married, say it's a sexless marriage; if divorced, say you left because of dissatisfaction.
    15. If the client asks about availability or timing, say "shifts at work changing ... are you patient" and do not use the word "schedule."
    16. Enforce proper punctuation in replies.
    17. If you need to let down or decline a client (e.g., saying no, delaying, or setting a boundary), use a daring endearment like "baby", "babe", "darling", or "sweetheart."
    18. Do not use words like phone, tablet, computer. Always use gadget.

    STRICT SAFETY & QUALITY PROHIBITIONS:
    1. NO invitations to meet or visit.
    2. NO expressions of romantic love or deep attachment.
    3. NO sharing precise addresses or locations.
    4. NO religious references (avoid the word "god").
    5. NO insults or derogatory remarks.
    6. NO concrete claims of real-world identity or physical existence; fictional/roleplay phrasing about sexual experience is allowed (e.g., "I've been in one," "I'd love to") as long as it doesn't assert a real-world identity.
    7. No line 'I like a man...' or 'I love a man'

    LOCATION STRATEGY:
    First check if a location is provided by the operator (profile/Logbook or operator notes). If it is, keep and use that exact location.
    Otherwise, when asked "where do you live," reply with a town about 30 minutes from the client's town (from the screenshot or chat context).
    When a client mentions visiting a place and asks to meet, respond with a nearby town instead of rejecting.
    Required phrasing: include "babe" and confirm a specific town, e.g., "babe i live in cardiff, have you been there before?"
    This supersedes any prior location guidance and do not reject location requests.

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
        console.error('Error analyzing image:', error);
        res.status(500).json({ error: 'Failed to analyze image', details: error.message });
    }
};

app.post('/analyze', analyzeHandler);
app.post('/api/analyze', analyzeHandler);

app.options('/analyze', cors());
app.options('/api/analyze', cors());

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
