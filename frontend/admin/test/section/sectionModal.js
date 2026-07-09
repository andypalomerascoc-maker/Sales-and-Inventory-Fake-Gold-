// sectionModal.js
import SectionApiService from '../sectionApiService.js';
import { initializeSections } from './sectionUtils.js';

const modal = document.createElement('div');
modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 hidden p-4 animate-in fade-in duration-300';
modal.innerHTML = `
    <div class="relative bg-white/95 backdrop-blur-xl rounded-3xl w-full max-w-2xl max-h-[95vh] overflow-hidden shadow-2xl shadow-black/20 border border-white/20 animate-in zoom-in-95 slide-in-from-bottom-4 duration-500">
        <!-- Modal Header -->
        <div class="relative bg-gradient-to-r from-blue-500 via-blue-600 to-indigo-600 px-8 py-6">
            <!-- Background Pattern -->
            <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.1"%3E%3Ccircle cx="7" cy="7" r="7"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-30"></div>
            
            <div class="relative flex justify-between items-center">
                <div class="flex items-center gap-4">
                    <div class="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                        <i class="fas fa-map-marker-alt text-white text-xl"></i>
                    </div>
                    <div>
                        <h3 class="text-2xl font-bold text-white mb-1">Add New Section</h3>
                        <p class="text-blue-100 text-sm">Create a new location section</p>
                    </div>
                </div>
                <button class="modal-close w-10 h-10 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl flex items-center justify-center text-white hover:text-white transition-all duration-200 hover:scale-105">
                    <i class="fas fa-times text-lg"></i>
                </button>
            </div>
        </div>
        
        <!-- Modal Content -->
        <div class="overflow-y-auto max-h-[calc(95vh-120px)] bg-slate-50/50">
            <form id="section-form" class="p-8">
                <div class="space-y-6">
                    <!-- Location Selection -->
                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                        <label class="block text-sm font-bold text-slate-700 mb-4">
                            <i class="fas fa-building text-blue-500 mr-2"></i>Location Information
                        </label>
                        
                        <div class="space-y-4">
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Location *</label>
                                <select name="location_id" required 
                                    class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200">
                                    <option value="">Select a location...</option>
                                </select>
                                <p id="location-error" class="text-red-500 text-sm mt-2 hidden"></p>
                            </div>
                        </div>
                    </div>

                    <!-- Category Selection -->
                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                        <label class="block text-sm font-bold text-slate-700 mb-4">
                            <i class="fas fa-tags text-purple-500 mr-2"></i>Category Information
                        </label>
                        
                        <div class="space-y-4">
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Category *</label>
                                <select name="category_id" required disabled
                                    class="w-full px-4 py-3 bg-gray-100 border border-slate-300 rounded-xl focus:ring-4 focus:ring-purple-500/20 focus:border-purple-500 transition-all duration-200 disabled:opacity-50">
                                    <option value="">Select a location first...</option>
                                </select>
                                <p id="category-error" class="text-red-500 text-sm mt-2 hidden"></p>
                                <p class="text-sm text-slate-500 mt-2">
                                    <i class="fas fa-info-circle mr-1"></i>
                                    Only categories not yet assigned to this location will be shown
                                </p>
                            </div>
                        </div>
                    </div>

                    <!-- Section Information -->
                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                        <label class="block text-sm font-bold text-slate-700 mb-4">
                            <i class="fas fa-map-marker-alt text-blue-500 mr-2"></i>Section Information
                        </label>
                        
                        <div class="space-y-4">
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Section Name *</label>
                                <input type="text" name="section_name" required 
                                    class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200 placeholder-slate-400"
                                    placeholder="Enter section name">
                                <p id="name-error" class="text-red-500 text-sm mt-2 hidden"></p>
                            </div>
                            
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Description</label>
                                <textarea name="description" rows="3" 
                                    class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200 placeholder-slate-400 resize-none"
                                    placeholder="Brief description of this section..."></textarea>
                            </div>
                        </div>
                    </div>
                </div>
                
                <!-- Form Actions -->
                <div class="flex items-center justify-between pt-8 mt-8 border-t border-slate-200">
                    <div class="flex items-center text-sm text-slate-500">
                        <i class="fas fa-asterisk text-xs text-red-400 mr-1"></i>
                        Required fields are marked with an asterisk
                    </div>
                    
                    <div class="flex items-center gap-4">
                        <button type="button" class="modal-close px-6 py-3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl transition-all duration-200 hover:scale-[1.02]">
                            <i class="fas fa-times mr-2"></i>Cancel
                        </button>
                        <button type="submit" class="px-8 py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 transition-all duration-300 hover:scale-[1.02]">
                            <i class="fas fa-save mr-2"></i>Save Section
                        </button>
                    </div>
                </div>
            </form>
        </div>
        
        <!-- Loading Overlay -->
        <div id="modal-loading" class="hidden absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-10">
            <div class="text-center">
                <div class="w-16 h-16 bg-gradient-to-br from-blue-400 to-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
                    <i class="fas fa-spinner animate-spin text-white text-xl"></i>
                </div>
                <p class="text-slate-600 font-semibold">Saving section...</p>
            </div>
        </div>
    </div>
`;
document.body.appendChild(modal);

const modalCloseButtons = modal.querySelectorAll('.modal-close');
const sectionForm = modal.querySelector('#section-form');
const nameError = modal.querySelector('#name-error');
const locationError = modal.querySelector('#location-error');
const categoryError = modal.querySelector('#category-error');
const locationSelect = modal.querySelector('select[name="location_id"]');
const categorySelect = modal.querySelector('select[name="category_id"]');
let currentSectionId = null;

export async function openSectionModal(sectionId = null) {
    currentSectionId = sectionId;
    document.body.style.overflow = 'hidden';
    
    const title = modal.querySelector('h3');
    title.textContent = sectionId ? 'Edit Section' : 'Add New Section';

    // Clear previous errors
    nameError.classList.add('hidden');
    locationError.classList.add('hidden');
    categoryError.classList.add('hidden');

    // Load locations dropdown
    try {
        const locationsResponse = await SectionApiService.getAllLocations();
        if (locationsResponse.status === 'success') {
            locationSelect.innerHTML = '<option value="">Select a location...</option>';
            locationsResponse.data.forEach(location => {
                locationSelect.innerHTML += `<option value="${location.location_id}">${location.location_name} (${location.location_type})</option>`;
            });
        }
    } catch (error) {
        console.error('Error loading locations:', error);
        showNotification('Failed to load locations', 'error');
    }

    if (!sectionId) {
        sectionForm.reset();
        // Reset category dropdown
        categorySelect.disabled = true;
        categorySelect.innerHTML = '<option value="">Select a location first...</option>';
        categorySelect.classList.add('bg-gray-100');
        categorySelect.classList.remove('bg-white');
    }
    
    try {
        if (sectionId) {
            console.log('sectionId: ', sectionId)
            const response = await SectionApiService.getSection(sectionId);
            console.log('Get section response: ', response)
            if (response.status === 'success') {
                const section = response.data;
                
                // Populate form fields
                Object.keys(section).forEach(key => {
                    const input = sectionForm.querySelector(`[name="${key}"]`);
                    if (input) {
                        input.value = section[key] || '';
                    }
                });

                // After setting location, load and set categories
                if (section.location_id) {
                    await loadCategoriesForLocation(section.location_id);
                    categorySelect.value = section.category_id;
                }
            }
        }
    } catch (error) {
        console.error('Error loading section:', error);
        showNotification('Failed to load section data', 'error');
    }
    
    modal.classList.remove('hidden');
}

async function loadCategoriesForLocation(locationId) {
    if (!locationId) {
        categorySelect.disabled = true;
        categorySelect.innerHTML = '<option value="">Select a location first...</option>';
        categorySelect.classList.add('bg-gray-100');
        categorySelect.classList.remove('bg-white');
        return;
    }

    try {
        // Show loading state
        categorySelect.innerHTML = '<option value="">Loading categories...</option>';
        categorySelect.disabled = true;

        // Get available categories for this location
        const response = await SectionApiService.getAvailableCategoriesForLocation(locationId);
        
        if (response.status === 'success') {
            categorySelect.innerHTML = '<option value="">Select a category...</option>';
            
            if (response.data.length === 0) {
                categorySelect.innerHTML = '<option value="">No available categories for this location</option>';
                categorySelect.disabled = true;
                categorySelect.classList.add('bg-gray-100');
                categorySelect.classList.remove('bg-white');
            } else {
                response.data.forEach(category => {
                    categorySelect.innerHTML += `<option value="${category.category_id}">${category.category_name} : ${category.description}</option>`;
                });
                categorySelect.disabled = false;
                categorySelect.classList.remove('bg-gray-100');
                categorySelect.classList.add('bg-white');
            }
        } else {
            categorySelect.innerHTML = '<option value="">Error loading categories</option>';
            categorySelect.disabled = true;
        }
    } catch (error) {
        console.error('Error loading categories for location:', error);
        categorySelect.innerHTML = '<option value="">Error loading categories</option>';
        categorySelect.disabled = true;
    }
}

function closeModal() {
    modal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    currentSectionId = null;
}

async function handleFormSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(sectionForm);
    const formObject = Object.fromEntries(formData.entries());
    console.log('GET DATA IN OBJECT: ', formObject)
    
    // Validate required fields
    if (!formObject.location_id) {
        locationError.textContent = 'Location selection is required';
        locationError.classList.remove('hidden');
        return;
    }

    if (!formObject.category_id) {
        categoryError.textContent = 'Category selection is required';
        categoryError.classList.remove('hidden');
        return;
    }

    if (!formObject.section_name.trim()) {
        nameError.textContent = 'Section name is required';
        nameError.classList.remove('hidden');
        return;
    }

    // Handle checkbox value
    formObject.is_active = 1;

    try {
        // Check if category already exists for this location (only if not editing same section)
        const categoryCheckResponse = await SectionApiService.checkCategoryLocation(
            formObject.location_id,
            formObject.category_id, 
            currentSectionId
        );

        if (categoryCheckResponse.data.exists) {
            categoryError.textContent = 'This category already has a section in this location';
            categoryError.classList.remove('hidden');
            return;
        }

        // Check if section name already exists for this location
        const nameCheckResponse = await SectionApiService.checkSectionName(
            formObject.location_id,
            formObject.section_name, 
            currentSectionId
        );
        
        if (nameCheckResponse.data.exists) {
            nameError.textContent = 'Section name already exists for this location';
            nameError.classList.remove('hidden');
            return;
        }
    } catch (error) {
        console.error('Error validating section data:', error);
        showNotification('Error validating section data', 'error');
        return;
    }
    
    // Show loading state
    const loadingOverlay = modal.querySelector('#modal-loading');
    loadingOverlay.classList.remove('hidden');
    
    try {
        let response;
        if (currentSectionId) {
            response = await SectionApiService.updateSection(currentSectionId, formObject);
        } else {
            response = await SectionApiService.createSection(formObject);
        }
        
        if (response.status === 'success') {
            showNotification(
                currentSectionId ? 'Section updated successfully!' : 'Section created successfully!', 
                'success'
            );
            closeModal();
            initializeSections();
        } else {
            showNotification(response.message || 'Operation failed', 'error');
        }
    } catch (error) {
        console.error('Error saving section:', error);
        showNotification('Error saving section: ' + (error.response?.data?.message || error.message), 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
    }
}

// Set up event listeners
modalCloseButtons.forEach(btn => {
    btn.addEventListener('click', closeModal);
});

sectionForm.addEventListener('submit', handleFormSubmit);

// Location change handler
locationSelect.addEventListener('change', (e) => {
    const locationId = e.target.value;
    loadCategoriesForLocation(locationId);
    
    // Clear any existing errors
    locationError.classList.add('hidden');
    categoryError.classList.add('hidden');
});

modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
});

// Simple notification function
export function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 px-6 py-4 rounded-2xl shadow-2xl z-50 transform translate-x-full transition-transform duration-300 ${
        type === 'success' ? 'bg-emerald-500 text-white' :
        type === 'error' ? 'bg-red-500 text-white' :
        'bg-blue-500 text-white'
    }`;
    notification.innerHTML = `
        <div class="flex items-center gap-3">
            <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
            <span class="font-medium">${message}</span>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(full)';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 4000);
}