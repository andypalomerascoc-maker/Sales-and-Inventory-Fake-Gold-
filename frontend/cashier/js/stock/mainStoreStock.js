// mainStoreStock.js
import { initializeStoreStock, setupStoreStockEventListeners } from './storeStockUtils.js';

document.addEventListener('DOMContentLoaded', () => {
    // Initialize store stock data and UI
    initializeStoreStock();
    
    // Set up all event listeners
    setupStoreStockEventListeners();
});