// authManager.js - Server-Side Security Only
import AuthService from '../login/api/authService.js';

let sessionCheckInterval = null;
let activityPingInterval = null;
let lastActivityPing = 0;

// ============================================
// AUTHENTICATION STATE (Read-Only)
// ============================================

export function isAuthenticated() {
    const token = localStorage.getItem('auth_token');
    const userData = localStorage.getItem('user_data');
    return !!(token && userData);
}

export function getUserData() {
    const userData = localStorage.getItem('user_data');
    if (!userData) return null;
    
    try {
        return JSON.parse(userData);
    } catch (error) {
        console.error('Error parsing user data:', error);
        return null;
    }
}

export function getAuthToken() {
    return localStorage.getItem('auth_token');
}

// Clear local storage only - used after server logout or when token is invalid
function clearLocalAuthData() {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_data');
    localStorage.removeItem('last_activity');
    localStorage.removeItem('inactivity_timeout');
}

// Full logout - calls server then clears local data
export async function logout() {
    const token = getAuthToken();
    
    // Stop monitoring first
    stopSessionMonitoring();
    
    if (token) {
        try {
            // Tell server to delete the session from DB
            await AuthService.logout(token);
        } catch (error) {
            console.error('Logout error:', error);
            // Continue with local cleanup even if server call fails
        }
    }
    
    // Clear local data
    clearLocalAuthData();
}

// ============================================
// NAVIGATION & AUTHORIZATION
// ============================================

export async function redirectToLogin() {
    await logout(); // Properly logout before redirecting
    window.location.href = '../login/index.html';
}

export function redirectToUserDashboard() {
    const userData = getUserData();
    if (!userData || !userData.role_name) {
        redirectToLogin();
        return;
    }
    
    let redirectUrl = './../admin/dashboard.html';
    
    switch (userData.role_name) {
        case 'admin':
            redirectUrl = './../admin/dashboard.html';
            break;
        case 'warehouse_manager':
            redirectUrl = './../warehouse-manager/dashboard.html';
            break;
        case 'cashier':
            redirectUrl = './../cashier/pos.html';
            break;
        default:
            redirectUrl = './../admin/dashboard.html';
            break;
    }
    
    window.location.href = redirectUrl;
}

export function hasRole(requiredRole) {
    const userData = getUserData();
    if (!userData) return false;
    
    if (Array.isArray(requiredRole)) {
        return requiredRole.includes(userData.role_name);
    }
    return userData.role_name === requiredRole;
}

// ============================================
// SERVER-SIDE SESSION VALIDATION
// ============================================

export async function validateSession() {
    const token = getAuthToken();
    if (!token) {
        return false;
    }

    try {
        const response = await AuthService.validateSession(token);
        
        if (response.status === 'success') {
            // Only update UI display, server controls the actual session
            if (response.data && response.data.remaining_seconds !== undefined) {
                updateSessionDisplay(response.data.remaining_seconds);
            }
            return true;
        } else {
            if (response.expired) {
                showSessionExpiredMessage();
            }
            clearLocalAuthData(); // Just clear local data, session already deleted on server
            return false;
        }
    } catch (error) {
        console.error('Session validation error:', error);
        clearLocalAuthData();
        return false;
    }
}

// ============================================
// ACTIVITY TRACKING (UI Only)
// ============================================

async function pingActivity() {
    const token = getAuthToken();
    if (!token) return;

    const now = Date.now();
    
    // Throttle: only ping once every 2 minutes (increased from 1 minute)
    if (now - lastActivityPing < 120000) {
        return;
    }

    try {
        const response = await AuthService.updateActivity(token);
        
        if (response.status === 'success') {
            lastActivityPing = now;
            // Only update local timestamp for UI display purposes
            localStorage.setItem('last_activity', new Date().toISOString());
        } else if (response.expired) {
            // Session expired on server
            stopSessionMonitoring();
            showSessionExpiredMessage();
            setTimeout(() => redirectToLogin(), 2000);
        }
    } catch (error) {
        console.error('Activity ping error:', error);
    }
}

// ============================================
// SESSION MONITORING
// ============================================

export function startSessionMonitoring() {
    // Clear any existing intervals
    if (sessionCheckInterval) {
        clearInterval(sessionCheckInterval);
    }
    
    if (activityPingInterval) {
        clearInterval(activityPingInterval);
    }

    // Validate session every 2 minutes (reduced frequency)
    sessionCheckInterval = setInterval(async () => {
        const isValid = await validateSession();
        
        if (!isValid) {
            stopSessionMonitoring();
            setTimeout(() => redirectToLogin(), 2000);
        }
    }, 120000); // Changed from 30000 (30s) to 120000 (2 minutes)

    // Track user activity and ping server
    const activityEvents = ['mousedown', 'keypress', 'click', 'scroll', 'touchstart'];
    
    const handleActivity = () => {
        pingActivity();
    };
    
    activityEvents.forEach(event => {
        document.addEventListener(event, handleActivity, { passive: true });
    });

    // Initial validation (not activity ping)
    validateSession();
}


export function stopSessionMonitoring() {
    if (sessionCheckInterval) {
        clearInterval(sessionCheckInterval);
        sessionCheckInterval = null;
    }
    
    if (activityPingInterval) {
        clearInterval(activityPingInterval);
        activityPingInterval = null;
    }
}

// ============================================
// UI FEEDBACK (Display Only)
// ============================================

function updateSessionDisplay(remainingSeconds) {
    // No warning needed - just let session expire naturally
    hideSessionWarning();
}

function showSessionExpiredMessage() {
    // Remove any existing messages
    const existingMessage = document.getElementById('session-expired-message');
    if (existingMessage) {
        existingMessage.remove();
    }

    const message = document.createElement('div');
    message.id = 'session-expired-message';
    message.className = 'fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-red-100 border-2 border-red-400 text-red-700 px-6 py-4 rounded-lg shadow-2xl z-50';
    message.innerHTML = `
        <div class="flex items-center">
            <i class="fas fa-clock mr-3 text-2xl"></i>
            <div>
                <div class="font-bold text-lg">Session Expired</div>
                <div>Your session has expired. Redirecting to login...</div>
            </div>
        </div>
    `;
    
    document.body.appendChild(message);
}

function hideSessionWarning() {
    const warning = document.getElementById('session-warning');
    if (warning) {
        warning.remove();
    }
}

// ============================================
// PAGE PROTECTION
// ============================================

export function protectAdminPage() {
    document.documentElement.style.visibility = 'hidden';
    
    if (!isAuthenticated()) {
        redirectToLogin();
        return false;
    }

    if (!hasRole('admin')) {
        redirectToUserDashboard();
        return false;
    }

    document.documentElement.style.visibility = 'visible';
    startSessionMonitoring();
    return true;
}

export function protectWarehouseManagerPage() {
    document.documentElement.style.visibility = 'hidden';
    
    if (!isAuthenticated()) {
        redirectToLogin();
        return false;
    }

    if (!hasRole('warehouse_manager')) {
        redirectToUserDashboard();
        return false;
    }

    document.documentElement.style.visibility = 'visible';
    startSessionMonitoring();
    return true;
}

export function protectCashierPage() {
    document.documentElement.style.visibility = 'hidden';
    
    if (!isAuthenticated()) {
        redirectToLogin();
        return false;
    }

    if (!hasRole('cashier')) {
        redirectToUserDashboard();
        return false;
    }

    document.documentElement.style.visibility = 'visible';
    startSessionMonitoring();
    return true;
}

export function protectLoginPage() {
    if (isAuthenticated()) {
        redirectToUserDashboard();
        return false;
    }
    return true;
}

export function protectPage(allowedRoles = []) {
    document.documentElement.style.visibility = 'hidden';
    
    if (!isAuthenticated()) {
        redirectToLogin();
        return false;
    }

    if (allowedRoles.length > 0 && !hasRole(allowedRoles)) {
        redirectToUserDashboard();
        return false;
    }

    document.documentElement.style.visibility = 'visible';
    startSessionMonitoring();
    return true;
}

// ============================================
// CROSS-TAB SYNCHRONIZATION
// ============================================

function handleStorageChange(e) {
    // If token is removed in another tab, logout this tab
    if (e.key === 'auth_token' && !e.newValue) {
        stopSessionMonitoring();
        window.location.href = '../login/index.html';
    }
}

// ============================================
// INITIALIZATION
// ============================================

export function initAuthManager() {
    // Listen for storage changes (cross-tab logout)
    window.addEventListener('storage', handleStorageChange);

    // Prevent back button after logout
    window.history.pushState(null, "", window.location.href);
    window.addEventListener('popstate', function() {
        if (!isAuthenticated()) {
            window.location.href = '../login/index.html';
        }
    });
}

function autoProtectPage() {
    const authScript = document.querySelector('script[src*="auth.js"]');
    if (authScript && authScript.dataset.protect) {
        const protectType = authScript.dataset.protect.toLowerCase();
        
        switch (protectType) {
            case 'admin':
                protectAdminPage();
                break;
            case 'warehouse_manager':
            case 'warehouse-manager':
                protectWarehouseManagerPage();
                break;
            case 'cashier':
                protectCashierPage();
                break;
            case 'login':
                protectLoginPage();
                break;
            default:
                console.warn(`Unknown protection type: ${protectType}`);
                break;
        }
        return;
    }
    
    // Auto-detect based on page content
    if (document.getElementById('loginForm') || document.title.toLowerCase().includes('login')) {
        protectLoginPage();
        return;
    }
    
    const title = document.title.toLowerCase();
    if (title.includes('admin')) {
        protectAdminPage();
    } else if (title.includes('warehouse')) {
        protectWarehouseManagerPage();
    } else if (title.includes('cashier')) {
        protectCashierPage();
    }
}

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        initAuthManager();
        autoProtectPage();
    });
} else {
    initAuthManager();
    autoProtectPage();
}