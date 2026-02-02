import { test, expect } from '@playwright/test';

// Test Configuration
const BASE_URL = 'http://localhost:3000';
const TEST_USER = {
  username: 'demo',
  password: 'demo123',
  email: 'demo@cyberquest.com'
};

test.describe('CyberQuest - Complete Test Suite', () => {

  test('1. Homepage loads correctly', async ({ page }) => {
    await page.goto(BASE_URL);
    
    // Check for CyberQuest branding
    await expect(page.locator('h1')).toContainText('CyberQuest');
    
    // Take screenshot
    await page.screenshot({ path: 'tests/screenshots/homepage.png', fullPage: true });
  });

  test('2. Login with demo credentials', async ({ page }) => {
    await page.goto(`${BASE_URL}/login.html`);
    
    // Fill login form
    await page.fill('input[name="username"], input[type="text"]', TEST_USER.username);
    await page.fill('input[name="password"], input[type="password"]', TEST_USER.password);
    
    // Click login button
    await page.click('button[type="submit"], .btn-login, button:has-text("Login")');
    
    // Wait for navigation to dashboard
    await page.waitForURL('**/dashboard.html', { timeout: 5000 });
    
    // Verify we're on dashboard
    await expect(page).toHaveURL(/dashboard/);
    
    // Screenshot
    await page.screenshot({ path: 'tests/screenshots/login-success.png', fullPage: true });
  });

  test('3. Dashboard displays correctly', async ({ page }) => {
    // Login first
    await page.goto(`${BASE_URL}/login.html`);
    await page.fill('input[name="username"], input[type="text"]', TEST_USER.username);
    await page.fill('input[name="password"], input[type="password"]', TEST_USER.password);
    await page.click('button[type="submit"], .btn-login, button:has-text("Login")');
    await page.waitForURL('**/dashboard.html');
    
    // Check welcome message
    await expect(page.locator('#user-name, .welcome-title')).toContainText('demo');
    
    // Check stats cards exist
    await expect(page.locator('.stat-card')).toHaveCount(4);
    
    // Check quick actions
    await expect(page.locator('.quick-actions .action-btn')).toHaveCount(3);
    
    // Screenshot
    await page.screenshot({ path: 'tests/screenshots/dashboard.png', fullPage: true });
  });

  test('4. Profile dropdown opens and displays user info', async ({ page }) => {
    // Login
    await page.goto(`${BASE_URL}/login.html`);
    await page.fill('input[name="username"], input[type="text"]', TEST_USER.username);
    await page.fill('input[name="password"], input[type="password"]', TEST_USER.password);
    await page.click('button[type="submit"], .btn-login, button:has-text("Login")');
    await page.waitForURL('**/dashboard.html');
    
    // Click profile button
    await page.click('.profile-button');
    
    // Wait for dropdown to be visible
    await page.waitForTimeout(500);
    
    // Check dropdown has 'active' class
    const dropdown = page.locator('.profile-dropdown');
    await expect(dropdown).toHaveClass(/active/);
    
    // Verify user info in dropdown
    await expect(page.locator('#dropdown-username')).toHaveText(TEST_USER.username);
    await expect(page.locator('#dropdown-email')).toHaveText(TEST_USER.email);
    
    // Check all menu items exist
    await expect(page.locator('.profile-menu-item')).toHaveCount(6); // 5 items + logout
    
    // Screenshot with dropdown open
    await page.screenshot({ path: 'tests/screenshots/profile-dropdown-open.png', fullPage: true });
    
    // Click outside to close
    await page.click('body', { position: { x: 10, y: 10 } });
    await page.waitForTimeout(300);
    
    // Verify dropdown closed
    await expect(dropdown).not.toHaveClass(/active/);
  });

  test('5. Quiz page loads with quizzes', async ({ page }) => {
    // Login
    await page.goto(`${BASE_URL}/login.html`);
    await page.fill('input[name="username"], input[type="text"]', TEST_USER.username);
    await page.fill('input[name="password"], input[type="password"]', TEST_USER.password);
    await page.click('button[type="submit"], .btn-login, button:has-text("Login")');
    await page.waitForURL('**/dashboard.html');
    
    // Navigate to quiz page
    await page.click('a[href="quiz.html"]');
    await page.waitForLoadState('networkidle');
    
    // Check quiz cards are displayed
    const quizCards = page.locator('.quiz-card, .card');
    await expect(quizCards.first()).toBeVisible();
    
    // Screenshot
    await page.screenshot({ path: 'tests/screenshots/quiz-page.png', fullPage: true });
  });

  test('6. Profile dropdown works on quiz page', async ({ page }) => {
    // Login and go to quiz page
    await page.goto(`${BASE_URL}/login.html`);
    await page.fill('input[name="username"], input[type="text"]', TEST_USER.username);
    await page.fill('input[name="password"], input[type="password"]', TEST_USER.password);
    await page.click('button[type="submit"], .btn-login, button:has-text("Login")');
    await page.waitForURL('**/dashboard.html');
    await page.click('a[href="quiz.html"]');
    
    // Click profile button
    await page.click('.profile-button');
    await page.waitForTimeout(500);
    
    // Verify dropdown opens
    await expect(page.locator('.profile-dropdown')).toHaveClass(/active/);
    
    // Screenshot
    await page.screenshot({ path: 'tests/screenshots/quiz-profile-dropdown.png', fullPage: true });
  });

  test('7. Games page loads', async ({ page }) => {
    // Login
    await page.goto(`${BASE_URL}/login.html`);
    await page.fill('input[name="username"], input[type="text"]', TEST_USER.username);
    await page.fill('input[name="password"], input[type="password"]', TEST_USER.password);
    await page.click('button[type="submit"], .btn-login, button:has-text("Login")');
    await page.waitForURL('**/dashboard.html');
    
    // Navigate to games
    await page.click('a[href="games.html"]');
    await page.waitForLoadState('networkidle');
    
    // Check game cards
    const gameCards = page.locator('.game-card');
    const count = await gameCards.count();
    expect(count).toBeGreaterThan(0);
    
    // Screenshot
    await page.screenshot({ path: 'tests/screenshots/games-page.png', fullPage: true });
  });

  test('8. Logout from profile dropdown', async ({ page }) => {
    // Login
    await page.goto(`${BASE_URL}/login.html`);
    await page.fill('input[name="username"], input[type="text"]', TEST_USER.username);
    await page.fill('input[name="password"], input[type="password"]', TEST_USER.password);
    await page.click('button[type="submit"], .btn-login, button:has-text("Login")');
    await page.waitForURL('**/dashboard.html');
    
    // Open profile dropdown
    await page.click('.profile-button');
    await page.waitForTimeout(500);
    
    // Click logout
    await page.click('.profile-menu-item[onclick*="logout"]');
    
    // Wait for redirect to login
    await page.waitForURL('**/login.html', { timeout: 5000 });
    
    // Verify we're on login page
    await expect(page).toHaveURL(/login/);
  });

  test('9. CyberBear chatbot button exists', async ({ page }) => {
    // Login
    await page.goto(`${BASE_URL}/login.html`);
    await page.fill('input[name="username"], input[type="text"]', TEST_USER.username);
    await page.fill('input[name="password"], input[type="password"]', TEST_USER.password);
    await page.click('button[type="submit"], .btn-login, button:has-text("Login")');
    await page.waitForURL('**/dashboard.html');
    
    // Check chatbot button exists
    await expect(page.locator('.cyberbear-button, button:has-text("🐻")')).toBeVisible();
  });

  test('10. No console errors on dashboard', async ({ page }) => {
    const errors = [];
    
    // Listen for console errors
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    
    // Login and load dashboard
    await page.goto(`${BASE_URL}/login.html`);
    await page.fill('input[name="username"], input[type="text"]', TEST_USER.username);
    await page.fill('input[name="password"], input[type="password"]', TEST_USER.password);
    await page.click('button[type="submit"], .btn-login, button:has-text("Login")');
    await page.waitForURL('**/dashboard.html');
    await page.waitForLoadState('networkidle');
    
    // Check no critical errors
    const criticalErrors = errors.filter(e => 
      !e.includes('favicon') && 
      !e.includes('404') &&
      !e.includes('net::ERR')
    );
    
    expect(criticalErrors.length).toBe(0);
  });

});
