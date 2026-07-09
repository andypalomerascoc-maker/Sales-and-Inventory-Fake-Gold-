import { initializeAssignments, setupEventListeners } from './assignmentUtils.js';

document.addEventListener('DOMContentLoaded', () => {
    // Initialize assignments and UI
    initializeAssignments();
    
    // Set up all event listeners
    setupEventListeners();
});
