// CyberBear AI Chatbot - Client Side
class CyberBearChat {
    constructor() {
        this.chat = null;
        this.button = null;
        this.messages = [];
        this.currentProvider = 'gemini';
        this.isLoading = false;
        this.init();
    }

    init() {
        // Create chat UI
        this.createChatUI();
        // Load chat history
        this.loadHistory();
        // Set up event listeners
        this.setupEventListeners();
    }

    createChatUI() {
        // Create floating button
        this.button = document.createElement('button');
        this.button.className = 'cyberbear-button';
        this.button.innerHTML = '🐻';
        this.button.setAttribute('aria-label', 'Open CyberBear Chat');
        document.body.appendChild(this.button);

        // Create chat window
        this.chat = document.createElement('div');
        this.chat.className = 'cyberbear-chat';
        this.chat.innerHTML = `
            <div class="chat-header">
                <h3><span>🐻</span> CyberBear</h3>
                <button class="chat-close" aria-label="Close chat">×</button>
            </div>
            <div class="chat-ai-selector">
                <label for="ai-provider">AI Model:</label>
                <select id="ai-provider">
                    <option value="gemini">Google Gemini (Free)</option>
                    <option value="gpt">OpenAI GPT</option>
                    <option value="claude">Anthropic Claude</option>
                </select>
            </div>
            <div class="chat-messages" id="chat-messages"></div>
            <div class="chat-input">
                <textarea id="chat-input-field" placeholder="Ask me about cybersecurity..." rows="1"></textarea>
                <button class="chat-send-btn" id="chat-send-btn">Send</button>
            </div>
        `;
        document.body.appendChild(this.chat);

        // Add welcome message
        this.addMessage('ai', 'Hello! I\'m CyberBear 🐻, your cybersecurity learning assistant. Ask me anything about cybersecurity, quizzes, or the platform!');
    }

    setupEventListeners() {
        // Toggle chat
        this.button.addEventListener('click', () => this.toggleChat());
        this.chat.querySelector('.chat-close').addEventListener('click', () => this.toggleChat());

        // AI provider change
        const providerSelect = document.getElementById('ai-provider');
        providerSelect.addEventListener('change', (e) => {
            this.currentProvider = e.target.value;
            this.addMessage('ai', `Switched to ${e.target.selectedOptions[0].text}! 🔄`);
        });

        // Send message
        const sendBtn = document.getElementById('chat-send-btn');
        const input = document.getElementById('chat-input-field');

        sendBtn.addEventListener('click', () => this.sendMessage());
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // Auto-resize textarea
        input.addEventListener('input', () => {
            input.style.height = 'auto';
            input.style.height = Math.min(input.scrollHeight, 100) + 'px';
        });
    }

    toggleChat() {
        this.chat.classList.toggle('open');
        if (this.chat.classList.contains('open')) {
            document.getElementById('chat-input-field').focus();
        }
    }

    addMessage(type, content) {
        const messagesContainer = document.getElementById('chat-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;

        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.textContent = type === 'user' ? '👤' : '🐻';

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.textContent = content;

        messageDiv.appendChild(avatar);
        messageDiv.appendChild(contentDiv);
        messagesContainer.appendChild(messageDiv);

        // Auto-scroll to bottom
        messagesContainer.scrollTop = messagesContainer.scrollHeight;

        //Store in chat history
        this.messages.push({ role: type, content: content });
        this.saveHistory();
    }

    showTypingIndicator() {
        const messagesContainer = document.getElementById('chat-messages');
        const typingDiv = document.createElement('div');
        typingDiv.className = 'message ai';
        typingDiv.id = 'typing-indicator';
        
        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.textContent = '🐻';

        const indicator = document.createElement('div');
        indicator.className = 'typing-indicator';
        indicator.innerHTML = '<span></span><span></span><span></span>';

        typingDiv.appendChild(avatar);
        typingDiv.appendChild(indicator);
        messagesContainer.appendChild(typingDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    removeTypingIndicator() {
        const indicator = document.getElementById('typing-indicator');
        if (indicator) {
            indicator.remove();
        }
    }

    async sendMessage() {
        const input = document.getElementById('chat-input-field');
        const sendBtn = document.getElementById('chat-send-btn');
        const message = input.value.trim();

        if (!message || this.isLoading) return;

        // Add user message
        this.addMessage('user', message);
        input.value = '';
        input.style.height = 'auto';

        // Disable input while loading
        this.isLoading = true;
        sendBtn.disabled = true;
        input.disabled = true;

        // Create placeholder for AI response
        // We bypass addMessage to allow direct streaming updates
        const messagesContainer = document.getElementById('chat-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message ai';
        
        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.textContent = '🐻';

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.textContent = ''; // Start empty

        messageDiv.appendChild(avatar);
        messageDiv.appendChild(contentDiv);
        messagesContainer.appendChild(messageDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;

        try {
            const response = await fetch('/api/chat/stream', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: message,
                    provider: this.currentProvider,
                    history: this.messages.slice(-10)
                })
            });

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let fullResponse = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value, { stream: true });
                const lines = chunk.split('\n\n');
                
                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        const dataStr = line.replace('data: ', '').trim();
                        if (dataStr === '[DONE]') break;
                        
                        try {
                            const data = JSON.parse(dataStr);
                            if (data.chunk) {
                                contentDiv.textContent += data.chunk;
                                fullResponse += data.chunk;
                                messagesContainer.scrollTop = messagesContainer.scrollHeight;
                            } else if (data.error) {
                                contentDiv.textContent += ` [Error: ${data.error}]`;
                            }
                        } catch (e) {
                            // ignore parse error for partial chunks
                        }
                    }
                }
            }
            
            // Save to history
            this.messages.push({ role: 'user', content: message });
            this.messages.push({ role: 'ai', content: fullResponse });
            this.saveHistory();

        } catch (error) {
            console.error('Chat error:', error);
            contentDiv.textContent += ' ❌ Network error. Please check your connection.';
        } finally {
            this.isLoading = false;
            sendBtn.disabled = false;
            input.disabled = false;
            input.focus();
        }
    }

    saveHistory() {
        try {
            localStorage.setItem('cyberbear_history', JSON.stringify(this.messages.slice(-20)));
        } catch (e) {
            console.error('Failed to save chat history:', e);
        }
    }

    loadHistory() {
        try {
            const saved = localStorage.getItem('cyberbear_history');
            if (saved) {
                const history = JSON.parse(saved);
                const messagesContainer = document.getElementById('chat-messages');
                
                // Clear welcome message before loading history
                messagesContainer.innerHTML = '';
                
                history.forEach(msg => {
                    this.addMessage(msg.role, msg.content);
                });
            }
        } catch (e) {
            console.error('Failed to load chat history:', e);
        }
    }
}

// Initialize chatbot when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.cyberBearChat = new CyberBearChat();
    });
} else {
    window.cyberBearChat = new CyberBearChat();
}
