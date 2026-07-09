// headerGenerator.js
import AuthService from '../../login/api/authService.js';

// Header action buttons configuration
const quickActionButtons = [
    {
        id: 'notifications-btn',
        icon: 'fas fa-bell',
        tooltip: 'Notifications',
        hasNotification: true,
        notificationColor: 'bg-red-500',
        notificationAnimation: 'animate-pulse'
    },
    {
        id: 'messages-btn',
        icon: 'fas fa-envelope',
        tooltip: 'Messages',
        hasNotification: true,
        notificationColor: 'bg-blue-500',
        notificationAnimation: ''
    },
    {
        id: 'help-btn',
        icon: 'fas fa-question-circle',
        tooltip: 'Help',
        hasNotification: false
    }
];

// Profile dropdown menu items
const profileMenuItems = [
    {
        href: '#',
        icon: 'fas fa-user',
        label: 'My Profile',
        type: 'link'
    },
    {
        href: '#',
        icon: 'fas fa-cog',
        label: 'Settings',
        type: 'link'
    },
    {
        href: '#',
        icon: 'fas fa-shield-alt',
        label: 'Security',
        type: 'link'
    },
    {
        href: '#',
        icon: 'fas fa-bell',
        label: 'Notifications',
        type: 'link'
    },
    {
        href: '#',
        icon: 'fas fa-sign-out-alt',
        label: 'Sign Out',
        type: 'logout',
        id: 'logoutBtn',
        className: 'text-red-600 hover:bg-red-50'
    }
];

// Generate profile dropdown menu item HTML
const generateProfileMenuItem = (item) => {
    if (item.type === 'logout') {
        return `
            <button id="${item.id || ''}" class="flex items-center px-4 py-3 text-sm ${item.className || 'text-gray-700 hover:bg-emerald-50 hover:text-emerald-600'} transition-all duration-300 group w-full text-left">
                <i class="${item.icon} mr-3 ${item.className ? 'text-red-400 group-hover:text-red-500' : 'text-gray-400 group-hover:text-emerald-500'} transition-colors duration-300"></i>
                <span>${item.label}</span>
            </button>
        `;
    }
    
    return `
        <a href="${item.href}" class="flex items-center px-4 py-3 text-sm text-gray-700 hover:bg-emerald-50 hover:text-emerald-600 transition-all duration-300 group">
            <i class="${item.icon} mr-3 text-gray-400 group-hover:text-emerald-500 transition-colors duration-300"></i>
            <span>${item.label}</span>
        </a>
    `;
};

// Generate complete header HTML
const generateHeaderHTML = () => {
    const regularMenuItems = profileMenuItems.filter(item => item.type !== 'logout');
    const logoutItem = profileMenuItems.find(item => item.type === 'logout');
    
    const regularMenuHTML = regularMenuItems.map(item => generateProfileMenuItem(item)).join('');
    const logoutHTML = logoutItem ? generateProfileMenuItem(logoutItem) : '';

    return `
        <header class="bg-white shadow-sm border-b border-gray-200 fixed top-0 left-0 right-0 z-40 lg:left-64 transition-all duration-300">
            <div class="flex items-center justify-between px-4 py-3 lg:px-6">
                <!-- Mobile Menu Button -->
                <button id="mobile-menu-button" class="lg:hidden p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500" aria-label="Open sidebar">
                    <i class="fas fa-bars text-xl"></i>
                </button>

                <!-- Search Bar (hidden on mobile) -->
                <div class="hidden md:flex flex-1 max-w-md mx-8">
                    <div class="relative w-full">
                        <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                            <i class="fas fa-search text-gray-400"></i>
                        </div>
                        <input type="text" id="global-search" placeholder="Search anything..." class="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:bg-white transition-all duration-300 text-gray-700 placeholder-gray-500">
                        <div class="absolute inset-y-0 right-0 pr-4 flex items-center">
                            <kbd class="hidden sm:inline-flex items-center px-2 py-1 text-xs font-medium text-gray-400 bg-gray-100 rounded-lg">⌘K</kbd>
                        </div>
                    </div>
                </div>

                <!-- Right Section -->
                <div class="flex items-center space-x-3">
                    <!-- Quick Actions -->
                    <div class="hidden sm:flex items-center space-x-2">
                        <!-- Notifications -->
                        <button id="notifications-btn" class="relative py-3 px-5 text-gray-600 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 transition-all duration-300 group">
                            <i class="fas fa-bell text-lg group-hover:scale-110 transition-transform duration-300"></i>
                            <span class="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse"></span>
                            <span class="absolute top-1 right-[-1.5] w-5 h-5 bg-red-100 rounded-full animate-ping opacity-75"></span>
                        </button>

                        <!-- Messages -->
                        <button id="messages-btn" class="relative py-3 px-5 text-gray-600 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 transition-all duration-300 group">
                            <i class="fas fa-envelope text-lg group-hover:scale-110 transition-transform duration-300"></i>
                            <span class="absolute top-2 right-2 w-2.5 h-2.5 bg-blue-500 rounded-full"></span>
                        </button>

                        <!-- Help -->
                        <button id="help-btn" class="py-3 px-5 text-gray-600 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 transition-all duration-300 group">
                            <i class="fas fa-question-circle text-lg group-hover:scale-110 transition-transform duration-300"></i>
                        </button>
                    </div>

                    <!-- Divider -->
                    <div class="hidden sm:block w-px h-8 bg-gray-200"></div>

                    <!-- Profile Section -->
                    <div class="relative">
                        <button id="profile-dropdown-button" class="flex items-center space-x-3 p-2 rounded-xl hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 transition-all duration-300 group">
                            <!-- Avatar -->
                            <div class="relative">
                                <div class="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-shadow duration-300">
                                    <span id="user-avatar" class="text-white text-sm font-bold">A</span>
                                </div>
                                <div class="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-400 border-2 border-white rounded-full"></div>
                            </div>
                            
                            <!-- User Info -->
                            <div class="hidden md:block text-left">
                                <p class="text-sm font-semibold text-gray-800" id="userName">Administrator</p>
                                <p class="text-xs text-gray-500" id="userRole">Administrator</p>
                            </div>
                            
                            <!-- Dropdown Arrow -->
                            <i class="fas fa-chevron-down text-xs text-gray-400 group-hover:text-gray-600 transition-colors duration-300"></i>
                        </button>

                        <!-- Dropdown Menu -->
                        <div id="profile-dropdown" class="hidden absolute right-0 mt-3 w-64 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50 backdrop-blur-sm">
                            <!-- User Info Header -->
                            <div class="px-4 py-3 border-b border-gray-100">
                                <div class="flex items-center space-x-3">
                                    <div class="w-12 h-12 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center">
                                        <span id="user-avatar-dropdown" class="text-white text-lg font-bold">A</span>
                                    </div>
                                    <div>
                                        <p class="text-sm font-semibold text-gray-800" id="userNameDropdown">Administrator</p>
                                        <p class="text-xs text-gray-500" id="userEmail">Loading...</p>
                                    </div>
                                </div>
                            </div>

                            <!-- Menu Items -->
                            <div class="py-2">
                                ${regularMenuHTML}
                            </div>

                            <!-- Divider -->
                            <div class="border-t border-gray-100 my-2"></div>

                            <!-- Logout -->
                            <div class="py-2">
                                ${logoutHTML}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </header>
    `;
};

// Handle logout functionality
const handleLogout = async () => {
    try {

        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-3 text-red-400"></i>Signing out...';
            logoutBtn.disabled = true;
        }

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

        setTimeout(() => {
            window.location.href = '../login/index.html';
        }, 1000);

    } catch (error) {
        console.error('Logout error:', error);
        
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.innerHTML = '<i class="fas fa-sign-out-alt mr-3 text-red-400"></i>Sign Out';
            logoutBtn.disabled = false;
        }
        alert('Logout failed. Please try again.');
    }
};

// Update admin user display - FIXED VERSION
const updateAdminUserDisplay = async () => {
    try {
        const user = await AuthService.getCurrentUser();
        console.log('Current User: ', user);
        
        if (!user) {
            console.warn('No user data available');
            return;
        }

        let avatar = '';
        if (user.full_name && user.full_name.trim()) {
            avatar = user.full_name.trim().charAt(0).toUpperCase();
        }

        // Update elements with admin data
        const userName = document.getElementById('userName');
        const userRole = document.getElementById('userRole');
        const userNameDropdown = document.getElementById('userNameDropdown');
        const userEmail = document.getElementById('userEmail');
        const userAvatar = document.getElementById('user-avatar');
        const userAvatarDropdown = document.getElementById('user-avatar-dropdown');

        if (userName) userName.textContent = user.full_name || 'User';
        if (userRole) userRole.textContent = user.role_name || 'User Role';
        if (userNameDropdown) userNameDropdown.textContent = user.full_name || 'User';
        if (userEmail) userEmail.textContent = user.email || 'No email';
        if (userAvatar) userAvatar.textContent = avatar || 'U';
        if (userAvatarDropdown) userAvatarDropdown.textContent = avatar || 'U';
        
    } catch (error) {
        console.error('Error updating user display:', error);
    }
};

// Render header into container - MODIFIED
export const renderHeader = (containerId = 'header-container') => {
    const container = document.getElementById(containerId);
    if (container) {
        container.innerHTML = generateHeaderHTML();
        initializeHeaderInteractions();
        
        // Use a small delay to ensure DOM is fully rendered before updating user info
        setTimeout(() => {
            updateAdminUserDisplay();
        }, 100);
    } else {
        console.error(`Header container with ID '${containerId}' not found`);
    }
};
// Initialize header interactions
const initializeHeaderInteractions = () => {
    const profileDropdownButton = document.getElementById('profile-dropdown-button');
    const profileDropdown = document.getElementById('profile-dropdown');
    
    if (profileDropdownButton && profileDropdown) {
        profileDropdownButton.addEventListener('click', (e) => {
            e.stopPropagation();
            profileDropdown.classList.toggle('hidden');
        });

        document.addEventListener('click', (e) => {
            if (!profileDropdownButton.contains(e.target) && !profileDropdown.contains(e.target)) {
                profileDropdown.classList.add('hidden');
            }
        });
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }

    quickActionButtons.forEach(button => {
        const element = document.getElementById(button.id);
        if (element) {
            element.addEventListener('click', (e) => {
                e.preventDefault();
                handleQuickAction(button.id);
            });
        }
    });

    const searchInput = document.getElementById('global-search');
    if (searchInput) {
        document.addEventListener('keydown', (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
                e.preventDefault();
                searchInput.focus();
            }
        });

        let searchTimeout;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                handleGlobalSearch(e.target.value);
            }, 300);
        });
    }
};

// Handle quick action button clicks
const handleQuickAction = (buttonId) => {
    switch (buttonId) {
        case 'notifications-btn':
            console.log('Notifications clicked');
            break;
        case 'messages-btn':
            console.log('Messages clicked');
            break;
        case 'help-btn':
            console.log('Help clicked');
            break;
        default:
            console.log(`Unknown action: ${buttonId}`);
    }
};

// Handle global search
const handleGlobalSearch = (query) => {
    if (query.trim()) {
        console.log('Searching for:', query);
    }
};

// Export function to update user info
export const updateHeaderUserInfo = () => {
    updateAdminUserDisplay();
};

// Export function to get profile dropdown state
export const getProfileDropdownState = () => {
    const dropdown = document.getElementById('profile-dropdown');
    return dropdown ? !dropdown.classList.contains('hidden') : false;
};

// Auto-initialize header when DOM is ready
const autoRenderHeader = () => {
    setTimeout(() => {
        renderHeader();
    }, 100);
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoRenderHeader);
} else {
    autoRenderHeader();
}