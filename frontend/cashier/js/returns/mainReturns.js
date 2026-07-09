// mainReturns.js
import { initializeReturns, setupEventListeners } from './returnsUtils.js';

document.addEventListener('DOMContentLoaded', () => {
    console.log("Main Returns: ");
    // Initialize returns and UI
    initializeReturns();
    
    // Set up all event listeners
    setupEventListeners();
});