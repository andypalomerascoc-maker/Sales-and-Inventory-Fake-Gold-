// authService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const AuthService = {
    login: async function(credentials) {
        try {
            const response = await axios.post(`${API_BASE_URL}/auth.php?operation=login`, credentials, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error during login:', error);
            throw error;
        }
    },

    validateSession: async function(token) {
        try {
            const response = await axios.post(`${API_BASE_URL}/auth.php?operation=validateSession`, 
                { token }, 
                {
                    headers: {
                        'Content-Type': 'application/json'
                    }
                }
            );
            return response.data;
        } catch (error) {
            console.error('Error validating session:', error);
            throw error;
        }
    },

    updateActivity: async function(token) {
        try {
            const response = await axios.post(
                `${API_BASE_URL}/auth.php?operation=updateActivity`, 
                { token }, 
                {
                    headers: {
                        'Content-Type': 'application/json'
                    }
                }
            );
            return response.data;
        } catch (error) {
            console.error('Error updating activity:', error);
            throw error;
        }
    },
    

    refreshSession: async function(token) {
        try {
            const response = await axios.post(`${API_BASE_URL}/auth.php?operation=refreshSession`, 
                { token }, 
                {
                    headers: {
                        'Content-Type': 'application/json'
                    }
                }
            );
            return response.data;
        } catch (error) {
            console.error('Error refreshing session:', error);
            throw error;
        }
    },

    logout: async function(token) {
        try {
            const response = await axios.post(`${API_BASE_URL}/auth.php?operation=logout`, 
                { token }, 
                {
                    headers: {
                        'Content-Type': 'application/json'
                    }
                }
            );
            return response.data;
        } catch (error) {
            console.error('Error during logout:', error);
            throw error;
        }
    },

    getCurrentUser: async function() {
        try {
            const userData = localStorage.getItem('user_data');
            if (!userData) return null;
            
            return JSON.parse(userData);
        } catch (error) {
            console.error('Error getting user:', error);
            return null;
        }
    },
   

    changeFirstLoginPassword: async function(passwordData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/auth.php?operation=changeFirstLoginPassword`, 
                passwordData, 
                {
                    headers: {
                        'Content-Type': 'application/json'
                    }
                }
            );
            return response.data;
        } catch (error) {
            console.error('Error changing password:', error);
            throw error;
        }
    },

    // use this for counter this is unique or only one counter
    getCounter: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/counters.php?operation=getCounter`);
            return response.data;
        } catch (error) {
            console.error('Error fetching counters:', error);
            throw error;
        }
    },

    // use this for location_id this is location type store
    getStoreId: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/store.php?operation=getStoreId`);
            return response.data;
        } catch (error) {
            console.error('Error fetching stores id:', error);
            throw error;
        }
    },
};

export default AuthService;