// sectionUtils.js
import SectionApiService from '../sectionApiService.js';
import { openSectionModal, showNotification } from './sectionModal.js';

const SECTIONS_PER_PAGE = 5;
let currentPage = 1;
let allSections = [];

const elements = {
    sectionsTable: document.querySelector('#sections-table-body'),
    searchInput: document.querySelector('#search-sections'),
    addSectionBtn: document.querySelector('#add-section-btn'),
    sectionCount: document.querySelector('#section-count')
};

function renderSectionRow(section) {
    const statusClass = section.is_active == 1 ? 'green' : 'red';
    const statusText = section.is_active == 1 ? 'Active' : 'Inactive';
    
    return `
        <tr class="group bg-white border-b border-gray-100 transition-all duration-300 hover:shadow-lg hover:shadow-blue-100 hover:border-blue-200">
            <!-- Section Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-4">
                    <!-- Section Icon -->
                    <div class="relative flex-shrink-0">
                        <div class="w-12 h-12 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-xl flex items-center justify-center shadow-md group-hover:shadow-lg group-hover:scale-105 transition-all duration-300">
                            <i class="fas fa-map-marker-alt text-white text-lg"></i>
                        </div>
                        <!-- Status Indicator -->
                        <div class="absolute -top-1 -right-1 w-4 h-4 bg-${statusClass}-400 rounded-full border-2 border-white shadow-sm"></div>
                    </div>
                    
                    <!-- Section Info -->
                    <div class="flex-1 min-w-0">
                        <div class="text-sm font-bold text-gray-900 group-hover:text-blue-700 transition-colors duration-200 truncate">
                            ${section.section_name.substring(0, 10)}...
                        </div>
                        <div class="text-xs text-gray-500 mt-1 flex items-center gap-2">
                            <span class="text-gray-300">•</span>
                            <div class="flex items-center">
                                <i class="fas fa-tags mr-1"></i>
                                ${section.category_name}
                            </div>
                        </div>
                    </div>
                </div>
            </td>
            
            <!-- Location Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center">
                    <div class="w-8 h-8 bg-gradient-to-br from-purple-100 to-purple-200 rounded-lg flex items-center justify-center mr-3">
                        <i class="fas fa-building text-purple-600 text-sm"></i>
                    </div>
                    <div>
                        <div class="text-sm font-medium text-gray-900">${section.location_name}</div>
                        <div class="text-xs text-gray-500 capitalize">${section.location_type}</div>
                    </div>
                </div>
            </td>
            
            <!-- Category Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center">
                    <div class="w-8 h-8 bg-gradient-to-br from-emerald-100 to-emerald-200 rounded-lg flex items-center justify-center mr-3">
                        <i class="fas fa-tags text-emerald-600 text-sm"></i>
                    </div>
                    <div>
                        <div class="text-sm font-medium text-gray-900">${section.category_name}</div>
                        <div class="text-xs text-gray-500">Category</div>
                    </div>
                </div>
            </td>
            
            <!-- Description Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="max-w-xs">
                    ${section.description ? `
                        <p class="text-sm text-gray-700 line-clamp-2 group-hover:text-gray-900 transition-colors duration-200">
                            ${section.description}
                        </p>
                        <div class="mt-2 flex items-center text-xs text-blue-600">
                            <i class="fas fa-info-circle mr-1"></i>
                            <span>Has description</span>
                        </div>
                    ` : `
                        <div class="flex items-center text-gray-400">
                            <i class="fas fa-minus-circle mr-2 text-xs"></i>
                            <span class="text-sm italic">No description</span>
                        </div>
                    `}
                </div>
            </td>
            
            <!-- Status Column -->
            <td class="px-4 lg:px-8 py-6">
                <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-gradient-to-r from-${statusClass}-100 to-${statusClass}-100 text-${statusClass}-800 border border-${statusClass}-200 shadow-sm">
                    <div class="w-2 h-2 bg-${statusClass}-400 rounded-full mr-2 ${section.is_active == 1 ? 'animate-pulse' : ''}"></div>
                    ${statusText}
                </span>
            </td>
            
            <!-- Date Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm">
                    <div class="font-medium text-gray-900">${section.created_at ? new Date(section.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                    <div class="text-xs text-gray-500 mt-1">${section.created_at ? new Date(section.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</div>
                </div>
            </td>
            
            <!-- Actions Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-2 opacity-60 group-hover:opacity-100 transition-opacity duration-300">
                    <!-- Edit Button -->
                    <button class="edit-btn w-8 h-8 bg-blue-500 hover:bg-blue-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${section.section_id}" 
                            title="Edit Section">
                        <i class="fas fa-edit text-xs"></i>
                    </button>
                    
                    <!-- Delete Button -->
                    <button class="delete-btn w-8 h-8 bg-red-500 hover:bg-red-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${section.section_id}" 
                            title="Delete Section">
                        <i class="fas fa-trash text-xs"></i>
                    </button>
                </div>
            </td>
        </tr>
    `;
}

export function renderSections(sections) {
    allSections = sections || [];
    const startIndex = (currentPage - 1) * SECTIONS_PER_PAGE;
    const endIndex = startIndex + SECTIONS_PER_PAGE;
    const sectionsToDisplay = allSections.slice(startIndex, endIndex);
    
    elements.sectionsTable.innerHTML = '';
    
    if (sectionsToDisplay.length === 0) {
        elements.sectionsTable.innerHTML = `
            <tr>
                <td colspan="7" class="px-4 lg:px-8 py-20">
                    <div class="flex flex-col items-center justify-center text-center max-w-md mx-auto">
                        <!-- Empty State Icon -->
                        <div class="relative mb-8">
                            <div class="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center shadow-lg">
                                <i class="fas fa-map-marker-alt text-4xl text-gray-400"></i>
                            </div>
                            <div class="absolute -top-2 -right-2 w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center shadow-md">
                                <i class="fas fa-plus text-white text-sm"></i>
                            </div>
                        </div>
                        
                        <!-- Empty State Content -->
                        <h3 class="text-xl font-bold text-gray-900 mb-3">No Sections Found</h3>
                        <p class="text-gray-500 mb-6 max-w-sm leading-relaxed">
                            ${elements.searchInput?.value ? 
                                "Your search didn't match any sections. Try different keywords or create a new section." :
                                "You haven't created any sections yet. Start organizing your locations by adding your first section."
                            }
                        </p>
                        
                        <!-- Action Buttons -->
                        <div class="flex flex-col sm:flex-row items-center gap-3">
                            <button id="empty-state-add-btn" class="px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl font-semibold shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 transition-all duration-300 hover:scale-105 flex items-center space-x-2">
                                <i class="fas fa-plus"></i>
                                <span>Add New Section</span>
                            </button>
                            ${elements.searchInput?.value ? `
                                <button id="clear-search-btn" class="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-all duration-200 hover:scale-105 flex items-center space-x-2">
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
            openSectionModal();
        });
        
        // Add event listener for clear search button
        document.querySelector('#clear-search-btn')?.addEventListener('click', () => {
            elements.searchInput.value = '';
            initializeSections();
        });
        
        return;
    }
    
    sectionsToDisplay.forEach(section => {
        elements.sectionsTable.innerHTML += renderSectionRow(section);
    });
    
    updatePaginationUI(allSections.length);
    updateSectionCount(allSections.length);
}

function updatePaginationUI(totalSections) {
    const totalPages = Math.ceil(totalSections / SECTIONS_PER_PAGE);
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
                <button class="page-prev ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-blue-600" ${currentPage === 1 ? 'disabled' : ''}>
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
                                'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/25' : 
                                'text-gray-600 hover:bg-gray-100 hover:text-blue-600'
                            } w-10 h-10 flex items-center justify-center rounded-lg font-medium text-sm transition-all duration-200" 
                            data-page="${page}">
                                ${page}
                            </button>
                        `;
                    }).join('')}
                </div>
                
                <button class="page-next ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-blue-600" ${currentPage === totalPages ? 'disabled' : ''}>
                    <i class="fas fa-chevron-right"></i>
                </button>
            </div>
            
            <div class="text-sm text-gray-500">
                Showing ${((currentPage - 1) * SECTIONS_PER_PAGE) + 1} to ${Math.min(currentPage * SECTIONS_PER_PAGE, totalSections)} of ${totalSections} sections
            </div>
        </nav>
    `;
}

function updateSectionCount(count) {
    elements.sectionCount.textContent = count;
}

export async function searchSections(searchTerm) {
    try {
        // If search is empty, load all sections
        if (searchTerm.trim() === '') {
            initializeSections();
            return;
        }
        
        const response = await SectionApiService.searchSections(searchTerm);
        if (response.status === 'success') {
            currentPage = 1; // Reset to first page
            renderSections(response.data);
        }
    } catch (error) {
        console.error('Error searching sections:', error);
        showNotification('Error searching sections', 'error');
    }
}

export async function initializeSections() {
    try {
        const response = await SectionApiService.getAllSections();
        if (response.status === 'success') {
            currentPage = 1; // Reset to first page
            renderSections(response.data);
        } else {
            console.error('Error loading sections:', response.message);
            showNotification('Error loading sections', 'error');
        }
    } catch (error) {
        console.error('Error initializing sections:', error);
        showNotification('Error loading sections', 'error');
    }
}

async function deleteSection(sectionId) {
    console.log('Deleting section:', sectionId);
    const confirmed = confirm('⚠️ Delete Section\n\nAre you sure you want to delete this section? Items in this section will not be deleted but will become unassigned.');
    
    if (confirmed) {
        try {
            const response = await SectionApiService.deleteSection(sectionId);
            if (response.status === 'success') {
                showNotification('Section deleted successfully!', 'success');
                initializeSections();
            } else {
                showNotification('Error deleting section: ' + response.message, 'error');
            }
        } catch (error) {
            console.error('Error deleting section:', error);
            showNotification('Error deleting section. Please try again.', 'error');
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
                searchSections(e.target.value.trim());
            }, 300);
        });
    }

    if (elements.addSectionBtn) {
        elements.addSectionBtn.addEventListener('click', () => {
            openSectionModal();
        });
    }

    // Table event delegation
    if (elements.sectionsTable) {
        elements.sectionsTable.addEventListener('click', (e) => {
            const editBtn = e.target.closest('.edit-btn');
            const deleteBtn = e.target.closest('.delete-btn');
            
            if (editBtn) {
                e.preventDefault();
                const sectionId = editBtn.dataset.id;
                openSectionModal(sectionId);
            }
            
            if (deleteBtn) {
                e.preventDefault();
                const sectionId = deleteBtn.dataset.id;
                deleteSection(sectionId);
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
                renderSections(allSections);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
        
        if (prevBtn && !prevBtn.disabled && currentPage > 1) {
            currentPage--;
            renderSections(allSections);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        
        if (nextBtn && !nextBtn.disabled && currentPage < Math.ceil(allSections.length / SECTIONS_PER_PAGE)) {
            currentPage++;
            renderSections(allSections);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });
}