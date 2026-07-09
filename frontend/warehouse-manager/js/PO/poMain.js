// poMain.js
import { initializePurchaseOrders, initializeUtils, setupEventListeners } from './poUtils.js';

document.addEventListener('DOMContentLoaded', async () => {
    // Initialize purchase orders and UI
    await initializeUtils();
    initializePurchaseOrders();
    
    // Set up all event listeners
    setupEventListeners();
    
    // Add any additional initialization code here
    console.log('Purchase Order Management System initialized successfully');
});