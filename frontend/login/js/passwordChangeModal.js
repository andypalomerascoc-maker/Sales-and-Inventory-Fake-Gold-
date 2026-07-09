// passwordChangeModal.js
import AuthService from '../api/authService.js';

const modal = document.createElement('div');
modal.className = 'fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 hidden p-4 animate-in fade-in duration-300';
modal.innerHTML = `
    <div class="relative bg-white/95 backdrop-blur-xl rounded-3xl w-full max-w-2xl max-h-[95vh] overflow-hidden shadow-2xl shadow-black/20 border border-white/20 animate-in zoom-in-95 slide-in-from-bottom-4 duration-500">
        <!-- Modal Header -->
        <div class="relative bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 px-8 py-6">
            <!-- Background Pattern -->
            <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.1"%3E%3Ccircle cx="7" cy="7" r="7"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-30"></div>
            
            <div class="relative flex items-center gap-4">
                <div class="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                    <i class="fas fa-key text-white text-xl"></i>
                </div>
                <div>
                    <h3 class="text-2xl font-bold text-white mb-1">Password Change Required</h3>
                    <p class="text-orange-100 text-sm">Please set a new password for your first login</p>
                </div>
            </div>
        </div>
        
        <!-- Modal Content -->
        <div class="overflow-y-auto max-h-[calc(95vh-120px)] bg-slate-50/50">
            <form id="password-change-form" class="p-8">
                <div class="space-y-6">
                    <!-- Warning Message -->
                    <div class="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4">
                        <div class="flex items-start gap-3">
                            <div class="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
                                <i class="fas fa-exclamation-triangle text-amber-600 text-sm"></i>
                            </div>
                            <div>
                                <h4 class="text-sm font-semibold text-amber-800 mb-1">Security Notice</h4>
                                <p class="text-xs text-amber-700">For security reasons, you must change your password on first login. Your new password will be used for all future logins.</p>
                            </div>
                        </div>
                    </div>

                    <!-- Password Fields Container -->
                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                        <label class="block text-sm font-bold text-slate-700 mb-4">
                            <i class="fas fa-lock text-orange-500 mr-2"></i>Password Information
                        </label>
                        
                        <div class="space-y-4">
                            <!-- Current Password -->
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Current Password *</label>
                                <div class="relative">
                                    <input type="password" name="current_password" id="current-password" required 
                                        class="w-full px-4 py-3 pr-12 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-orange-500/20 focus:border-orange-500 transition-all duration-200 placeholder-slate-400"
                                        placeholder="Enter current password">
                                    <button type="button" class="toggle-password absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-orange-600 hover:scale-110 transition-all duration-200" data-target="current-password">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                </div>
                                <p id="current-password-error" class="text-red-500 text-sm mt-2 hidden"></p>
                            </div>
                            
                            <!-- New Password -->
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">New Password *</label>
                                <div class="relative">
                                    <input type="password" name="new_password" id="new-password" required 
                                        class="w-full px-4 py-3 pr-12 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-orange-500/20 focus:border-orange-500 transition-all duration-200 placeholder-slate-400"
                                        placeholder="Enter new password">
                                    <button type="button" class="toggle-password absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-orange-600 hover:scale-110 transition-all duration-200" data-target="new-password">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                </div>
                                <p id="new-password-error" class="text-red-500 text-sm mt-2 hidden"></p>
                                
                                <!-- Password Strength Indicator -->
                                <div id="password-strength" class="mt-3">
                                    <div class="flex items-center gap-2 mb-2">
                                        <span class="text-xs font-medium text-slate-600">Password Strength:</span>
                                        <div class="flex-1 bg-slate-200 rounded-full h-2 overflow-hidden">
                                            <div id="strength-bar" class="h-full bg-red-400 transition-all duration-300 w-0"></div>
                                        </div>
                                        <span id="strength-text" class="text-xs font-semibold text-slate-500">Weak</span>
                                    </div>
                                    
                                    <div class="grid grid-cols-2 gap-2 text-xs">
                                        <div id="req-length" class="flex items-center gap-2 text-slate-400">
                                            <i class="fas fa-times w-3"></i><span>8+ characters</span>
                                        </div>
                                        <div id="req-upper" class="flex items-center gap-2 text-slate-400">
                                            <i class="fas fa-times w-3"></i><span>Uppercase letter</span>
                                        </div>
                                        <div id="req-lower" class="flex items-center gap-2 text-slate-400">
                                            <i class="fas fa-times w-3"></i><span>Lowercase letter</span>
                                        </div>
                                        <div id="req-number" class="flex items-center gap-2 text-slate-400">
                                            <i class="fas fa-times w-3"></i><span>Number</span>
                                        </div>
                                        <div id="req-special" class="flex items-center gap-2 text-slate-400">
                                            <i class="fas fa-times w-3"></i><span>Special character</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            <!-- Confirm Password -->
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Confirm New Password *</label>
                                <div class="relative">
                                    <input type="password" name="confirm_password" id="confirm-password" required 
                                        class="w-full px-4 py-3 pr-12 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-orange-500/20 focus:border-orange-500 transition-all duration-200 placeholder-slate-400"
                                        placeholder="Confirm new password">
                                    <button type="button" class="toggle-password absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-orange-600 hover:scale-110 transition-all duration-200" data-target="confirm-password">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                </div>
                                <p id="confirm-password-error" class="text-red-500 text-sm mt-2 hidden"></p>
                            </div>
                        </div>
                    </div>
                </div>
                
                <!-- Form Actions -->
                <div class="flex items-center justify-between pt-8 mt-8 border-t border-slate-200">
                    <div class="flex items-center text-sm text-slate-500">
                        <i class="fas fa-asterisk text-xs text-red-400 mr-1"></i>
                        All fields are required
                    </div>
                    
                    <div class="flex items-center gap-4">
                        <button type="submit" id="save-password-btn" class="px-8 py-3 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-bold rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all duration-300 hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed">
                            <span id="save-text" class="flex items-center">
                                <i class="fas fa-save mr-2"></i>Change Password
                            </span>
                            <span id="save-spinner" class="hidden flex items-center">
                                <div class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div>
                                Changing...
                            </span>
                        </button>
                    </div>
                </div>
            </form>
        </div>
    </div>
`;
document.body.appendChild(modal);

const passwordForm = modal.querySelector('#password-change-form');
const currentPasswordInput = modal.querySelector('#current-password');
const newPasswordInput = modal.querySelector('#new-password');
const confirmPasswordInput = modal.querySelector('#confirm-password');
const saveBtn = modal.querySelector('#save-password-btn');
const saveText = modal.querySelector('#save-text');
const saveSpinner = modal.querySelector('#save-spinner');

let currentUser = null;

export function openPasswordChangeModal(userData) {
    currentUser = userData;
    document.body.style.overflow = 'hidden';
    modal.classList.remove('hidden');
    
    // Focus first input
    setTimeout(() => {
        currentPasswordInput.focus();
    }, 300);
}

function closeModal() {
    modal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    passwordForm.reset();
    clearErrors();
    resetPasswordStrength();
}

function clearErrors() {
    const errorElements = modal.querySelectorAll('[id$="-error"]');
    errorElements.forEach(el => {
        el.classList.add('hidden');
        el.textContent = '';
    });
    
    const inputs = modal.querySelectorAll('input');
    inputs.forEach(input => {
        input.classList.remove('border-red-500');
        input.classList.add('border-slate-300');
    });
}

function showError(inputId, message) {
    const errorElement = modal.querySelector(`#${inputId}-error`);
    const inputElement = modal.querySelector(`#${inputId}`);
    
    if (errorElement && inputElement) {
        errorElement.textContent = message;
        errorElement.classList.remove('hidden');
        inputElement.classList.add('border-red-500');
        inputElement.classList.remove('border-slate-300');
    }
}

function hideError(inputId) {
    const errorElement = modal.querySelector(`#${inputId}-error`);
    const inputElement = modal.querySelector(`#${inputId}`);
    
    if (errorElement && inputElement) {
        errorElement.classList.add('hidden');
        inputElement.classList.remove('border-red-500');
        inputElement.classList.add('border-slate-300');
    }
}

function validatePasswordStrength(password) {
    const requirements = {
        length: password.length >= 8,
        upper: /[A-Z]/.test(password),
        lower: /[a-z]/.test(password),
        number: /[0-9]/.test(password),
        special: /[^A-Za-z0-9]/.test(password)
    };
    
    const passed = Object.values(requirements).filter(Boolean).length;
    const strengthBar = modal.querySelector('#strength-bar');
    const strengthText = modal.querySelector('#strength-text');
    
    // Update visual indicators
    Object.keys(requirements).forEach(req => {
        const element = modal.querySelector(`#req-${req}`);
        const icon = element.querySelector('i');
        
        if (requirements[req]) {
            element.classList.remove('text-slate-400');
            element.classList.add('text-green-600');
            icon.className = 'fas fa-check w-3';
        } else {
            element.classList.remove('text-green-600');
            element.classList.add('text-slate-400');
            icon.className = 'fas fa-times w-3';
        }
    });
    
    // Update strength bar
    const percentage = (passed / 5) * 100;
    strengthBar.style.width = `${percentage}%`;
    
    if (passed < 2) {
        strengthBar.className = 'h-full bg-red-400 transition-all duration-300';
        strengthText.textContent = 'Weak';
        strengthText.className = 'text-xs font-semibold text-red-600';
    } else if (passed < 4) {
        strengthBar.className = 'h-full bg-yellow-400 transition-all duration-300';
        strengthText.textContent = 'Fair';
        strengthText.className = 'text-xs font-semibold text-yellow-600';
    } else if (passed < 5) {
        strengthBar.className = 'h-full bg-blue-400 transition-all duration-300';
        strengthText.textContent = 'Good';
        strengthText.className = 'text-xs font-semibold text-blue-600';
    } else {
        strengthBar.className = 'h-full bg-green-400 transition-all duration-300';
        strengthText.textContent = 'Strong';
        strengthText.className = 'text-xs font-semibold text-green-600';
    }
    
    return requirements;
}

function resetPasswordStrength() {
    const requirements = ['length', 'upper', 'lower', 'number', 'special'];
    requirements.forEach(req => {
        const element = modal.querySelector(`#req-${req}`);
        const icon = element.querySelector('i');
        element.classList.remove('text-green-600');
        element.classList.add('text-slate-400');
        icon.className = 'fas fa-times w-3';
    });
    
    const strengthBar = modal.querySelector('#strength-bar');
    const strengthText = modal.querySelector('#strength-text');
    strengthBar.style.width = '0%';
    strengthBar.className = 'h-full bg-red-400 transition-all duration-300';
    strengthText.textContent = 'Weak';
    strengthText.className = 'text-xs font-semibold text-slate-500';
}

async function handlePasswordChange(e) {
    e.preventDefault();
    clearErrors();
    
    const formData = new FormData(passwordForm);
    const currentPassword = formData.get('current_password').trim();
    const newPassword = formData.get('new_password').trim();
    const confirmPassword = formData.get('confirm_password').trim();
    
    let hasErrors = false;
    
    // Validation
    if (!currentPassword) {
        showError('current-password', 'Current password is required');
        hasErrors = true;
    }
    
    if (!newPassword) {
        showError('new-password', 'New password is required');
        hasErrors = true;
    }
    
    if (!confirmPassword) {
        showError('confirm-password', 'Password confirmation is required');
        hasErrors = true;
    }
    
    if (newPassword && confirmPassword && newPassword !== confirmPassword) {
        showError('confirm-password', 'Passwords do not match');
        hasErrors = true;
    }
    
    if (newPassword && currentPassword && newPassword === currentPassword) {
        showError('new-password', 'New password must be different from current password');
        hasErrors = true;
    }
    
    // Check password strength
    if (newPassword) {
        const requirements = validatePasswordStrength(newPassword);
        const allMet = Object.values(requirements).every(Boolean);
        
        if (!allMet) {
            showError('new-password', 'Password does not meet all requirements');
            hasErrors = true;
        }
    }
    
    if (hasErrors) return;
    
    // Show loading state
    saveBtn.disabled = true;
    saveText.classList.add('hidden');
    saveSpinner.classList.remove('hidden');
    
    try {
        const response = await AuthService.changeFirstLoginPassword({
            user_id: currentUser.user_id,
            current_password: currentPassword,
            new_password: newPassword
        });
        
        if (response.status === 'success') {
            showNotification('Password changed successfully! Please login again.', 'success');
            
            // Clear any stored tokens and redirect to login
            localStorage.removeItem('auth_token');
            localStorage.removeItem('user_data');
            
            setTimeout(() => {
                window.location.href = './index.html';
            }, 2000);
        } else {
            if (response.errors && Array.isArray(response.errors)) {
                response.errors.forEach(error => {
                    showError('new-password', error);
                });
            } else {
                showError('current-password', response.message || 'Password change failed');
            }
        }
    } catch (error) {
        console.error('Password change error:', error);
        showError('current-password', 'An error occurred. Please try again.');
    } finally {
        saveBtn.disabled = false;
        saveText.classList.remove('hidden');
        saveSpinner.classList.add('hidden');
    }
}

// Event listeners
passwordForm.addEventListener('submit', handlePasswordChange);

// Password visibility toggles
modal.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('.toggle-password');
    if (toggleBtn) {
        const targetId = toggleBtn.dataset.target;
        const input = modal.querySelector(`#${targetId}`);
        const icon = toggleBtn.querySelector('i');
        
        if (input.type === 'password') {
            input.type = 'text';
            icon.className = 'fas fa-eye-slash';
        } else {
            input.type = 'password';
            icon.className = 'fas fa-eye';
        }
    }
});

// Real-time password validation
newPasswordInput.addEventListener('input', (e) => {
    const password = e.target.value;
    if (password) {
        validatePasswordStrength(password);
        hideError('new-password');
    } else {
        resetPasswordStrength();
    }
});

confirmPasswordInput.addEventListener('input', (e) => {
    const confirmPassword = e.target.value;
    const newPassword = newPasswordInput.value;
    
    if (confirmPassword && newPassword && confirmPassword !== newPassword) {
        showError('confirm-password', 'Passwords do not match');
    } else {
        hideError('confirm-password');
    }
});

currentPasswordInput.addEventListener('input', () => {
    hideError('current-password');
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
            if (document.body.contains(notification)) {
                document.body.removeChild(notification);
            }
        }, 300);
    }, 4000);
}