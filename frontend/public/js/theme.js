// Theme Management
(function() {
    // 1. Initialize Theme on Load
    const savedColor = localStorage.getItem('accentColor') || '#00ff88';
    const savedPreset = localStorage.getItem('themePreset') || 'cyber';
    const savedAnim = localStorage.getItem('enableAnimations') !== 'false';

    applyTheme(savedColor, savedPreset);

    // 2. Expose global functions for Settings page
    window.setTheme = function(color, preset) {
        if(color) localStorage.setItem('accentColor', color);
        if(preset) localStorage.setItem('themePreset', preset);
        
        const newColor = color || localStorage.getItem('accentColor') || '#00ff88';
        const newPreset = preset || localStorage.getItem('themePreset') || 'cyber';
        
        applyTheme(newColor, newPreset);
        
        // Update UI active state if on profile page
        const options = document.querySelectorAll('.color-option');
        if (options.length) {
            options.forEach(opt => {
                opt.classList.toggle('active', opt.getAttribute('style').includes(newColor));
            });
        }
    };

    window.toggleAnimations = function(enabled) {
        localStorage.setItem('enableAnimations', enabled);
        window.dispatchEvent(new CustomEvent('theme-changed', { detail: { animations: enabled } }));
    };

    // 3. Apply Theme Logic
    function applyTheme(color, preset) {
        const styleId = 'theme-override';
        let style = document.getElementById(styleId);
        if (!style) {
             style = document.createElement('style');
             style.id = styleId;
             document.head.appendChild(style);
        }
        
        // Define Theme Presets
        const presets = {
            cyber: { // Default (Blue/Cyberpunk)
                bg: 'linear-gradient(135deg, #0a0e27 0%, #1a1f3a 100%)',
                card: 'rgba(26, 31, 58, 0.7)',
                nav: 'rgba(26, 31, 58, 0.95)',
                text: '#e0e6ff',
                subtext: '#b4bae0',
                border: 'rgba(0, 255, 136, 0.2)'
            },
            dark: { // Flat Dark (Minimalist)
                bg: '#121212',
                card: '#1e1e1e',
                nav: '#1e1e1e',
                text: '#ffffff',
                subtext: '#a0a0a0',
                border: '#333333'
            },
            dracula: { // Dracula (Vampire)
                bg: '#282a36',
                card: 'rgba(68, 71, 90, 0.8)', // #44475a
                nav: '#44475a',
                text: '#f8f8f2',
                subtext: '#bd93f9', // Purpleish
                border: '#6272a4'
            }
        };

        const theme = presets[preset] || presets.cyber;

        // Dynamic CSS Overrides
        style.innerHTML = `
            :root { --accent: ${color}; }
            
            /* Theme Preset Overrides */
            body { 
                background: ${theme.bg} !important; 
                color: ${theme.text} !important;
            }
            
            /* Cards & Containers */
            .card, .stat-card, .feature-card, .tool-card, 
            .game-card, .badge-card, .leaderboard-card,
            .welcome-section, .coming-soon, .result-box, 
            .testimonial-card, .login-card, .profile-dropdown .profile-menu {
                background: ${theme.card} !important;
                border-color: ${theme.border} !important;
                color: ${theme.text} !important;
            }

            /* Navigation & Header */
            .navbar, .header, .modal-content, .sidebar {
                background: ${theme.nav} !important;
            }
            
            /* Text Colors */
            p, label, .stat-label, .card-subtitle, .page-subtitle, .footer-description {
                color: ${theme.subtext} !important;
            }
            
            /* Inputs */
            input[type="text"], input[type="email"], input[type="password"], 
            input[type="number"], textarea, select {
                background: ${preset === 'cyber' ? 'rgba(10, 14, 39, 0.6)' : 'rgba(0,0,0,0.2)'} !important;
                color: ${theme.text} !important;
                border-color: ${theme.border} !important;
            }

            /* Logo & Text Gradients */
            .logo h1, .card-title, .stat-val, .hero-title .gradient-text { 
                background: linear-gradient(135deg, ${color} 0%, #00aaff 100%) !important; 
                -webkit-background-clip: text !important;
                background-clip: text !important; 
            }
            
            /* Buttons */
            .btn-primary, .btn-login, .btn-signup, .btn, .btn-play { 
                background: linear-gradient(135deg, ${color} 0%, #00aaff 100%) !important; 
                box-shadow: 0 4px 15px ${color}40;
                color: #0a0e27 !important; /* Always dark text on bright buttons */
            }
            
            /* Links */
            .nav-links a:hover, .nav-links a.active, .footer-link:hover, .social-icon:hover { 
                color: ${color} !important; 
            }
            
            /* Sidebar & Menu */
            .sidebar-item:hover, .sidebar-item.active { 
                color: ${color} !important; 
                background: ${color}1a !important; 
                border-left: 3px solid ${color};
            }
            
            /* Profile Dropdown */
            .profile-button:hover { color: ${color}; }
            .profile-menu-item:hover { color: ${color} !important; background: ${color}1a !important; }

            /* Scrollbar */
            ::-webkit-scrollbar-thumb { background: ${color}; }

            /* --- Custom Logo CSS --- */
            .logo-container { display: flex; align-items: center; gap: 12px; }
            .custom-logo { 
                height: 50px; 
                width: auto; 
                object-fit: contain;
                border-radius: 4px;
                filter: drop-shadow(0 0 5px ${color});
                transition: transform 0.3s;
            }
            .custom-logo:hover {
                transform: scale(1.05);
                filter: drop-shadow(0 0 10px ${color});
            }
            .logo-details {
                display: flex;
                flex-direction: column;
                justify-content: center;
                line-height: 1.2;
            }
            .logo-name {
                font-size: 24px;
                font-weight: 800;
                background: linear-gradient(135deg, ${color} 0%, #00aaff 100%);
                -webkit-background-clip: text;
                background-clip: text;
                -webkit-text-fill-color: transparent;
                letter-spacing: 0.5px;
            }
            .logo-motto {
                font-size: 10px;
                color: #8b92b8; /* Muted text */
                text-transform: uppercase;
                letter-spacing: 1px;
                font-weight: 500;
            }

            /* Mini Logo for text placement */
            .mini-logo {
                height: 1.2em; /* Auto scale to text height */
                width: auto;
                vertical-align: middle;
                margin-right: 6px;
                border-radius: 2px;
                filter: drop-shadow(0 0 2px ${color});
            }
        `;
    }

    // 4. Enhance Logo Function
    function enhanceLogo() {
        // A. Main Site Logo (Navbar)
        const logoHeaders = document.querySelectorAll('.logo h1');
        logoHeaders.forEach(h1 => {
            if(h1.querySelector('.logo-container')) return;
            h1.innerHTML = `
                <div class="logo-container">
                    <img src="/images/logo.jpg" alt="CyberQuest" class="custom-logo">
                    <div class="logo-details">
                        <span class="logo-name">CyberQuest</span>
                        <span class="logo-motto">Secure Your Digital Journey</span>
                    </div>
                </div>
            `;
        });

        // B. Footer Branding
        const footerCopyright = document.querySelector('.footer-copyright');
        if (footerCopyright && !footerCopyright.querySelector('.mini-logo')) {
            // Replace "CyberQuest" text with "Logo + CyberQuest"
            footerCopyright.innerHTML = footerCopyright.innerHTML.replace(
                'CyberQuest', 
                `<img src="/images/logo.jpg" alt="CQ" class="mini-logo">CyberQuest`
            );
        }

        // C. Hero/Welcome Titles (e.g. "Welcome to CyberQuest!")
        const heroTitles = document.querySelectorAll('h1, h2, .welcome-title');
        heroTitles.forEach(title => {
            if (title.classList.contains('logo-name')) return; // Skip main logo text
            if (title.closest('.logo-container') || title.closest('.logo')) return; // Critical Fix: Skip header logo
            if (title.querySelector('.mini-logo')) return; // Skip already done

            // Only replace if it's a direct text content match to avoid breaking attributes
            // Using a walker or safely checking textContent vs innerHTML
            if (title.textContent.includes('CyberQuest') && !title.innerHTML.includes('img src')) {
                title.innerHTML = title.innerHTML.replace(
                    /CyberQuest/g,
                    `<nobr><img src="/images/logo.jpg" alt="CQ" class="mini-logo">CyberQuest</nobr>`
                );
            }
        });
    }

    // Run enhancement on load
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', enhanceLogo);
    } else {
        enhanceLogo();
    }
})();
