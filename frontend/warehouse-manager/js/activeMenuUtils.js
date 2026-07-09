// activeMenuUtils.js

let currentPage = null;

const getCurrentPageName = () => {
    const path = window.location.pathname;
    const filename = path.split('/').pop();
    
    if (filename === '' || filename === 'index.html' || filename === 'dashboard.html') {
        return 'dashboard';
    }
    
    return filename.replace('.html', '');
};

const waitForSidebarMenu = () => {
    return new Promise((resolve) => {
        const checkSidebar = () => {
            const sidebar = document.getElementById('sidebar');
            if (sidebar) {
                resolve(sidebar);
            } else {
                setTimeout(checkSidebar, 100);
            }
        };
        
        checkSidebar();
    });
};

const setActiveMenuState = (link) => {
    // Remove any existing active classes
    link.classList.remove('text-white/90', 'hover:bg-white/10', 'hover:text-white', 'nav-link-modern');
    
    // Add active state classes
    link.classList.add(
        'bg-gradient-to-r',
        'from-emerald-400/30',
        'to-teal-500/30',
        'text-white',
        'shadow-lg',
        'font-semibold',
        'backdrop-blur-sm',
        'border',
        'border-emerald-300/50'
    );
    
    // Update icon color
    const icon = link.querySelector('i');
    if (icon) {
        icon.classList.remove('group-hover:text-white');
        icon.classList.add('text-white');
    }
};

const setInactiveMenuState = (link) => {
    // Remove active state classes
    link.classList.remove(
        'bg-gradient-to-r',
        'from-emerald-400/30',
        'to-teal-500/30',
        'text-white',
        'shadow-lg',
        'font-semibold',
        'backdrop-blur-sm',
        'border',
        'border-emerald-300/50'
    );
    
    // Add inactive state classes
    link.classList.add('text-white/90', 'hover:bg-white/10', 'hover:text-white', 'nav-link-modern');
    
    // Update icon color
    const icon = link.querySelector('i');
    if (icon) {
        icon.classList.remove('text-white');
        icon.classList.add('group-hover:text-white');
    }
};

const applyActiveMenuStates = (sidebar) => {
    const navLinks = sidebar.querySelectorAll('nav a[href]');
    
    navLinks.forEach(link => {
        const href = link.getAttribute('href');
        
        // Skip non-page links
        if (href === '#' || href.startsWith('http')) {
            return;
        }
        
        const linkPage = href.replace('.html', '');
        
        if (linkPage === currentPage) {
            setActiveMenuState(link);
        } else {
            setInactiveMenuState(link);
        }
    });
};

export const initActiveMenu = async () => {
    currentPage = getCurrentPageName();
    
    try {
        const sidebar = await waitForSidebarMenu();
        applyActiveMenuStates(sidebar);
    } catch (error) {
        console.error('Error initializing active menu:', error);
    }
};

export const updateActiveMenu = (pageName) => {
    currentPage = pageName;
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        applyActiveMenuStates(sidebar);
    }
};

export const getCurrentActivePage = () => {
    return currentPage;
};

// Auto-initialize active menu
const autoInitActiveMenu = () => {
    initActiveMenu();
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInitActiveMenu);
} else {
    autoInitActiveMenu();
}