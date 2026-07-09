// componentLoaderUtils.js
import { initSidebarToggle } from './sidebarUtils.js';
import { initHeaderFunctionality } from './headerUtils.js';
import { initActiveMenu } from './activeMenuUtils.js';
import { renderSidebar } from '../components/sidebar.js';
import { renderHeader } from '../components/header.js';
import AuthService from '../../login/api/authService.js'

const hideLoadingScreen = () => {
    const loadingScreen = document.getElementById('loading-screen');
    if (loadingScreen) {
        loadingScreen.style.opacity = '0';
        setTimeout(() => {
            loadingScreen.style.display = 'none';
        }, 300);
    }
};

const setBodyMargin = () => {
    document.body.style.marginTop = '64px';
};

const waitForContainers = () => {
    return new Promise((resolve, reject) => {
        let attempts = 0;
        const maxAttempts = 50; 
        
        const checkContainers = () => {
            attempts++;
            const headerContainer = document.getElementById('header-container');
            const sidebarContainer = document.getElementById('sidebar-container');
            
            if (headerContainer && sidebarContainer) {
                resolve({ headerContainer, sidebarContainer });
            } else if (attempts >= maxAttempts) {
                console.error('Containers not found after maximum attempts');
                reject(new Error('Containers not found'));
            } else {
                setTimeout(checkContainers, 100);
            }
        };
        
        checkContainers();
    });
};

// Render components using generators
const renderComponents = async () => {
    try {
        await waitForContainers();
        
        renderHeader('header-container');
        
        renderSidebar('sidebar-container');
        
        await new Promise(resolve => setTimeout(resolve, 100));
        
    } catch (error) {
        console.error('Error rendering components:', error);
    }
};


const initializeUtilities = async () => {
    
    try {
        await initSidebarToggle();
        
        await initHeaderFunctionality();
        

        try {
            await initActiveMenu();
        } catch (error) {
            console.warn('Active menu initialization failed:', error);
        }
        
        
        // Debug sidebar state
        if (typeof debugSidebar === 'function') {
            debugSidebar();
        }
        
    } catch (error) {
        console.error('Error initializing utilities:', error);
    }
};

export const initializeComponents = async () => {
    try {
        
        hideLoadingScreen();
        
        setBodyMargin();
        
        await renderComponents();
        
        await new Promise(resolve => setTimeout(resolve, 200));
        
        await initializeUtilities();

        handleSubWarehouseElement();
        
        
    } catch (error) {
        console.error('Error initializing components:', error);
        
        setTimeout(() => {
            const mobileMenuButton = document.getElementById('mobile-menu-button');
            const sidebar = document.getElementById('sidebar');
            
            if (mobileMenuButton && sidebar) {
                mobileMenuButton.addEventListener('click', () => {
                    sidebar.classList.toggle('-translate-x-full');
                });
            }
        }, 500);
    }
};

const handleSubWarehouseElement = () => {
    try {
        const isSubWarehouse = document.getElementById('isSubWarehouse');
        const user = AuthService.getCurrentUser();
        
        if (!isSubWarehouse) {
            return;
        }
        
        if (user && user.is_main === "0") {
            isSubWarehouse.classList.remove('hidden');
        } else {
            isSubWarehouse.classList.add('hidden');
        }
    } catch (error) {
        console.error('Error handling sub-warehouse element:', error);
    }
};

const autoInitializeComponents = () => {
    setTimeout(() => {
        initializeComponents();
    }, 100);
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInitializeComponents);
} else {
    autoInitializeComponents();
}