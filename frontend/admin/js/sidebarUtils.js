// sidebarUtils.js

let sidebar = null;
let overlay = null;
let mobileMenuButton = null;
let sidebarCloseButton = null;
let isOpen = false;
let isInitialized = false;

const initializeSidebarElements = () => {
    sidebar = document.getElementById('sidebar');
    overlay = document.getElementById('sidebar-overlay');
    mobileMenuButton = document.getElementById('mobile-menu-button');
    sidebarCloseButton = document.getElementById('sidebar-close');
    
};

const waitForSidebarComponents = () => {
    return new Promise((resolve, reject) => {
        let attempts = 0;
        const maxAttempts = 50; // 5 seconds max wait time
        
        const checkComponents = () => {
            attempts++;
            initializeSidebarElements();
            
            if (sidebar && overlay && mobileMenuButton && sidebarCloseButton) {
                resolve();
            } else if (attempts >= maxAttempts) {
                console.error('Sidebar components not found after maximum attempts:', {
                    sidebar: !!sidebar,
                    overlay: !!overlay,
                    mobileMenuButton: !!mobileMenuButton,
                    sidebarCloseButton: !!sidebarCloseButton
                });
                reject(new Error('Sidebar components not found'));
            } else {
                setTimeout(checkComponents, 100);
            }
        };
        
        checkComponents();
    });
};

const toggleSidebar = (e) => {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    
    if (isOpen) {
        closeSidebar();
    } else {
        openSidebar();
    }
};

const openSidebar = () => {
    if (!sidebar || !overlay) {
        console.error('Sidebar elements not available for opening');
        return;
    }
    
    
    // Remove the translate class to show sidebar
    sidebar.classList.remove('-translate-x-full');
    sidebar.classList.add('translate-x-0');
    
    // Show overlay
    overlay.classList.remove('hidden');
    overlay.classList.add('opacity-50');
    
    isOpen = true;
    
    // Prevent body scroll on mobile
    if (window.innerWidth < 1024) {
        document.body.style.overflow = 'hidden';
        document.body.classList.add('sidebar-open');
    }
    
    // Update aria attributes
    sidebar.setAttribute('aria-hidden', 'false');
    overlay.setAttribute('aria-hidden', 'false');
    
    // Focus management for accessibility
    if (sidebarCloseButton) {
        sidebarCloseButton.focus();
    }
};

const closeSidebar = () => {
    if (!sidebar || !overlay) {
        console.error('Sidebar elements not available for closing');
        return;
    }
    
    
    // Hide sidebar with translate
    sidebar.classList.add('-translate-x-full');
    sidebar.classList.remove('translate-x-0');
    
    // Hide overlay
    overlay.classList.add('hidden');
    overlay.classList.remove('opacity-50');
    
    isOpen = false;
    
    // Restore body scroll
    document.body.style.overflow = '';
    document.body.classList.remove('sidebar-open');
    
    // Update aria attributes
    sidebar.setAttribute('aria-hidden', 'true');
    overlay.setAttribute('aria-hidden', 'true');
    
    // Return focus to menu button for accessibility
    if (mobileMenuButton) {
        mobileMenuButton.focus();
    }
};

const handleSidebarResize = () => {
    const isLargeScreen = window.innerWidth >= 1024;
    
    if (isLargeScreen) {
        // On large screens, show sidebar and hide overlay
        if (sidebar) {
            sidebar.classList.remove('-translate-x-full');
            sidebar.classList.add('translate-x-0');
        }
        if (overlay) {
            overlay.classList.add('hidden');
            overlay.classList.remove('opacity-50');
        }
        // Reset body scroll
        document.body.style.overflow = '';
        document.body.classList.remove('sidebar-open');
        isOpen = false; // Reset state for large screens
    } else {
        // On small screens, hide sidebar by default
        if (sidebar && !isOpen) {
            sidebar.classList.add('-translate-x-full');
            sidebar.classList.remove('translate-x-0');
        }
        if (overlay && !isOpen) {
            overlay.classList.add('hidden');
            overlay.classList.remove('opacity-50');
        }
    }
};

const setupSidebarResizeHandler = () => {
    let resizeTimer;
    
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            handleSidebarResize();
        }, 250);
    });
    
    // Initial setup
    handleSidebarResize();
};

const bindSidebarEvents = () => {
    
    // Mobile menu button click
    if (mobileMenuButton) {
        // Remove any existing listeners to prevent duplicates
        mobileMenuButton.removeEventListener('click', toggleSidebar);
        mobileMenuButton.addEventListener('click', toggleSidebar);
    } else {
        console.error('Mobile menu button not found');
    }
    
    // Sidebar close button click
    if (sidebarCloseButton) {
        sidebarCloseButton.removeEventListener('click', closeSidebar);
        sidebarCloseButton.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            closeSidebar();
        });
    } else {
        console.error('Sidebar close button not found');
    }
    
    // Overlay click to close
    if (overlay) {
        overlay.removeEventListener('click', closeSidebar);
        overlay.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            closeSidebar();
        });
    } else {
        console.error('Overlay not found');
    }
    
    // Escape key to close sidebar
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isOpen) {
            closeSidebar();
        }
    });
    
    // Prevent scroll when sidebar is open on mobile
    if (sidebar) {
        sidebar.addEventListener('touchmove', (e) => {
            // Allow scrolling within the sidebar itself
            e.stopPropagation();
        }, { passive: true });
    }
    
    // Prevent body scroll when overlay is touched
    if (overlay) {
        overlay.addEventListener('touchmove', (e) => {
            e.preventDefault();
        }, { passive: false });
    }
};

// Public methods
export const getSidebarState = () => {
    return {
        isOpen: isOpen,
        isMobile: window.innerWidth < 1024,
        isInitialized: isInitialized
    };
};

export const forceSidebarClose = () => {
    if (isInitialized) {
        closeSidebar();
    }
};

export const forceSidebarOpen = () => {
    if (isInitialized && window.innerWidth < 1024) {
        openSidebar();
    }
};

export const initSidebarToggle = async () => {
    if (isInitialized) {
        return;
    }
    
    try {
        await waitForSidebarComponents();
        bindSidebarEvents();
        setupSidebarResizeHandler();
        isInitialized = true;
    } catch (error) {
        console.error('Failed to initialize sidebar:', error);
        setTimeout(() => {
            initializeSidebarElements();
            if (mobileMenuButton) {
                bindSidebarEvents();
                setupSidebarResizeHandler();
                isInitialized = true;
            }
        }, 1000);
    }
};

// Auto-initialize if DOM is ready
const autoInitSidebar = () => {
    // Add a longer delay to ensure components are fully rendered
    setTimeout(() => {
        initSidebarToggle();
    }, 200);
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInitSidebar);
} else {
    autoInitSidebar();
}