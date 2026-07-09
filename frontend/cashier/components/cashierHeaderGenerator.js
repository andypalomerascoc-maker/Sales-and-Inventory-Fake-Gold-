// cashierHeaderGenerator.js
// Simplified version - direct end shift on logout without modal
import AuthService from '../../login/api/authService.js';
import ShiftService from '../../login/api/ShiftService.js';

const cashierNavigationItems = [
    {
        href: 'pos.html',
        icon: 'fas fa-cash-register',
        label: 'Point of Sale',
        type: 'link'
    },
    {
        href: 'sales.html',
        icon: 'fas fa-shopping-cart',
        label: 'Sales',
        type: 'link'
    },
    {
        href: 'returns.html',
        icon: 'fas fa-undo',
        label: 'Returns',
        type: 'link'
    }
];

const getCurrentPageName = () => {
    const path = window.location.pathname;
    const filename = path.split('/').pop();
    
    if (filename === '' || filename === 'index.html' || filename === 'pos.html') {
        return 'pos';
    }
    
    return filename.replace('.html', '');
};

const isLinkActive = (href) => {
    if (href === '#' || href.startsWith('http')) {
        return false;
    }
    
    const linkPage = href.replace('.html', '');
    const currentPage = getCurrentPageName();
    
    return linkPage === currentPage;
};

const generateNavLink = (item) => {
    const isActive = isLinkActive(item.href);
    
    const activeClasses = isActive 
        ? 'bg-green-600 text-white' 
        : 'text-gray-300 hover:bg-gray-600 hover:text-white';
    
    return `
        <a href="${item.href}" class="flex items-center px-3 py-2 lg:px-4 lg:py-2.5 rounded-sm text-sm font-medium transition-all duration-200 ${activeClasses}">
            <i class="${item.icon} w-4 h-4 mr-2"></i>
            <span class="hidden sm:inline lg:inline">${item.label}</span>
        </a>
    `;
};

// Get current shift information
const getCurrentShiftInfo = () => {
    const shiftStart = localStorage.getItem('shift_start_time');
    const currentTime = new Date();
    
    if (shiftStart) {
        const startTime = new Date(shiftStart);
        const duration = Math.floor((currentTime - startTime) / 1000);
        const hours = Math.floor(duration / 3600);
        const minutes = Math.floor((duration % 3600) / 60);
        
        return {
            isActive: true,
            duration: `${hours}h ${minutes}m`,
            startTime: startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
    }
    
    return { isActive: false };
};

// Check if user has active shift
const checkActiveShift = () => {
    const currentShiftId = localStorage.getItem('current_shift_id');
    const shiftInfo = getCurrentShiftInfo();
    return !!(currentShiftId && shiftInfo.isActive);
};

// Generate complete cashier header HTML
const generateCashierHeaderHTML = () => {
    const navigationHTML = cashierNavigationItems.map(item => generateNavLink(item)).join('');

    return `
        <header class="bg-gray-800 border-b border-gray-600 fixed top-0 left-0 right-0 z-40 transition-all duration-300">
            <div class="flex items-center justify-between px-4 py-3 lg:px-6 lg:py-4">
                <!-- Logo & Brand -->
                <div class="flex items-center flex-shrink-0">
                    <div class="w-8 h-8 lg:w-10 lg:h-10 bg-green-600 rounded flex items-center justify-center shadow-lg mr-3">
                        <i class="fas fa-cash-register text-white text-sm lg:text-lg"></i>
                    </div>

                    <button id="mobile-menu-btn" class="lg:hidden p-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded focus:outline-none focus:ring-2 focus:ring-green-500">
                        <i id="mobile-menu-icon" class="fas fa-bars text-lg"></i>
                    </button> 

                    <div class="hidden lg:flex items-center space-x-2">
                    ${navigationHTML}
                    </div>
                </div>

                <!-- Desktop Right Section -->
                <div class="hidden lg:flex items-center space-x-4">
                    <!-- Current Time Display -->
                    <div class="text-right text-gray-300">
                        <div class="text-sm font-medium" id="current-time">00:00:00</div>
                        <div class="text-xs text-gray-400" id="current-date">Loading...</div>
                    </div>

                    <!-- Cashier Info & Actions -->
                    <div class="flex items-center space-x-3 bg-gray-700 rounded-lg px-4 py-2">
                        <!-- Avatar -->
                        <div class="w-9 h-9 bg-green-600 rounded-full flex items-center justify-center">
                            <span id="user-avatar" class="text-white text-sm font-bold">C</span>
                        </div>
                        
                        <!-- User Info -->
                        <div class="text-left">
                            <p class="text-sm font-semibold text-white" id="userName">Cashier</p>
                            <p class="text-xs text-gray-300" id="userShiftStatus">Ready for service</p>
                        </div>
                        
                        <!-- Logout Button -->
                        <div class="flex items-center space-x-2 ml-3">
                            <button id="logoutBtn" class="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded transition-colors duration-200 flex items-center">
                                <i class="fas fa-sign-out-alt mr-2"></i>
                                Logout
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Mobile User Info -->
                <div class="lg:hidden flex items-center space-x-2">
                    <!-- Time Display (Mobile) -->
                    <div class="text-right text-gray-300 text-xs">
                        <div id="current-time-mobile">00:00:00</div>
                    </div>
                    
                    <!-- Avatar -->
                    <div class="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center">
                        <span id="user-avatar-mobile" class="text-white text-xs font-bold">C</span>
                    </div>
                </div>
            </div>

            <!-- Mobile Navigation Menu -->
            <div id="mobile-menu" class="lg:hidden hidden bg-gray-700 border-t border-gray-600">
                <div class="px-4 py-3 space-y-2">
                    ${navigationHTML}
                    
                    <!-- Mobile User Info -->
                    <div class="border-t border-gray-600 pt-3 mt-3">
                        <div class="flex items-center space-x-3 mb-3">
                            <div class="w-10 h-10 bg-green-600 rounded-full flex items-center justify-center">
                                <span id="user-avatar-menu" class="text-white text-sm font-bold">C</span>
                            </div>
                            <div>
                                <p class="text-sm font-semibold text-white" id="userName-mobile">Cashier</p>
                                <p class="text-xs text-gray-300" id="userShiftStatus-mobile">Ready for service</p>
                            </div>
                        </div>
                        
                        <div class="text-xs text-gray-300 mb-3">
                            <div class="flex justify-between">
                                <span>Current Time:</span>
                                <span id="current-time-menu">00:00:00</span>
                            </div>
                            <div class="flex justify-between">
                                <span>Date:</span>
                                <span id="current-date-mobile">Loading...</span>
                            </div>
                        </div>
                        
                        <!-- Mobile Logout Button -->
                        <div class="space-y-2">
                            <button id="logoutBtn-mobile" class="w-full px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded transition-colors duration-200 flex items-center justify-center">
                                <i class="fas fa-sign-out-alt mr-2"></i>
                                Logout
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </header>
    `;
};

// Handle end shift and logout - simplified version
const handleLogout = async () => {
    const hasActiveShift = checkActiveShift();
    
    // Update logout button states to show loading
    const updateLogoutButtons = (loading = true) => {
        const buttons = [
            { id: 'logoutBtn', text: loading ? '<i class="fas fa-spinner fa-spin mr-2"></i>Logging out...' : '<i class="fas fa-sign-out-alt mr-2"></i>Logout' },
            { id: 'logoutBtn-mobile', text: loading ? '<i class="fas fa-spinner fa-spin mr-2"></i>Logging out...' : '<i class="fas fa-sign-out-alt mr-2"></i>Logout' }
        ];
        
        buttons.forEach(({ id, text }) => {
            const btn = document.getElementById(id);
            if (btn) {
                btn.innerHTML = text;
                btn.disabled = loading;
            }
        });
    };

    updateLogoutButtons(true);

    try {
        // If user has active shift, end it first
        if (hasActiveShift) {
            const shiftId = localStorage.getItem('current_shift_id');
            
            if (shiftId) {
                try {
                    
                    const endShiftData = {
                        shift_id: shiftId
                    };
                    
                    const response = await ShiftService.endShift(endShiftData);
                    
                    if (response.status === 'success') {
                        
                        localStorage.removeItem('current_shift_id');
                        localStorage.removeItem('shift_start_time');
                    } else {
                        console.warn('End shift response:', response.message);
                        showNotification(`Shift end warning: ${response.message}`, 'error');
                        
                        localStorage.removeItem('current_shift_id');
                        localStorage.removeItem('shift_start_time');
                    }
                    
                } catch (error) {
                    console.error('Error ending shift:', error);
                    showNotification('Failed to end shift properly, logging out anyway', 'error');
                    
                    // Clear local data even if end shift failed
                    localStorage.removeItem('current_shift_id');
                    localStorage.removeItem('shift_start_time');
                }
            }
        }

        // Proceed with logout
        await performLogout();

    } catch (error) {
        console.error('Logout error:', error);
        updateLogoutButtons(false);
        showNotification('Logout failed. Please try again.', 'error');
    }
};

// Perform logout
const performLogout = async () => {
    try {
        const token = localStorage.getItem('auth_token');
        
        if (token) {
            try {
                await AuthService.logout(token);
            } catch (error) {
                console.error('Logout API error:', error);
            }
        }

        localStorage.removeItem('auth_token');
        localStorage.removeItem('user_data');
        localStorage.removeItem('token_expires_at');
        localStorage.removeItem('current_shift_id');
        localStorage.removeItem('shift_start_time');
        localStorage.removeItem('current-sale-total');
        localStorage.removeItem('current-sale-items');
        localStorage.removeItem('daily-transactions');

        setTimeout(() => {
            window.location.href = '../login/index.html';
        }, 1000);

    } catch (error) {
        console.error('Logout error:', error);
        showNotification('Logout failed. Please try again.', 'error');
        throw error;
    }
};

// Update cashier user display
const updateCashierUserDisplay = async () => {
    try {
        const user = await AuthService.getCurrentUser();
        
        if (!user) {
            console.warn('No user data available');
            return;
        }

        let avatar = '';
        if (user.full_name && user.full_name.trim()) {
            avatar = user.full_name.trim().charAt(0).toUpperCase();
        }

        // Update all avatar elements
        const avatarElements = ['user-avatar', 'user-avatar-mobile', 'user-avatar-menu'];
        avatarElements.forEach(id => {
            const element = document.getElementById(id);
            if (element) element.textContent = avatar || 'C';
        });

        // Update all username elements
        const usernameElements = ['userName', 'userName-mobile'];
        usernameElements.forEach(id => {
            const element = document.getElementById(id);
            if (element) element.textContent = user.full_name || 'Cashier';
        });
        
        // Update shift status
        const shiftInfo = getCurrentShiftInfo();
        const currentShiftId = localStorage.getItem('current_shift_id');
        const hasActiveShift = !!(currentShiftId && shiftInfo.isActive);
        
        const shiftStatusElements = ['userShiftStatus', 'userShiftStatus-mobile'];
        shiftStatusElements.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                if (hasActiveShift) {
                    element.textContent = `On duty - ${shiftInfo.duration}`;
                } else {
                    element.textContent = 'Ready for service';
                }
            }
        });
        
    } catch (error) {
        console.error('Error updating user display:', error);
    }
};

// Update current time display
const updateTimeDisplay = () => {
    const timeElements = ['current-time', 'current-time-mobile', 'current-time-menu'];
    const dateElements = ['current-date', 'current-date-mobile'];
    
    const now = new Date();
    
    const timeString = now.toLocaleTimeString([], { 
        hour12: false,
        hour: '2-digit', 
        minute: '2-digit',
        second: '2-digit'
    });
    
    const dateString = now.toLocaleDateString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
    });
    
    timeElements.forEach(id => {
        const element = document.getElementById(id);
        if (element) element.textContent = timeString;
    });
    
    dateElements.forEach(id => {
        const element = document.getElementById(id);
        if (element) element.textContent = dateString;
    });
};

// Utility notification function
const showNotification = (message, type = 'info') => {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 px-6 py-4 rounded-2xl shadow-2xl z-50 transform translate-x-full transition-transform duration-300 ${
        type === 'success' ? 'bg-emerald-500 text-white' :
        type === 'error' ? 'bg-red-500 text-white' :
        'bg-blue-500 text-white'
    }`;
    notification.innerHTML = `
        <div class="flex items-center gap-3">
            <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
            <span class="font-medium">${message}</span>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (document.body.contains(notification)) {
                document.body.removeChild(notification);
            }
       }, 300);
    }, 4000);
};

export const renderCashierHeader = (containerId = 'header-container') => {
    const container = document.getElementById(containerId);
    if (container) {
        container.innerHTML = generateCashierHeaderHTML();
        initializeCashierHeaderInteractions();
        
        setTimeout(() => {
            updateCashierUserDisplay();
            updateTimeDisplay();
        }, 100);
    } else {
        console.error(`Header container with ID '${containerId}' not found`);
    }
};

const initializeCashierHeaderInteractions = () => {
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    const mobileMenuIcon = document.getElementById('mobile-menu-icon');
    
    if (mobileMenuBtn && mobileMenu) {
        mobileMenuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isHidden = mobileMenu.classList.contains('hidden');
            
            if (isHidden) {
                mobileMenu.classList.remove('hidden');
                mobileMenuIcon.classList.remove('fa-bars');
                mobileMenuIcon.classList.add('fa-times');
            } else {
                mobileMenu.classList.add('hidden');
                mobileMenuIcon.classList.remove('fa-times');
                mobileMenuIcon.classList.add('fa-bars');
            }
        });

        document.addEventListener('click', (e) => {
            if (!mobileMenuBtn.contains(e.target) && !mobileMenu.contains(e.target)) {
                mobileMenu.classList.add('hidden');
                mobileMenuIcon.classList.remove('fa-times');
                mobileMenuIcon.classList.add('fa-bars');
            }
        });

        window.addEventListener('resize', () => {
            if (window.innerWidth >= 1024) { 
                mobileMenu.classList.add('hidden');
                mobileMenuIcon.classList.remove('fa-times');
                mobileMenuIcon.classList.add('fa-bars');
            }
        });
    }

    // Logout buttons - handles shift check internally
    const logoutButtons = ['logoutBtn', 'logoutBtn-mobile'];
    logoutButtons.forEach(id => {
        const logoutBtn = document.getElementById(id);
        if (logoutBtn) {
            logoutBtn.addEventListener('click', handleLogout);
        }
    });

    startTimeTimer();
};

const startTimeTimer = () => {
    updateTimeDisplay();
    setInterval(() => {
        updateTimeDisplay();
        updateCashierUserDisplay(); 
    }, 1000); 
};

export const updateCashierUserInfo = (userData) => {
    updateCashierUserDisplay(userData);
};

const autoRenderCashierHeader = () => {
    setTimeout(() => {
        renderCashierHeader();
    }, 100);
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoRenderCashierHeader);
} else {
    autoRenderCashierHeader();
}