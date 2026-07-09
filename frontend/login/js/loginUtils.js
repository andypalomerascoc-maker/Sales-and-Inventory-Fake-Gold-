// loginUtils.js - Activity-Based Session
import AuthService from '../api/authService.js';
import ShiftService from '../api/ShiftService.js';
import { openPasswordChangeModal, showNotification } from './passwordChangeModal.js';

const elements = {
    form: document.querySelector('#loginForm'),
    emailInput: document.querySelector('#email'),
    passwordInput: document.querySelector('#password'),
    togglePasswordBtn: document.querySelector('#togglePassword'),
    eyeIcon: document.querySelector('#eyeIcon'),
    loginBtn: document.querySelector('#loginBtn'),
    loginText: document.querySelector('#loginText'),
    loginSpinner: document.querySelector('#loginSpinner'),
    messagesContainer: null
};

export function createMessagesContainer() {
    if (elements.messagesContainer) return;
    
    elements.messagesContainer = document.createElement('div');
    elements.messagesContainer.id = 'messages-container';
    elements.messagesContainer.className = 'mb-6';
    
    elements.form.parentNode.insertBefore(elements.messagesContainer, elements.form);
}

export function showMessage(message, type = 'error') {
    createMessagesContainer();
    
    const messageHtml = `
        <div class="mb-4 p-4 rounded-lg border backdrop-blur-sm animate-in fade-in slide-in-from-top-2 duration-300 ${
            type === 'error' 
                ? 'bg-red-50/90 border-red-200 text-red-800' 
                : type === 'success'
                    ? 'bg-green-50/90 border-green-200 text-green-800'
                    : 'bg-blue-50/90 border-blue-200 text-blue-800'
        }">
            <div class="flex items-start gap-3">
                <div class="flex-shrink-0 mt-0.5">
                    <i class="fas ${
                        type === 'error' 
                            ? 'fa-exclamation-circle text-red-500' 
                            : type === 'success'
                                ? 'fa-check-circle text-green-500'
                                : 'fa-info-circle text-blue-500'
                    }"></i>
                </div>
                <div class="flex-1">
                    <p class="text-sm font-medium">${message}</p>
                </div>
                <button class="flex-shrink-0 ml-2 text-current opacity-60 hover:opacity-100 transition-opacity" onclick="this.parentElement.parentElement.remove()">
                    <i class="fas fa-times text-xs"></i>
                </button>
            </div>
        </div>
    `;
    
    elements.messagesContainer.innerHTML = messageHtml;
    
    if (type === 'success') {
        setTimeout(() => {
            const messageEl = elements.messagesContainer.querySelector('div');
            if (messageEl) {
                messageEl.style.opacity = '0';
                messageEl.style.transform = 'translateY(-10px)';
                setTimeout(() => {
                    if (elements.messagesContainer.contains(messageEl)) {
                        elements.messagesContainer.removeChild(messageEl);
                    }
                }, 300);
            }
        }, 5000);
    }
}

export function hideMessage() {
    if (elements.messagesContainer) {
        elements.messagesContainer.innerHTML = '';
    }
}

export function togglePasswordVisibility() {
    const isPassword = elements.passwordInput.type === 'password';
    elements.passwordInput.type = isPassword ? 'text' : 'password';
    elements.eyeIcon.className = isPassword ? 'fas fa-eye-slash' : 'fas fa-eye';
}

export function validateEmail() {
    const email = elements.emailInput.value.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    if (email && !emailRegex.test(email)) {
        elements.emailInput.classList.add('border-red-400', 'bg-red-50');
        elements.emailInput.classList.remove('border-gray-300', 'focus:border-emerald-500');
        return false;
    } else {
        elements.emailInput.classList.remove('border-red-400', 'bg-red-50');
        elements.emailInput.classList.add('border-gray-300');
        return true;
    }
}

export function validatePassword() {
    const password = elements.passwordInput.value;
    
    if (password && password.length < 3) {
        elements.passwordInput.classList.add('border-red-400', 'bg-red-50');
        elements.passwordInput.classList.remove('border-gray-300', 'focus:border-emerald-500');
        return false;
    } else {
        elements.passwordInput.classList.remove('border-red-400', 'bg-red-50');
        elements.passwordInput.classList.add('border-gray-300');
        return true;
    }
}

export function setLoadingState(isLoading) {
    elements.loginBtn.disabled = isLoading;
    
    if (isLoading) {
        elements.loginText.classList.add('hidden');
        elements.loginSpinner.classList.remove('hidden');
    } else {
        elements.loginText.classList.remove('hidden');
        elements.loginSpinner.classList.add('hidden');
    }
}

export function redirectToDashboard(role) {
    showMessage('Login successful! Redirecting...', 'success');
    
    let redirectUrl = './login/index.html'; 
    
    switch (role) {
        case 'admin':
            redirectUrl = '../admin/dashboard.html';
            break;
        case 'warehouse_manager':
            redirectUrl = '../warehouse-manager/dashboard.html';
            break;
        case 'cashier':
            redirectUrl = '../cashier/pos.html';
            break;
        default:
            redirectUrl = './login/index.html';
    }
    
    setTimeout(() => {
        window.location.href = redirectUrl;
    }, 1500);
}

export async function handleLogin(e) {
    e.preventDefault();
    hideMessage();
    
    const email = elements.emailInput.value.trim();
    const password = elements.passwordInput.value;
    
    // Validation
    if (!email) {
        showMessage('Please enter your email address', 'error');
        elements.emailInput.focus();
        return;
    }
    
    if (!validateEmail()) {
        showMessage('Please enter a valid email address', 'error');
        elements.emailInput.focus();
        return;
    }
    
    if (!password) {
        showMessage('Please enter your password', 'error');
        elements.passwordInput.focus();
        return;
    }
    
    setLoadingState(true);
    
    try {
        const response = await AuthService.login({ email, password });
        
        if (response.status === 'success') {
            // Store authentication data with activity-based session info
            localStorage.setItem('auth_token', response.data.token);
            localStorage.setItem('user_data', JSON.stringify(response.data.user));
            localStorage.setItem('last_activity', new Date().toISOString());
            localStorage.setItem('inactivity_timeout', response.data.inactivity_timeout);
            
            // Check if user is cashier and handle shift start
            if (response.data.user.role_name === 'cashier') {
                const activeShift = await ShiftService.checkActiveShift(response.data.user.user_id);
                
                if (activeShift) {
                    localStorage.setItem('current_shift_id', activeShift.shift_id);
                    localStorage.setItem('shift_start_time', activeShift.shift_start);
                    redirectToDashboard(response.data.user.role_name);
                } else {
                    await autoStartShift(response.data.user);
                }
            } else {
                redirectToDashboard(response.data.user.role_name);
            }
            
        } else if (response.status === 'password_change_required') {
            showMessage('Password change required for first login', 'info');
            setTimeout(() => {
                openPasswordChangeModal(response.data);
            }, 1000);
            
        } else {
            showMessage(response.message || 'Login failed', 'error');
        }
        
    } catch (error) {
        console.error('Login error:', error);
        const errorMessage = error.response?.data?.message || 'An error occurred during login. Please try again.';
        showMessage(errorMessage, 'error');
    } finally {
        setLoadingState(false);
    }
}

async function autoStartShift(userData) {
    try {
        const [storeResponse, counterResponse] = await Promise.all([
            AuthService.getStoreId(),
            AuthService.getCounter()
        ]);
        
        if (storeResponse.status !== 'success' || counterResponse.status !== 'success') {
            throw new Error('Failed to get store or counter information');
        }
        
        const shiftData = {
            user_id: userData.user_id,
            location_id: storeResponse.data.location_id,
            counter_id: counterResponse.data.counter_id
        };
        
        const response = await ShiftService.startShift(shiftData);
        
        if (response.status === 'success') {
            localStorage.setItem('current_shift_id', response.data.shift_id);
            localStorage.setItem('shift_start_time', new Date().toISOString());
            
            showMessage('Shift started successfully!', 'success');
            redirectToDashboard(userData.role_name);
        } else {
            throw new Error(response.message || 'Failed to start shift');
        }
        
    } catch (error) {
        console.error('Auto shift start error:', error);
        showMessage('Failed to auto-start shift. Please contact administrator.', 'error');
    }
}

// In loginUtils.js - Remove client-side timeout validation
export async function checkExistingSession() {
    const token = localStorage.getItem('auth_token');
    
    if (!token) {
        clearSessionData();
        return;
    }
    
    // Let SERVER decide if session is valid
    try {
        const response = await AuthService.validateSession(token);
        
        if (response.status === 'success') {
            // Server says session is valid
            const userData = JSON.parse(localStorage.getItem('user_data') || '{}');
            
            // For cashiers, check if they have an active shift
            if (userData.role_name === 'cashier') {
                const activeShift = await ShiftService.checkActiveShift(userData.user_id);
                if (activeShift) {
                    localStorage.setItem('current_shift_id', activeShift.shift_id);
                    localStorage.setItem('shift_start_time', activeShift.shift_start);
                }
            }
            
            redirectToDashboard(userData.role_name);
        } else {
            // Server says session is invalid or expired due to inactivity
            clearSessionData();
        }
    } catch (error) {
        console.error('Session validation error:', error);
        clearSessionData();
    }
}
function clearSessionData() {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_data');
    localStorage.removeItem('last_activity');
    localStorage.removeItem('inactivity_timeout');
    localStorage.removeItem('current_shift_id');
    localStorage.removeItem('shift_start_time');
}

export function setupEventListeners() {
    elements.form.addEventListener('submit', handleLogin);
    
    elements.togglePasswordBtn.addEventListener('click', togglePasswordVisibility);
    
    elements.emailInput.addEventListener('input', validateEmail);
    elements.passwordInput.addEventListener('input', validatePassword);
    
    elements.emailInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            elements.passwordInput.focus();
        }
    });
    
    elements.passwordInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            handleLogin(e);
        }
    });
}