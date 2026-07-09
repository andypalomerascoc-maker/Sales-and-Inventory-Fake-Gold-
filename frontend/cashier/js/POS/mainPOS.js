// posSystem.js - Main POS system entry point
import { initializePOS, setupEventListeners } from './posUtils.js';

document.addEventListener('DOMContentLoaded', async () => {
    // Initialize POS system and UI
    await initializePOS();
    
    // Set up all event listeners
    setupEventListeners();
});