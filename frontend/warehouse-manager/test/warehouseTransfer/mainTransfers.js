// mainTransfers.js
import { setupEventListeners, initializeTransfers } from './stockTransferUtils.js';

document.addEventListener('DOMContentLoaded', () => {
    // Initialize transfers and UI
    initializeTransfers();
    
    // Set up all event listeners
    setupEventListeners();
   
});