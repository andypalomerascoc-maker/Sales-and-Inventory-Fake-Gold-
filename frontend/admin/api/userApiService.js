// userApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const UserApiService = {
    getAllUsers: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/users.php?operation=getAllUsers`);
            return response.data;
        } catch (error) {
            console.error('Error fetching users:', error);
            throw error;
        }
    },

    getUser: async function(userId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/users.php`, {
                params: {
                    operation: 'getUser',
                    json: JSON.stringify({ user_id: userId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching user:', error);
            throw error;
        }
    },

    createUser: async function(formData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/users.php?operation=insertUser`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating user:', error);
            throw error;
        }
    },

    updateUser: async function(userId, formData) {
        try {
            formData.user_id = userId;
            const response = await axios.post(`${API_BASE_URL}/users.php?operation=updateUser`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating user:', error);
            throw error;
        }
    },

    updateUserStatus: async function(data) {
        try {
            const response = await axios.post(`${API_BASE_URL}/users.php?operation=updateUserStatus`, data, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating user status:', error);
            throw error;
        }
    },

    deleteUser: async function(userId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/users.php`, {
                params: {
                    operation: 'deleteUser',
                    json: JSON.stringify({ user_id: userId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting user:', error);
            throw error;
        }
    },

    searchUsers: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/users.php`, {
                params: {
                    operation: 'searchUsers',
                    json: JSON.stringify({ search_term: searchTerm })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching users:', error);
            throw error;
        }
    },

    checkEmail: async function(email, userId = null) {
        try {
            const params = { email: email };
            if (userId) params.user_id = userId;

            const response = await axios.get(`${API_BASE_URL}/users.php`, {
                params: {
                    operation: 'checkEmail',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error checking email:', error);
            throw error;
        }
    },

    getAllRoles: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/roles.php?operation=getAllRoles`);
            return response.data;
        } catch (error) {
            console.error('Error fetching roles:', error);
            throw error;
        }
    },

    countUserStatus: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/users.php?operation=countUserStatus`);
            return response.data;
        } catch (error) {
            console.error('Error counting user status:', error);
            throw error;
        }
    }
};

export default UserApiService;