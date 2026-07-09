// mainStockTransfer.js
import { searchTransfers, setupEventListeners } from './stockTransferUtils.js'

document.addEventListener('DOMContentLoaded', () => {
    // Initialize stock receives and UI
    searchTransfers();
    
    // Set up all event listeners
    setupEventListeners();
});