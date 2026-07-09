// mainWarehouseAdjustment.js
import { initializeStockAdjustments, setupEventListeners } from './stockAdjustmentUtils.js';

document.addEventListener('DOMContentLoaded', () => {
    // Initialize warehouse adjustments and UI
    initializeStockAdjustments();
    
    // Set up all event listeners
    setupEventListeners();
});