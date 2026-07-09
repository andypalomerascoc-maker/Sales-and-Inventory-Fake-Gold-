// sidebarGenerator.js
// Navigation menu items configuration
const navigationItems = [
    {
        href: 'dashboard.html',
        icon: 'fas fa-tachometer-alt',
        label: 'Dashboard',
        type: 'link'
    },
    {
        href: 'users.html',
        icon: 'fas fa-users',
        label: 'Users',
        type: 'link'
    },
    {
        href: 'stockOnHand.html',
        icon: 'fas fa-boxes',
        label: 'Stock On Hand',
        type: 'link'
    },
    {
        id: 'product-dropdown',
        icon: 'fas fa-box',
        label: 'Product Management',
        type: 'dropdown',
        children: [
            {
                href: 'products.html',
                icon: 'fas fa-box',
                label: 'Products'
            },
            {
                href: 'categories.html',
                icon: 'fas fa-tags',
                label: 'Categories'
            },
            {
                href: 'brands.html',
                icon: 'fas fa-cube',
                label: 'Brands'
            },
            {
                href: 'units.html',
                icon: 'fas fa-ruler',
                label: 'Units'
            }
        ]
    },
    // {
    //     href: 'locationSection.html',
    //     icon: 'fas fa-layer-group',
    //     label: 'Location Sections',
    //     type: 'link'
    // },
    {
        href: 'Sales.html',
        icon: 'fas fa-chart-line',
        label: 'Sales',
        type: 'link'
    },
    {
        href: 'warehouse.html',
        icon: 'fas fa-warehouse',
        label: 'Warehouse',
        type: 'link'
    },
    {
        href: 'cashier-shifts.html',
        icon: 'fas fa-cash-register',
        label: 'Cashier Shifts',
        type: 'link'
    },
    // {
    //     href: 'counters.html',
    //     icon: 'fas fa-cash-register',
    //     label: 'Counters',
    //     type: 'link'
    // },
    {
         id: 'supplier-dropdown', 
        icon: 'fas fa-truck',
        label: 'Supplier Management',
        type: 'dropdown',
        children: [
            {
                href: 'supplier.html',
                icon: 'fas fa-truck',
                label: 'Suppliers',
                type: 'link'
            },
            {
                href: 'supplier-product.html',
                icon: 'fas fa-boxes',
                label: 'Supplier Products',
                type: 'link'
            },
        ]
    },
    // {
    //     href: 'assignWarehouse.html',
    //     icon: 'fas fa-user-tag',
    //     label: 'Assign',
    //     type: 'link'
    // }
];

const settingsItems = [
    {
        href: '#',
        icon: 'fas fa-cog',
        label: 'General'
    },
    {
        href: '#',
        icon: 'fas fa-shield-alt',
        label: 'Security'
    },
    {
        href: '#',
        icon: 'fas fa-bell',
        label: 'Notifications'
    }
];

const supportItems = [
    {
        href: '#',
        icon: 'fas fa-question-circle',
        label: 'Help Center'
    },
    {
        href: '#',
        icon: 'fas fa-headset',
        label: 'Contact Support'
    }
];

// Get current page name
const getCurrentPageName = () => {
    const path = window.location.pathname;
    const filename = path.split('/').pop();
    
    if (filename === '' || filename === 'index.html' || filename === 'dashboard.html') {
        return 'dashboard';
    }
    
    return filename.replace('.html', '');
};

// Check if a link should be active
const isLinkActive = (href) => {
    if (href === '#' || href.startsWith('http')) {
        return false;
    }
    
    const linkPage = href.replace('.html', '');
    const currentPage = getCurrentPageName();
    
    return linkPage === currentPage;
};

// Check if dropdown should be open (has active child)
const checkIfDropdownChildActive = (children) => {
    const currentPage = getCurrentPageName();
    return children.some(child => {
        const childPage = child.href.replace('.html', '');
        return childPage === currentPage;
    });
};

// Generate navigation link HTML with active state
const generateNavLink = (item) => {
    const isActive = isLinkActive(item.href);
    
    const activeClasses = isActive 
        ? 'bg-gradient-to-r from-emerald-400/30 to-teal-500/30 text-white shadow-lg font-semibold backdrop-blur-sm border border-emerald-300/50' 
        : 'text-white/90 hover:bg-white/10 hover:text-white';
    
    const iconClasses = isActive 
        ? `${item.icon} w-5 h-5 mr-3 text-white transition-colors duration-300` 
        : `${item.icon} w-5 h-5 mr-3 group-hover:text-white transition-colors duration-300`;
    
    return `
        <a href="${item.href}" class="nav-link-modern flex items-center px-4 py-3.5 rounded-xl transition-all duration-300 group backdrop-blur-sm relative overflow-hidden ${activeClasses}">
            <i class="${iconClasses}"></i>
            <span class="font-medium">${item.label}</span>
            <div class="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-500"></div>
        </a>
    `;
};

// Generate dropdown HTML with active state
const generateDropdown = (item) => {
    const dropdownId = item.id || 'dropdown';
    const toggleId = `${dropdownId}-toggle`;
    const menuId = `${dropdownId}-menu`;
    const arrowId = `${dropdownId}-arrow`;
    
    const hasActiveChild = checkIfDropdownChildActive(item.children);
    const isOpen = hasActiveChild;
    
    const childrenHTML = item.children.map(child => {
        const isChildActive = isLinkActive(child.href);
        const childActiveClass = isChildActive ? 'bg-white/10 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white';
        
        return `
            <a href="${child.href}" class="sub-menu-item flex items-center px-4 py-3 rounded-lg transition-all duration-300 group relative ${childActiveClass}">
                <i class="${child.icon} w-4 h-4 mr-3 ${isChildActive ? 'text-white' : 'group-hover:text-white'} transition-colors duration-300"></i>
                <span class="font-medium text-xs">${child.label}</span>
                ${isChildActive ? '<div class="absolute left-0 top-0 bottom-0 w-0.5 h-full bg-white/60"></div>' : '<div class="absolute left-0 top-1/2 w-0.5 h-0 bg-white/60 transition-all duration-300 group-hover:h-full transform -translate-y-1/2"></div>'}
            </a>
        `;
    }).join('');

    const toggleClasses = hasActiveChild 
        ? 'bg-gradient-to-r from-emerald-400/30 to-teal-500/30 text-white shadow-lg font-semibold backdrop-blur-sm border border-emerald-300/50' 
        : 'text-white/90 hover:bg-white/10 hover:text-white';

    return `
        <div class="relative">
            <button id="${toggleId}" class="nav-link-modern flex items-center justify-between w-full px-4 py-3.5 rounded-xl transition-all duration-300 group backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-white/20 relative overflow-hidden ${toggleClasses}">
                <div class="flex items-center">
                    <i class="${item.icon} w-5 h-5 mr-3 ${hasActiveChild ? 'text-white' : 'group-hover:text-white'} transition-colors duration-300"></i>
                    <span class="font-medium text-xs">${item.label}</span>
                </div>
                <i id="${arrowId}" class="fas fa-chevron-down text-xs transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}"></i>
                <div class="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-500"></div>
            </button>
            
            <div id="${menuId}" class="overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? 'max-h-80 opacity-100' : 'max-h-0 opacity-0'}">
                <div class="mt-2 ml-2 space-y-1 border-l-2 border-white/20 pl-4">
                    ${childrenHTML}
                </div>
            </div>
        </div>
    `;
};

// Generate section with items
const generateSection = (items, sectionTitle = null) => {
    const itemsHTML = items.map(item => {
        if (item.type === 'dropdown') {
            return generateDropdown(item);
        } else {
            return generateNavLink(item);
        }
    }).join('');

    const titleHTML = sectionTitle ? `
        <h3 class="px-4 text-xs font-semibold text-white/60 uppercase tracking-wider mb-2">${sectionTitle}</h3>
    ` : '';

    return `
        ${titleHTML}
        <div class="space-y-2">
            ${itemsHTML}
        </div>
    `;
};

// Generate complete sidebar HTML
const generateSidebarHTML = () => {
    return `
        <aside id="sidebar" class="bg-gradient-to-r from-emerald-500 to-teal-600 fixed top-0 left-0 z-50 w-64 h-full shadow-lg transform -translate-x-full lg:translate-x-0 transition-transform duration-300 ease-in-out">
            <!-- Sidebar Header -->
            <div class="flex items-center justify-between p-5">
                <div class="flex items-center">
                    <div class="w-10 h-10 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-xl flex items-center justify-center mr-3 shadow-lg">
                        <i class="fas fa-chart-line text-white text-lg"></i>
                    </div>
                    <span class="text-xl font-bold text-white tracking-wide">FAKE GOLD</span>
                </div>
                <button id="sidebar-close" class="lg:hidden p-3 rounded-xl text-white hover:text-emerald-100 hover:bg-emerald-600/50 backdrop-blur-sm transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-white/50" aria-label="Close sidebar">
                    <i class="fas fa-times text-xl"></i>
                </button>
            </div>

            <!-- Navigation Menu -->
            <nav class="sidebar-nav mt-6 px-4 h-[calc(100vh-120px)] overflow-y-hidden hover:overflow-y-auto 
                        [&::-webkit-scrollbar]:w-2
                        [&::-webkit-scrollbar-track]:bg-white/10 
                        [&::-webkit-scrollbar-track]:rounded-full
                        [&::-webkit-scrollbar-thumb]:bg-white/30
                        [&::-webkit-scrollbar-thumb]:rounded-full
                        [&::-webkit-scrollbar-thumb]:hover:bg-white/40
                        [&::-webkit-scrollbar]:hover:w-2.5
                        transition-all duration-300">
                        
                <!-- Main Navigation -->
                ${generateSection(navigationItems)}

                <!-- Divider -->
                <div class="border-t border-emerald-400/30 my-6"></div>

                <!-- Settings Section -->
                ${generateSection(settingsItems, 'Settings')}

                <!-- Divider -->
                <div class="border-t border-emerald-400/30 my-6"></div>

                <!-- Support Section -->
                ${generateSection(supportItems, 'Support')}
            </nav>
        </aside>

        <!-- Mobile Overlay -->
        <div id="sidebar-overlay" class="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden hidden"></div>
    `;
};

// Initialize dropdown functionality
const initializeDropdowns = () => {
    // Find all dropdown items
    const dropdowns = navigationItems.filter(item => item.type === 'dropdown');
    
    dropdowns.forEach(dropdown => {
        const dropdownId = dropdown.id || 'dropdown';
        const toggleId = `${dropdownId}-toggle`;
        const menuId = `${dropdownId}-menu`;
        const arrowId = `${dropdownId}-arrow`;
        
        const toggleButton = document.getElementById(toggleId);
        const dropdownMenu = document.getElementById(menuId);
        const arrow = document.getElementById(arrowId);
        
        if (toggleButton && dropdownMenu && arrow) {
            toggleButton.addEventListener('click', () => {
                const isOpen = !dropdownMenu.classList.contains('max-h-0');
                
                if (isOpen) {
                    // Close dropdown
                    dropdownMenu.classList.add('max-h-0', 'opacity-0');
                    dropdownMenu.classList.remove('max-h-80', 'opacity-100');
                    arrow.classList.remove('rotate-180');
                } else {
                    // Open dropdown
                    dropdownMenu.classList.remove('max-h-0', 'opacity-0');
                    dropdownMenu.classList.add('max-h-80', 'opacity-100');
                    arrow.classList.add('rotate-180');
                }
            });
        }
    });
};

// Render sidebar into container
export const renderSidebar = (containerId = 'sidebar-container') => {
    const container = document.getElementById(containerId);
    if (container) {
        container.innerHTML = generateSidebarHTML();
        initializeDropdowns();
    } else {
        console.error(`Sidebar container with ID '${containerId}' not found`);
    }
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderSidebar);
} else {
    renderSidebar();
}