// mainStock.js
import { initializeStock, setupEventListeners, loadWarehouses } from './warehouseStockUtils.js';

document.addEventListener('DOMContentLoaded', () => {
    // Initialize stock data and UI
    initializeStock();
    
    // Load warehouses for the filter dropdown
    loadWarehouses();
    
    // Set up all event listeners
    setupEventListeners();
});