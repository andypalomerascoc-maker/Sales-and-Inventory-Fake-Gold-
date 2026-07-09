// assignmentModal.js - Refactored for locations
import AssignmentApiService from '../../api/assignApiService.js';
import { initializeAssignments } from './assignmentUtils.js';

const modal = document.createElement('div');
modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 hidden p-4 animate-in fade-in duration-300';
modal.innerHTML = `
    <div class="relative bg-white/95 backdrop-blur-xl rounded-3xl w-full max-w-2xl max-h-[95vh] overflow-hidden shadow-2xl shadow-black/20 border border-white/20 animate-in zoom-in-95 slide-in-from-bottom-4 duration-500">
        <!-- Modal Header -->
        <div class="relative bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 px-8 py-6">
            <!-- Background Pattern -->
            <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.1"%3E%3Ccircle cx="7" cy="7" r="7"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-30"></div>
            
            <div class="relative flex justify-between items-center">
                <div class="flex items-center gap-4">
                    <div class="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                        <i class="fas fa-user-plus text-white text-xl"></i>
                    </div>
                    <div>
                        <h3 class="text-2xl font-bold text-white mb-1">Assign User to Location</h3>
                        <p class="text-emerald-100 text-sm">Create a new warehouse location assignment</p>
                    </div>
                </div>
                <button class="modal-close w-10 h-10 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl flex items-center justify-center text-white hover:text-white transition-all duration-200 hover:scale-105">
                    <i class="fas fa-times text-lg"></i>
                </button>
            </div>
        </div>
        
        <!-- Modal Content -->
        <div class="overflow-y-auto max-h-[calc(95vh-120px)] bg-slate-50/50">
            <form id="assignment-form" class="p-8">
                <div class="space-y-6">
                    <!-- User Selection -->
                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                        <label class="block text-sm font-bold text-slate-700 mb-4">
                            <i class="fas fa-user text-emerald-500 mr-2"></i>User Selection
                        </label>
                        
                        <div>
                            <label class="block text-sm font-semibold text-slate-700 mb-2">Select User *</label>
                            <select name="user_id" required 
                                class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200">
                                <option value="">Select a user...</option>
                            </select>
                            <p id="user-error" class="text-red-500 text-sm mt-2 hidden"></p>
                        </div>
                    </div>

                    <!-- Location Selection -->
                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                        <label class="block text-sm font-bold text-slate-700 mb-4">
                            <i class="fas fa-warehouse text-emerald-500 mr-2"></i>Location Selection
                        </label>
                        
                        <div>
                            <label class="block text-sm font-semibold text-slate-700 mb-2">Select Warehouse Location *</label>
                            <select name="location_id" required 
                                class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200">
                                <option value="">Select a warehouse location...</option>
                            </select>
                            <p id="location-error" class="text-red-500 text-sm mt-2 hidden"></p>
                        </div>
                    </div>

                    <!-- Assignment Details -->
                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                        <label class="block text-sm font-bold text-slate-700 mb-4">
                            <i class="fas fa-calendar text-emerald-500 mr-2"></i>Assignment Details
                        </label>
                        
                        <div class="space-y-4">
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Assigned Date *</label>
                                <input type="date" name="assigned_date" required 
                                    class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200">
                                <p id="date-error" class="text-red-500 text-sm mt-2 hidden"></p>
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
                        <button type="submit" class="px-8 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all duration-300 hover:scale-[1.02]">
                            <i class="fas fa-save mr-2"></i>Save Assignment
                        </button>
                    </div>
                </div>
            </form>
        </div>
        
        <!-- Loading Overlay -->
        <div id="modal-loading" class="hidden absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-10">
            <div class="text-center">
                <div class="w-16 h-16 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
                    <i class="fas fa-spinner animate-spin text-white text-xl"></i>
                </div>
                <p class="text-slate-600 font-semibold">Saving assignment...</p>
            </div>
        </div>
    </div>
`;
document.body.appendChild(modal);

const modalCloseButtons = modal.querySelectorAll('.modal-close');
const assignmentForm = modal.querySelector('#assignment-form');
const userError = modal.querySelector('#user-error');
const locationError = modal.querySelector('#location-error');
const dateError = modal.querySelector('#date-error');
const userSelect = modal.querySelector('[name="user_id"]');
const locationSelect = modal.querySelector('[name="location_id"]');
let currentAssignmentId = null;

export async function openAssignmentModal(assignmentId = null) {
    currentAssignmentId = assignmentId;
    document.body.style.overflow = 'hidden';
    
    const title = modal.querySelector('h3');
    const subtitle = modal.querySelector('p');
    
    if (assignmentId) {
        title.textContent = 'Edit Assignment';
        subtitle.textContent = 'Update location assignment details';
    } else {
        title.textContent = 'Assign User to Location';
        subtitle.textContent = 'Create a new warehouse location assignment';
    }

    // Clear errors and form
    if (!assignmentId) {
        assignmentForm.reset();
        clearErrors();
        // Set default date to today
        const today = new Date().toISOString().split('T')[0];
        modal.querySelector('[name="assigned_date"]').value = today;
    }
    
    try {
        // Load users and warehouse locations
        await Promise.all([loadUsers(), loadWarehouseLocations()]);
        
        if (assignmentId) {
            const response = await AssignmentApiService.getAssignment(assignmentId);
            if (response.status === 'success') {
                const assignment = response.data;
                
                // Populate form fields
                userSelect.value = assignment.user_id || '';
                locationSelect.value = assignment.location_id || '';
                modal.querySelector('[name="assigned_date"]').value = assignment.assigned_date || '';
            }
        }
    } catch (error) {
        console.error('Error loading assignment:', error);
        showNotification('Failed to load assignment data', 'error');
    }
    
    modal.classList.remove('hidden');
}

async function loadUsers() {
    try {
        const response = await AssignmentApiService.getAvailableUsers();
        if (response.status === 'success') {
            const users = response.data;
            
            userSelect.innerHTML = '<option value="">Select a user...</option>';
            users.forEach(user => {
                userSelect.innerHTML += `
                    <option value="${user.user_id}">
                        ${user.full_name} - ${user.role_name || 'No Role'}
                    </option>
                `;
            });
        }
    } catch (error) {
        console.error('Error loading users:', error);
        showNotification('Failed to load users', 'error');
    }
}

async function loadWarehouseLocations() {
    try {
        const response = await AssignmentApiService.getWarehouseLocations();
        if (response.status === 'success') {
            const locations = response.data;
            
            locationSelect.innerHTML = '<option value="">Select a warehouse location...</option>';
            locations.forEach(location => {
                locationSelect.innerHTML += `
                    <option value="${location.location_id}">
                        ${location.location_name} - ${location.address || 'No Address'}
                    </option>
                `;
            });
        }
    } catch (error) {
        console.error('Error loading warehouse locations:', error);
        showNotification('Failed to load warehouse locations', 'error');
    }
}

function clearErrors() {
    userError.classList.add('hidden');
    locationError.classList.add('hidden');
    dateError.classList.add('hidden');
}

function closeModal() {
    modal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    currentAssignmentId = null;
}

async function handleFormSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(assignmentForm);
    const formObject = Object.fromEntries(formData.entries());
    
    // Convert checkbox value
    formObject.is_active = 1;
    
    clearErrors();
    
    // Validate required fields
    if (!formObject.user_id) {
        userError.textContent = 'Please select a user';
        userError.classList.remove('hidden');
        return;
    }

    if (!formObject.location_id) {
        locationError.textContent = 'Please select a warehouse location';
        locationError.classList.remove('hidden');
        return;
    }

    if (!formObject.assigned_date) {
        dateError.textContent = 'Please select an assigned date';
        dateError.classList.remove('hidden');
        return;
    }

    // try {
    //     // Check for existing assignment (only if not editing current assignment)
    //     const checkResponse = await AssignmentApiService.checkExistingAssignment({
    //         user_id: formObject.user_id,
    //         location_id: formObject.location_id,
    //         assign_id: currentAssignmentId
    //     });
        
    //     if (checkResponse.data.exists) {
    //         showNotification('User is already assigned to this location', 'error');
    //         return;
    //     }
    // } catch (error) {
    //     console.error('Error checking assignment:', error);
    //     showNotification('Error validating assignment', 'error');
    //     return;
    // }
    
    // Show loading state
    const loadingOverlay = modal.querySelector('#modal-loading');
    loadingOverlay.classList.remove('hidden');
    
    try {
        let response;
        if (currentAssignmentId) {
            formObject.assign_id = currentAssignmentId;
            response = await AssignmentApiService.updateAssignment(formObject);
        } else {
            response = await AssignmentApiService.insertAssignment(formObject);
        }
        
        if (response.status === 'success') {
            showNotification(
                currentAssignmentId ? 'Assignment updated successfully!' : 'Assignment created successfully!', 
                'success'
            );
            closeModal();
            initializeAssignments();
        } else {
            showNotification(response.message || 'Operation failed', 'error');
        }
    } catch (error) {
        console.error('Error saving assignment:', error);
        showNotification('Error saving assignment: ' + (error.response?.data?.message || error.message), 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
    }
}

modalCloseButtons.forEach(btn => {
    btn.addEventListener('click', closeModal);
});

assignmentForm.addEventListener('submit', handleFormSubmit);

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