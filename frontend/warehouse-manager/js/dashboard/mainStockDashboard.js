// mainStockDashboard.js
import { initializeStockDashboard, setupStockEventListeners } from './stockDashboardUtils.js';

document.addEventListener('DOMContentLoaded', () => {
    // Initialize stock dashboard data and UI
    initializeStockDashboard();
    
    // Set up all event listeners
    setupStockEventListeners();
});