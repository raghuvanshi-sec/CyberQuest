
document.addEventListener('DOMContentLoaded', () => {
    // 1. Dropdown Toggle Logic
    const dropdown = document.querySelector('.profile-dropdown');
    const btn = document.querySelector('.profile-button');
    const menu = document.querySelector('.profile-menu');

    if (btn && menu) {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            menu.classList.toggle('active');
        });

        // Close when clicking outside
        document.addEventListener('click', (e) => {
            if (!dropdown.contains(e.target)) {
                menu.classList.remove('active');
            }
        });
    }

    // 2. Fetch and Display User Data
    loadProfileHeaderData();
});

async function loadProfileHeaderData() {
    // Check for auth token
    const token = localStorage.getItem('authToken') || sessionStorage.getItem('authToken');
    if (!token) {
        // Not logged in or logic for public view?
        // Usually we redirect, but games page might be viewable?
        // If no token, we can't fetch /me.
        return;
    }

    try {
        const response = await fetch('/api/auth/me', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (response.ok) {
            const data = await response.json();
            const user = data.data.user;
            const badges = data.data.badges;

            // Update DOM Elements if they exist
            const usernameEl = document.getElementById('dropdown-username');
            const emailEl = document.getElementById('dropdown-email');
            const xpEl = document.querySelector('.profile-stat-value.xp');
            const badgeEl = document.querySelector('.profile-stat-value.badges');

            if (usernameEl) usernameEl.textContent = user.username + (user.rank ? ` ${user.rank.icon || ''}` : '');
            if (emailEl) {
                emailEl.innerHTML = `
                    <div style="margin-bottom: 4px;">${user.email}</div>
                    ${user.rank ? `<div style="color: #00ff88; font-size: 12px; font-weight: 600;">${user.rank.title}</div>` : ''}
                `;
            }
            
            // user.xp is the source of truth
            if (xpEl) xpEl.textContent = user.xp || 0;
            
            // badges count
            if (badgeEl) badgeEl.textContent = badges.count || 0;
        } else if (response.status === 401 || response.status === 403) {
             // Token invalid
             logout();
        } 
    } catch (error) {
        console.error("Error loading profile header data:", error);
    }
}

function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    sessionStorage.clear();
    window.location.href = 'login.html';
}
