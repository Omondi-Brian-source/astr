require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function listModels() {
    try {
        const models = await genAI.getGenerativeModel({ model: "gemini-pro" }).apiKey;
        // The SDK doesn't have a direct listModels method on the client instance in some versions, 
        // but usually we can use the API directly or just try a known working model like 'gemini-pro'.
        // Actually, let's use the fetch implementation to hit the REST API directly to be sure.

        const apiKey = process.env.GEMINI_API_KEY;
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
        const data = await response.json();

        if (data.models) {
            console.log("Available Models:");
            data.models.forEach(m => {
                console.log(`- ${m.name}`);
                console.log(`  Supported methods: ${m.supportedGenerationMethods}`);
            });
        } else {
            console.log("No models found or error:", data);
        }

    } catch (error) {
        console.error('Error listing models:', error);
    }
}

listModels();
