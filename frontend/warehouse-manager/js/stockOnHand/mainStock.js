// mainStock.js
import { initializeStock, setupEventListeners } from './stockUtils.js';

document.addEventListener('DOMContentLoaded', () => {
    // Initialize stock data and UI
    initializeStock();
    
    // Set up all event listeners
    setupEventListeners();
});