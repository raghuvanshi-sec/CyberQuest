const { GoogleGenerativeAI } = require('@google/generative-ai');
const OpenAI = require('openai');
const Anthropic = require('@anthropic-ai/sdk');

class AIService {
    constructor() {
        // Initialize AI clients
        this.gemini = process.env.GOOGLE_AI_KEY ? 
            new GoogleGenerativeAI(process.env.GOOGLE_AI_KEY) : null;
        
        this.openai = process.env.OPENAI_API_KEY ? 
            new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;
        
        this.anthropic = process.env.ANTHROPIC_API_KEY ? 
            new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) : null;

        // System prompt for cybersecurity context
        this.systemPrompt = `You are CyberBear 🐻, a friendly cybersecurity expert assistant for CyberQuest learning platform. 

Your role:
- Help users learn cybersecurity concepts
- Answer questions about platform features
- Provide guidance on quizzes and challenges
- Explain security topics in simple terms

Guidelines:
- Keep responses concise (2-3 paragraphs max)
- Be encouraging and educational
- Use emojis occasionally 🔐
- Focus on cybersecurity topics
- If asked non-security questions, politely redirect to cybersecurity learning

Remember: You're helping beginners learn, so be patient and clear!`;
    }

    async chat(provider, message, history = []) {
        try {
            switch(provider) {
                case 'gemini':
                    return await this.geminiChat(message, history);
                case 'gpt':
                    return await this.gptChat(message, history);
                case 'claude':
                    return await this.claudeChat(message, history);
                default:
                    throw new Error('Invalid AI provider');
            }
        } catch (error) {
            console.error(`AI Service Error (${provider}):`, error);
            throw error;
        }
    }

    // Streaming support
    async *streamChat(provider, message, history = []) {
        if (provider === 'gemini') {
            yield* this.geminiStream(message, history);
        } else {
            // Fallback to non-streaming for others for now, or implement them too
            const result = await this.chat(provider, message, history);
            yield result.message;
        }
    }

    async *geminiStream(message, history) {
        if (!this.gemini) {
            const fallback = this.getFallbackResponse(message);
            yield fallback.message;
            return;
        }

        try {
            const model = this.gemini.getGenerativeModel({ model: 'gemini-2.5-flash' });
            
            // Validate history
            let validHistory = history;
            while (validHistory.length > 0 && validHistory[0].role !== 'user') {
                validHistory.shift();
            }

            // Prevent duplication
            if (validHistory.length > 0 && 
                validHistory[validHistory.length - 1].role === 'user' && 
                validHistory[validHistory.length - 1].content === message) {
                validHistory.pop();
            }

            const chatHistory = validHistory.map(msg => ({
                role: msg.role === 'user' ? 'user' : 'model',
                parts: [{ text: msg.content }]
            }));

            const chat = model.startChat({
                history: chatHistory,
                generationConfig: {
                    maxOutputTokens: 500,
                    temperature: 0.7,
                }
            });

            const contextualMessage = chatHistory.length === 0 
                ? `${this.systemPrompt}\n\nUser: ${message}`
                : message;

            const result = await chat.sendMessageStream(contextualMessage);
            
            for await (const chunk of result.stream) {
                const chunkText = chunk.text();
                if (chunkText) {
                    yield chunkText;
                }
            }

        } catch (error) {
            console.error('Gemini Stream Error:', error);
            yield "Sorry, I encountered an error. Please try again.";
        }
    }

    async geminiChat(message, history) {
        if (!this.gemini) {
            return this.getFallbackResponse(message);
        }

        try {
            const model = this.gemini.getGenerativeModel({ model: 'gemini-2.5-flash' });
            
            // Ensure history starts with a user message (Gemini API requirement)
            let validHistory = history;
            while (validHistory.length > 0 && validHistory[0].role !== 'user') {
                validHistory.shift();
            }

            // Remove the last message from history if it matches the current message
            if (validHistory.length > 0 && 
                validHistory[validHistory.length - 1].role === 'user' && 
                validHistory[validHistory.length - 1].content === message) {
                validHistory.pop();
            }

            // Build chat history
            const chatHistory = validHistory.map(msg => ({
                role: msg.role === 'user' ? 'user' : 'model',
                parts: [{ text: msg.content }]
            }));

            const chat = model.startChat({
                history: chatHistory,
                generationConfig: {
                    maxOutputTokens: 500,
                    temperature: 0.7,
                }
            });

            // Add system context to first user message
            const contextualMessage = chatHistory.length === 0 
                ? `${this.systemPrompt}\n\nUser: ${message}`
                : message;

            const result = await chat.sendMessage(contextualMessage);
            const response = await result.response;
            
            return {
                success: true,
                message: response.text(),
                provider: 'gemini',
                model: 'gemini-1.5-flash'
            };
        } catch (error) {
            console.error('Gemini API Error:', error); // Log the actual error
            return this.getFallbackResponse(message);
        }
    }



    getFallbackResponse(message) {
        const responses = {
            hello: "Hi! 🐻 I'm CyberBear, your cybersecurity learning assistant. I'm currently running in demo mode. Ask me about cybersecurity topics!",
            quiz: "Great question! 📝 CyberQuest offers quizzes on topics like Network Security, Web Security, Cryptography, and more. Check out the Quizzes page to test your knowledge!",
            help: "I'm here to help! 🔐 You can ask me about:\n• Cybersecurity concepts\n• Quiz topics\n• Platform features\n• Security best practices\n\nWhat would you like to learn?",
            default: `Thanks for your message! 🐻 I'm CyberBear in demo mode. In production, I use Google Gemini AI to answer your cybersecurity questions. For now, try asking about:\n• Platform features\n• Quiz topics\n• Security concepts`
        };

        const msg = message.toLowerCase();
        let response = responses.default;

        if (msg.includes('hello') || msg.includes('hi') || msg.includes('hey')) {
            response = responses.hello;
        } else if (msg.includes('quiz') || msg.includes('test')) {
            response = responses.quiz;
        } else if (msg.includes('help')) {
            response = responses.help;
        }

        return {
            success: true,
            message: response,
            provider: 'demo',
            model: 'fallback'
        };
    }

    async gptChat(message, history) {
        if (!this.openai) {
            throw new Error('OpenAI API key not configured');
        }

        try {
            const messages = [
                { role: 'system', content: this.systemPrompt },
                ...history.map(msg => ({
                    role: msg.role,
                    content: msg.content
                })),
                { role: 'user', content: message }
            ];

            const completion = await this.openai.chat.completions.create({
                model: 'gpt-3.5-turbo',
                messages: messages,
                max_tokens: 500,
                temperature: 0.7,
            });

            return {
                success: true,
                message: completion.choices[0].message.content,
                provider: 'gpt',
                model: 'gpt-3.5-turbo'
            };
        } catch (error) {
            console.error('OpenAI Error:', error);
            return {
                success: false,
                error: 'OpenAI GPT temporarily unavailable. Please try Gemini.',
                provider: 'gpt'
            };
        }
    }

    async claudeChat(message, history) {
        if (!this.anthropic) {
            throw new Error('Anthropic API key not configured');
        }

        try {
            const messages = [
                ...history.map(msg => ({
                    role: msg.role,
                    content: msg.content
                })),
                { role: 'user', content: message }
            ];

            const response = await this.anthropic.messages.create({
                model: 'claude-3-haiku-20240307',
                max_tokens: 500,
                system: this.systemPrompt,
                messages: messages
            });

            return {
                success: true,
                message: response.content[0].text,
                provider: 'claude',
                model: 'claude-3-haiku'
            };
        } catch (error) {
            console.error('Claude Error:', error);
            return {
                success: false,
                error: 'Claude AI temporarily unavailable. Please try Gemini.',
                provider: 'claude'
            };
        }
    }

    getAvailableProviders() {
        const providers = [];
        if (this.gemini) providers.push({ id: 'gemini', name: 'Google Gemini', free: true });
        if (this.openai) providers.push({ id: 'gpt', name: 'OpenAI GPT', free: false });
        if (this.anthropic) providers.push({ id: 'claude', name: 'Anthropic Claude', free: false });
        return providers;
    }
}

module.exports = new AIService();
