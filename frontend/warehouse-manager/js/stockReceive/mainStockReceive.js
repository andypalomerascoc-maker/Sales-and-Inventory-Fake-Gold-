// mainStockReceive.js
import { initializeStockReceives, setupEventListeners } from './stockReceiveUtils.js';

document.addEventListener('DOMContentLoaded', () => {
    // Initialize stock receives and UI
    initializeStockReceives();
    
    // Set up all event listeners
    setupEventListeners();
});