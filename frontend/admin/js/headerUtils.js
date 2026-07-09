// headerUtils.js

let profileDropdownButton = null;
let profileDropdown = null;
let logoutBtn = null;

const initializeHeaderElements = () => {
    profileDropdownButton = document.getElementById('profile-dropdown-button');
    profileDropdown = document.getElementById('profile-dropdown');
    logoutBtn = document.getElementById('logoutBtn');
};

const waitForHeaderComponents = () => {
    return new Promise((resolve) => {
        const checkComponents = () => {
            initializeHeaderElements();
            
            if (profileDropdownButton && profileDropdown) {
                resolve();
            } else {
                setTimeout(checkComponents, 100);
            }
        };
        
        checkComponents();
    });
};

const toggleProfileDropdown = () => {
    if (!profileDropdown) return;
    profileDropdown.classList.toggle('hidden');
};

const closeProfileDropdown = () => {
    if (!profileDropdown) return;
    profileDropdown.classList.add('hidden');
};

const handleDocumentClick = (e) => {
    if (!profileDropdownButton || !profileDropdown) return;
    
    if (e.target.closest('#profile-dropdown-button')) {
        toggleProfileDropdown();
    } else if (!e.target.closest('#profile-dropdown')) {
        closeProfileDropdown();
    }
};

const bindHeaderEvents = () => {
    document.addEventListener('click', handleDocumentClick);
    
};

export const initHeaderFunctionality = async () => {
    await waitForHeaderComponents();
    bindHeaderEvents();
    
};

export const getProfileDropdownState = () => {
    if (!profileDropdown) return false;
    return !profileDropdown.classList.contains('hidden');
};

// Auto-initialize header functionality
const autoInitHeader = () => {
    setTimeout(() => {
        initHeaderFunctionality();
    }, 150);
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInitHeader);
} else {
    autoInitHeader();
}