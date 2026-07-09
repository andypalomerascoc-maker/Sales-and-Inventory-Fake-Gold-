// mainSales.js
import { initializeSales, setupEventListeners } from './salesUtils.js';

document.addEventListener('DOMContentLoaded', () => {
    // Initialize sales and UI
    initializeSales();
    
    // Set up all event listeners
    setupEventListeners();
});