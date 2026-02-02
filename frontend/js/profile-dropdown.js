// Profile Dropdown - Simple Event-Based Version

(function() {
    'use strict';
    
    let isOpen = false;
    let profileMenu = null;
    
    let overlay = null;

    // Initialize when DOM is ready
    function init() {
        const profileButton = document.querySelector('.profile-button');
        const profileDropdown = document.querySelector('.profile-dropdown');
        profileMenu = document.querySelector('.profile-menu');
        
        if (!profileButton || !profileDropdown || !profileMenu) {
            console.warn('Profile dropdown elements not found');
            return;
        }

        // Create overlay
        overlay = document.createElement('div');
        overlay.className = 'profile-overlay';
        document.body.appendChild(overlay);
        
        // Move menu to body to escape stacking context
        document.body.appendChild(profileMenu);
        profileMenu.style.position = 'fixed';
        profileMenu.style.zIndex = '2147483647';
        
        // Toggle dropdown on button click
        profileButton.addEventListener('click', function(e) {
            e.stopPropagation();
            isOpen = !isOpen;
            console.log('Dropdown toggled. Open:', isOpen);
            
            if (isOpen) {
                overlay.classList.add('active'); // Show overlay
                document.body.classList.add('profile-open');
                
                // Position the menu below the button
                const rect = profileButton.getBoundingClientRect();
                profileMenu.style.top = (rect.bottom + 8) + 'px';
                profileMenu.style.left = (rect.right - 220) + 'px'; // Align right edge
                profileMenu.classList.add('active');
                
                // Small delay to allow display:flex to apply before opacity transition
                requestAnimationFrame(() => {
                    profileMenu.style.opacity = '1';
                    profileMenu.style.visibility = 'visible';
                    profileMenu.style.transform = 'translateY(0)';
                });
            } else {
                closeMenu();
            }
        });

        // Close when clicking overlay
        overlay.addEventListener('click', closeMenu);
        
        function closeMenu() {
            isOpen = false;
            overlay.classList.remove('active');
            document.body.classList.remove('profile-open');
            
            profileMenu.style.opacity = '0';
            profileMenu.style.visibility = 'hidden';
            profileMenu.style.transform = 'translateY(-10px)';
            
            // Wait for transition to finish before hiding
            setTimeout(() => {
                if (!isOpen) profileMenu.classList.remove('active');
            }, 200);
        }
        
        // Reposition on scroll
        window.addEventListener('scroll', function() {
            if (isOpen) {
                const rect = profileButton.getBoundingClientRect();
                profileMenu.style.top = (rect.bottom + 8) + 'px';
                profileMenu.style.left = (rect.right - 220) + 'px';
            }
        });
        
        // Close when clicking outside (fallback)
        document.addEventListener('click', function(e) {
            if (!profileMenu.contains(e.target) && !profileButton.contains(e.target) && e.target !== overlay) {
                if (isOpen) closeMenu();
            }
        });
        
        // Load user data
        loadUserData();
    }
    
    // Load and display user data
    async function loadUserData() {
        try {
            const userStr = localStorage.getItem('user') || sessionStorage.getItem('user');
            if (!userStr) return;
            
            const user = JSON.parse(userStr);
            
            // Update username
            const usernameEl = document.getElementById('dropdown-username');
            if (usernameEl && user.username) {
                usernameEl.textContent = user.username;
            }
            
            // Update email
            const emailEl = document.getElementById('dropdown-email');
            if (emailEl && user.email) {
                emailEl.textContent = user.email;
            }

            // Update Profile Button with Avatar
            const profileBtn = document.querySelector('.profile-button');
            if (profileBtn) {
                // Check local storage first
                if (user.avatar_url || user.avatarUrl) {
                    const avatarUrl = user.avatar_url || user.avatarUrl;
                    profileBtn.innerHTML = `<img src="${avatarUrl}" class="profile-avatar-navbar" alt="Profile" style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover; border: 2px solid #00ff88;">`;
                    profileBtn.style.padding = '4px';
                    profileBtn.style.gap = '0';
                }
            }
            
            // Try to get stats
            const stats = await getUserStats();
            if (stats && stats.data) {
                const xpEl = document.querySelector('.profile-stat-value.xp');
                const badgesEl = document.querySelector('.profile-stat-value.badges');
                
                if (xpEl) xpEl.textContent = stats.data.user.xp || 0;
                if (badgesEl) badgesEl.textContent = stats.data.badges?.count || 0;

                // Sync avatar from API if changed
                if (stats.data.user.avatar_url && profileBtn) {
                    const freshUrl = stats.data.user.avatar_url;
                    if ((user.avatar_url !== freshUrl) && (user.avatarUrl !== freshUrl)) {
                         profileBtn.innerHTML = `<img src="${freshUrl}" class="profile-avatar-navbar" alt="Profile" style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover; border: 2px solid #00ff88;">`;
                         profileBtn.style.padding = '4px';
                         
                         // Update local storage
                         user.avatar_url = freshUrl;
                         user.avatarUrl = freshUrl;
                         if (localStorage.getItem('user')) localStorage.setItem('user', JSON.stringify(user));
                         if (sessionStorage.getItem('user')) sessionStorage.setItem('user', JSON.stringify(user));
                    }
                }
            }
        } catch (error) {
            console.error('Error loading user data:', error);
        }
    }
    
    // Get user stats from API
    async function getUserStats() {
        try {
            const token = localStorage.getItem('authToken') || sessionStorage.getItem('authToken');
            if (!token) return null;
            
            const response = await fetch('/api/auth/me', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            // If endpoint doesn't exist yet (404), return null silently
            if (response.status === 404) {
                return null;
            }
            
            if (response.ok) {
                return await response.json();
            }
        } catch (error) {
            // Silently fail - stats will show 0 but dropdown still works
            console.log('User stats not available yet');
        }
        return null;
    }
    
    // Initialize on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
    
})();
