// mainPurchaseReturns.js
import { initializePurchaseReturns, setupEventListeners } from './purchaseReturnsUtils.js';

document.addEventListener('DOMContentLoaded', () => {
    // Initialize purchase returns and UI
    initializePurchaseReturns();
    
    // Set up all event listeners
    setupEventListeners();
});