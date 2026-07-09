// mainLogin.js
import { setupEventListeners, checkExistingSession } from './loginUtils.js';

const hideLoadingScreen = () => {
    const loadingScreen = document.getElementById('loading-screen');
    if (loadingScreen) {
        loadingScreen.style.opacity = '0';
        setTimeout(() => {
            loadingScreen.style.display = 'none';
        }, 300);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    // Check if user is already logged in
    checkExistingSession();
    
    // Set up all event listeners
    setupEventListeners();

    hideLoadingScreen();
    
    // Focus on email input
    const emailInput = document.querySelector('#email');
    if (emailInput) {
        emailInput.focus();
    }
});