// assignmentUtils.js - Refactored for location-based assignments
import AssignmentApiService from '../../api/assignApiService.js';
import { openAssignmentModal, showNotification } from './assignmentModal.js';

const ASSIGNMENTS_PER_PAGE = 5;
let currentPage = 1;
let allAssignments = [];

const elements = {
    assignmentsTable: document.querySelector('#assignments-table-body'),
    searchInput: document.querySelector('#search-assignments'),
    addAssignmentBtn: document.querySelector('#add-assignment-btn'),
    assignmentCount: document.querySelector('#assignment-count')
};

function renderAssignmentRow(assignment) {
    const statusColor = assignment.is_active == 1 ? 'green' : 'red';
    const statusText = assignment.is_active == 1 ? 'Active' : 'Inactive';
    const roleText = assignment.role_name?.replace('_', ' ').toUpperCase() || 'N/A';
    
    return `
        <tr class="group bg-white border-b border-gray-100 transition-all duration-300 hover:shadow-lg hover:shadow-emerald-100 hover:border-emerald-200">
            <!-- User Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-4">
                    <!-- User Avatar -->
                    <div class="relative flex-shrink-0">
                        <div class="w-12 h-12 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-xl flex items-center justify-center shadow-md group-hover:shadow-lg group-hover:scale-105 transition-all duration-300">
                            <i class="fas fa-user text-white text-lg"></i>
                        </div>
                        <!-- Status Indicator -->
                        <div class="absolute -top-1 -right-1 w-4 h-4 bg-${statusColor}-400 rounded-full border-2 border-white shadow-sm"></div>
                    </div>
                    
                    <!-- User Info -->
                    <div class="flex-1 min-w-0">
                        <div class="text-sm font-bold text-gray-900 group-hover:text-emerald-700 transition-colors duration-200 truncate">
                            ${assignment.full_name || 'N/A'}
                        </div>
                        <div class="text-xs text-gray-500 truncate">
                            ${assignment.email || 'No email'}
                        </div>
                    </div>
                </div>
            </td>
            
            <!-- Location Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-3">
                    <div class="w-8 h-8 bg-gradient-to-br from-purple-400 to-purple-500 rounded-lg flex items-center justify-center">
                        <i class="fas fa-warehouse text-white text-sm"></i>
                    </div>
                    <div>
                        <div class="text-sm font-semibold text-gray-900">
                            ${assignment.location_name || 'N/A'}
                        </div>
                        <div class="text-xs text-gray-500">
                            ${assignment.address || 'No Address'}
                        </div>
                    </div>
                </div>
            </td>
            
            <!-- Role Column -->
            <td class="px-4 lg:px-8 py-6">
                <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-gradient-to-r from-indigo-100 to-purple-100 text-indigo-800 border border-indigo-200 shadow-sm">
                    <div class="w-2 h-2 bg-indigo-400 rounded-full mr-2"></div>
                    ${roleText}
                </span>
            </td>
            
            <!-- Date Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm">
                    <div class="font-medium text-gray-900">${new Date(assignment.assigned_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                    <div class="text-xs text-gray-500 mt-1">Assigned</div>
                </div>
            </td>
            
            <!-- Status Column -->
            <td class="px-4 lg:px-8 py-6">
                <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-gradient-to-r from-${statusColor}-100 to-${statusColor === 'green' ? 'emerald' : statusColor}-100 text-${statusColor}-800 border border-${statusColor}-200 shadow-sm">
                    <div class="w-2 h-2 bg-${statusColor}-400 rounded-full mr-2 ${assignment.is_active === 1 ? 'animate-pulse' : ''}"></div>
                    ${statusText}
                </span>
            </td>
            
            <!-- Actions Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-2 opacity-60 group-hover:opacity-100 transition-opacity duration-300">
                    <!-- Edit Button -->
                    <button class="edit-btn w-8 h-8 bg-blue-500 hover:bg-blue-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${assignment.assign_id}" 
                            title="Edit Assignment">
                        <i class="fas fa-edit text-xs"></i>
                    </button>
                    
                    <!-- Delete Button -->
                    <button class="delete-btn w-8 h-8 bg-red-500 hover:bg-red-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${assignment.assign_id}" 
                            title="Delete Assignment">
                        <i class="fas fa-trash text-xs"></i>
                    </button>
                    
                    <!-- More Options -->
                    <button class="w-8 h-8 bg-gray-500 hover:bg-gray-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            title="More Options">
                        <i class="fas fa-ellipsis-v text-xs"></i>
                    </button>
                </div>
            </td>
        </tr>
    `;
}

export function renderAssignments(assignments) {
    allAssignments = assignments || [];
    const startIndex = (currentPage - 1) * ASSIGNMENTS_PER_PAGE;
    const endIndex = startIndex + ASSIGNMENTS_PER_PAGE;
    const assignmentsToDisplay = allAssignments.slice(startIndex, endIndex);
    
    elements.assignmentsTable.innerHTML = '';
    
    if (assignmentsToDisplay.length === 0) {
        elements.assignmentsTable.innerHTML = `
            <tr>
                <td colspan="6" class="px-4 lg:px-8 py-20">
                    <div class="flex flex-col items-center justify-center text-center max-w-md mx-auto">
                        <!-- Empty State Icon -->
                        <div class="relative mb-8">
                            <div class="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center shadow-lg">
                                <i class="fas fa-user-plus text-4xl text-gray-400"></i>
                            </div>
                            <div class="absolute -top-2 -right-2 w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center shadow-md">
                                <i class="fas fa-plus text-white text-sm"></i>
                            </div>
                        </div>
                        
                        <!-- Empty State Content -->
                        <h3 class="text-xl font-bold text-gray-900 mb-3">No Assignments Found</h3>
                        <p class="text-gray-500 mb-6 max-w-sm leading-relaxed">
                            ${elements.searchInput?.value ? 
                                "Your search didn't match any assignments. Try different criteria or create a new assignment." :
                                "You haven't created any assignments yet. Start by assigning users to warehouse locations."
                            }
                        </p>
                        
                        <!-- Action Buttons -->
                        <div class="flex flex-col sm:flex-row items-center gap-3">
                            <button id="empty-state-add-btn" class="px-6 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white rounded-xl font-semibold shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all duration-300 hover:scale-105 flex items-center space-x-2">
                                <i class="fas fa-user-plus"></i>
                                <span>Assign User</span>
                            </button>
                            ${elements.searchInput?.value ? `
                                <button id="clear-filters-btn" class="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-all duration-200 hover:scale-105 flex items-center space-x-2">
                                    <i class="fas fa-times text-sm"></i>
                                    <span>Clear Search</span>
                                </button>
                            ` : ''}
                        </div>
                    </div>
                </td>
            </tr>
        `;
        
        document.querySelector('#empty-state-add-btn')?.addEventListener('click', () => {
            openAssignmentModal();
        });
        
        // Add event listener for clear search button
        document.querySelector('#clear-filters-btn')?.addEventListener('click', () => {
            if (elements.searchInput) elements.searchInput.value = '';
            initializeAssignments();
        });
        
        return;
    }
    
    assignmentsToDisplay.forEach(assignment => {
        elements.assignmentsTable.innerHTML += renderAssignmentRow(assignment);
    });
    
    updatePaginationUI(allAssignments.length);
    updateAssignmentCount(allAssignments.length);
}

function updatePaginationUI(totalAssignments) {
    const totalPages = Math.ceil(totalAssignments / ASSIGNMENTS_PER_PAGE);
    const paginationContainer = document.querySelector('#pagination');
    
    if (!paginationContainer || totalPages <= 1) {
        if (paginationContainer) paginationContainer.innerHTML = '';
        return;
    }
    
    // Generate page numbers with smart truncation
    let pages = [];
    if (totalPages <= 7) {
        pages = Array.from({ length: totalPages }, (_, i) => i + 1);
    } else {
        if (currentPage <= 4) {
            pages = [1, 2, 3, 4, 5, '...', totalPages];
        } else if (currentPage >= totalPages - 3) {
            pages = [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
        } else {
            pages = [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
        }
    }
    
    paginationContainer.innerHTML = `
        <nav class="flex items-center justify-between">
            <div class="flex items-center space-x-2">
                <button class="page-prev ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-emerald-600" ${currentPage === 1 ? 'disabled' : ''}>
                    <i class="fas fa-chevron-left"></i>
                </button>
                
                <div class="flex items-center space-x-1">
                    ${pages.map(page => {
                        if (page === '...') {
                            return `<span class="px-3 py-1 text-gray-400">...</span>`;
                        }
                        
                        const isActive = currentPage === page;
                        return `
                            <button class="page-btn ${isActive ? 
                                'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/25' : 
                                'text-gray-600 hover:bg-gray-100 hover:text-emerald-600'
                            } w-10 h-10 flex items-center justify-center rounded-lg font-medium text-sm transition-all duration-200" 
                            data-page="${page}">
                                ${page}
                            </button>
                        `;
                    }).join('')}
                </div>
                
                <button class="page-next ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-emerald-600" ${currentPage === totalPages ? 'disabled' : ''}>
                    <i class="fas fa-chevron-right"></i>
                </button>
            </div>
            
            <div class="text-sm text-gray-500">
                Showing ${((currentPage - 1) * ASSIGNMENTS_PER_PAGE) + 1} to ${Math.min(currentPage * ASSIGNMENTS_PER_PAGE, totalAssignments)} of ${totalAssignments} assignments
            </div>
        </nav>
    `;
}

function updateAssignmentCount(count) {
    if (elements.assignmentCount) {
        elements.assignmentCount.textContent = count;
    }
}

export async function searchAssignments(searchTerm) {
    try {
        // If search is empty, load all assignments
        if (searchTerm.trim() === '') {
            initializeAssignments();
            return;
        }
        
        const response = await AssignmentApiService.searchAssignments(searchTerm);
        if (response.status === 'success') {
            currentPage = 1; // Reset to first page
            renderAssignments(response.data);
        }
    } catch (error) {
        console.error('Error searching assignments:', error);
        showNotification('Error searching assignments', 'error');
    }
}

export async function initializeAssignments() {
    try {
        const response = await AssignmentApiService.getAllAssignments();
        console.log('Assignments loaded successfully: ', response);
        if (response.status === 'success') {
            currentPage = 1; // Reset to first page
            renderAssignments(response.data);
        } else {
            console.error('Error loading assignments:', response.message);
            showNotification('Error loading assignments', 'error');
        }
    } catch (error) {
        console.error('Error initializing assignments:', error);
        showNotification('Error loading assignments', 'error');
    }
}

async function deleteAssignment(assignmentId) {
    const confirmed = confirm('⚠️ Delete Assignment\n\nAre you sure you want to delete this assignment? This action cannot be undone.');
    
    if (confirmed) {
        try {
            const response = await AssignmentApiService.deleteAssignment(assignmentId);
            if (response.status === 'success') {
                showNotification('Assignment deleted successfully!', 'success');
                initializeAssignments();
            } else {
                showNotification('Error deleting assignment: ' + response.message, 'error');
            }
        } catch (error) {
            console.error('Error deleting assignment:', error);
            showNotification('Error deleting assignment. Please try again.', 'error');
        }
    }
}

export function setupEventListeners() {
    // Search functionality with debounce
    let searchTimeout;
    if (elements.searchInput) {
        elements.searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchAssignments(e.target.value.trim());
            }, 300);
        });
    }

    if (elements.addAssignmentBtn) {
        elements.addAssignmentBtn.addEventListener('click', () => {
            openAssignmentModal();
        });
    }

    // Table event delegation
    if (elements.assignmentsTable) {
        elements.assignmentsTable.addEventListener('click', (e) => {
            const editBtn = e.target.closest('.edit-btn');
            const deleteBtn = e.target.closest('.delete-btn');
            
            if (editBtn) {
                e.preventDefault();
                const assignmentId = editBtn.dataset.id;
                openAssignmentModal(assignmentId);
            }
            
            if (deleteBtn) {
                e.preventDefault();
                const assignmentId = deleteBtn.dataset.id;
                deleteAssignment(assignmentId);
            }
        });
    }

    // Pagination event delegation
    document.addEventListener('click', (e) => {
        const pageBtn = e.target.closest('.page-btn');
        const prevBtn = e.target.closest('.page-prev');
        const nextBtn = e.target.closest('.page-next');
        
        if (pageBtn && !pageBtn.disabled) {
            const page = parseInt(pageBtn.dataset.page);
            if (page && page !== currentPage) {
                currentPage = page;
                renderAssignments(allAssignments);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
        
        if (prevBtn && !prevBtn.disabled && currentPage > 1) {
            currentPage--;
            renderAssignments(allAssignments);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        
        if (nextBtn && !nextBtn.disabled && currentPage < Math.ceil(allAssignments.length / ASSIGNMENTS_PER_PAGE)) {
            currentPage++;
            renderAssignments(allAssignments);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });
}