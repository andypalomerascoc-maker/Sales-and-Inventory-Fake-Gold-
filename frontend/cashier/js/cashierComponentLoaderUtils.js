// cashierComponentLoaderUtils.js
import { renderCashierHeader } from '../components/cashierHeaderGenerator.js';

const hideLoadingScreen = () => {
    const loadingScreen = document.getElementById('loading-screen');
    if (loadingScreen) {
        loadingScreen.style.opacity = '0';
        setTimeout(() => {
            loadingScreen.style.display = 'none';
        }, 300);
    }
};

const initializeCashierAuthFunctionality = () => {
    if (typeof Auth !== 'undefined') {
        if (typeof Auth.displayUserInfo === 'function') {
            Auth.displayUserInfo();
        }
        
        if (typeof Auth.addLogoutListener === 'function') {
            Auth.addLogoutListener();
        }
        
        // Initialize shift tracking if not already done
        if (!localStorage.getItem('shift-start-time') && Auth.user) {
            const now = new Date();
            localStorage.setItem('shift-start-time', now.toISOString());
        }
        
        window.authInitialized = true;
    } else {
        console.warn('Auth class not found - cashier auth functionality may not work properly');
    }
};

const setCashierBodyMargin = () => {
    document.body.style.marginTop = '80px'; // Increased for header-only design
    document.body.style.marginLeft = '0'; // No sidebar margin
    // Add cashier-specific body classes
    document.body.classList.add('cashier-mode', 'header-only-layout');
};

const waitForCashierContainers = () => {
    return new Promise((resolve, reject) => {
        let attempts = 0;
        const maxAttempts = 50; 
        
        const checkContainers = () => {
            attempts++;
            const headerContainer = document.getElementById('header-container');
            
            if (headerContainer) {
                resolve({ headerContainer });
            } else if (attempts >= maxAttempts) {
                console.error('Cashier header container not found after maximum attempts');
                reject(new Error('Cashier header container not found'));
            } else {
                setTimeout(checkContainers, 100);
            }
        };
        
        checkContainers();
    });
};

// Render cashier components (header only)
const renderCashierComponents = async () => {
    try {
        await waitForCashierContainers();
        
        renderCashierHeader('header-container');
        
        await new Promise(resolve => setTimeout(resolve, 100));
        
    } catch (error) {
        console.error('Error rendering cashier components:', error);
        renderFallbackCashierComponents();
    }
};

// Fallback cashier component rendering
const renderFallbackCashierComponents = () => {
    const headerContainer = document.getElementById('header-container');
    
    if (headerContainer) {
        headerContainer.innerHTML = `
            <header class="bg-white shadow-lg border-b border-gray-200 fixed top-0 left-0 right-0 z-40 transition-all duration-300">
                <div class="flex items-center justify-between px-4 py-3 lg:px-6">
                    <!-- Logo -->
                    <div class="flex items-center">
                        <div class="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center shadow-lg">
                            <i class="fas fa-cash-register text-white text-lg"></i>
                        </div>
                        <span class="ml-3 text-xl font-bold text-gray-800">POS System</span>
                    </div>
                    
                    <!-- Navigation -->
                    <div class="hidden md:flex items-center space-x-6">
                        <a href="pos.html" class="text-gray-700 hover:text-emerald-600 font-medium transition-colors duration-200">POS</a>
                        <a href="sales.html" class="text-gray-700 hover:text-emerald-600 font-medium transition-colors duration-200">Sales</a>
                        <a href="returns.html" class="text-gray-700 hover:text-emerald-600 font-medium transition-colors duration-200">Returns</a>
                    </div>
                    
                    <!-- Profile -->
                    <div class="relative">
                        <button id="profile-dropdown-button" class="flex items-center space-x-3 p-2 rounded-xl hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-emerald-500">
                            <div class="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center">
                                <span class="text-white text-sm font-bold">C</span>
                            </div>
                        </button>
                        <div id="profile-dropdown" class="hidden absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-100">
                            <button id="logoutBtn" class="block w-full px-4 py-2 text-left text-red-600 hover:bg-red-50 rounded-lg">Clock Out & Sign Out</button>
                        </div>
                    </div>
                </div>
            </header>
        `;
        
        // Add basic dropdown functionality
        const profileBtn = document.getElementById('profile-dropdown-button');
        const profileDropdown = document.getElementById('profile-dropdown');
        const logoutBtn = document.getElementById('logoutBtn');
        
        if (profileBtn && profileDropdown) {
            profileBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                profileDropdown.classList.toggle('hidden');
            });
            
            document.addEventListener('click', () => {
                profileDropdown.classList.add('hidden');
            });
        }
        
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                if (confirm('Are you sure you want to clock out and sign out?')) {
                    localStorage.clear();
                    window.location.href = '../login/index.html';
                }
            });
        }
    }
};

const initializeCashierUtilities = async () => {
    try {
        // Initialize POS-specific functionality
        initializePOSFeatures();
        
        
    } catch (error) {
        console.error('Error initializing cashier utilities:', error);
    }
};

const initializePOSFeatures = () => {
    // Initialize current sale tracking
    if (!localStorage.getItem('current-sale-total')) {
        localStorage.setItem('current-sale-total', '0');
        localStorage.setItem('current-sale-items', '0');
    }
    
    // Initialize daily transaction counter
    const today = new Date().toDateString();
    const lastResetDate = localStorage.getItem('transaction-reset-date');
    
    if (lastResetDate !== today) {
        localStorage.setItem('daily-transactions', '0');
        localStorage.setItem('transaction-reset-date', today);
    }
    
    // Set up keyboard shortcuts for POS
    initializePOSKeyboardShortcuts();
};

const initializePOSKeyboardShortcuts = () => {
    document.addEventListener('keydown', (e) => {
        // Alt + N: New Transaction
        if (e.altKey && e.key === 'n') {
            e.preventDefault();
        }
        
        // Alt + P: Payment
        if (e.altKey && e.key === 'p') {
            e.preventDefault();
        }
        
        // F3: Product search
        if (e.key === 'F3') {
            e.preventDefault();
            const productSearch = document.getElementById('product-search');
            if (productSearch) {
                productSearch.focus();
            }
        }
        
        // F4: Calculator
        if (e.key === 'F4') {
            e.preventDefault();
        }
        
        // Escape: Clear current search/input
        if (e.key === 'Escape') {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA')) {
                activeElement.blur();
            }
        }
    });
};

export const initializeCashierComponents = async () => {
    try {
        hideLoadingScreen();
        
        setCashierBodyMargin();
        
        await renderCashierComponents();
        
        await new Promise(resolve => setTimeout(resolve, 200));
        
        await initializeCashierUtilities();
        
        initializeCashierAuthFunctionality();
        ;
        
    } catch (error) {
        console.error('Error initializing cashier components:', error);
        
        // Emergency fallback for critical functionality
        setTimeout(() => {
            const logoutBtn = document.getElementById('logoutBtn');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', () => {
                    if (confirm('Are you sure you want to sign out?')) {
                        localStorage.clear();
                        window.location.href = '../login/index.html';
                    }
                });
            }
        }, 500);
    }
};

// Helper function to update current sale display
export const updateCashierSaleDisplay = (total = 0, itemCount = 0) => {
    localStorage.setItem('current-sale-total', total.toString());
    localStorage.setItem('current-sale-items', itemCount.toString());
    
    // Update display elements if they exist
    const totalElement = document.getElementById('current-sale-total');
    const itemsElement = document.getElementById('current-sale-items');
    
    if (totalElement) totalElement.textContent = `${total.toFixed(2)}`;
    if (itemsElement) itemsElement.textContent = `${itemCount} items`;
    
    // Trigger update event
    window.dispatchEvent(new Event('storage'));
};

// Helper function to increment daily transaction counter
export const incrementDailyTransactions = () => {
    const current = parseInt(localStorage.getItem('daily-transactions') || '0');
    const newCount = current + 1;
    localStorage.setItem('daily-transactions', newCount.toString());
    return newCount;
};

// Helper function to reset current sale
export const resetCurrentSale = () => {
    updateCashierSaleDisplay(0, 0);
};

// Helper function to start a new shift
export const startCashierShift = () => {
    const now = new Date();
    localStorage.setItem('shift-start-time', now.toISOString());
    
    // Update header display if available
    if (typeof updateCashierUserInfo === 'function') {
        updateCashierUserInfo();
    }
};

// Helper function to end current shift
export const endCashierShift = () => {
    localStorage.removeItem('shift-start-time');
    localStorage.removeItem('current-sale-total');
    localStorage.removeItem('current-sale-items');
};

// Helper function to get current shift info
export const getCurrentShiftInfo = () => {
    const shiftStart = localStorage.getItem('shift-start-time');
    
    if (!shiftStart) {
        return { isActive: false };
    }
    
    const startTime = new Date(shiftStart);
    const currentTime = new Date();
    const duration = Math.floor((currentTime - startTime) / 1000);
    const hours = Math.floor(duration / 3600);
    const minutes = Math.floor((duration % 3600) / 60);
    
    return {
        isActive: true,
        duration: `${hours}h ${minutes}m`,
        startTime: startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        totalMinutes: Math.floor(duration / 60)
    };
};

const autoInitializeCashierComponents = () => {
    setTimeout(() => {
        initializeCashierComponents();
    }, 100);
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInitializeCashierComponents);
} else {
    autoInitializeCashierComponents();
}