// assignApiService.js - Refactored for location-based assignments
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const AssignmentApiService = {
    getAllAssignments: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/assign-location.php?operation=getAllAssignments`);
            return response.data;
        } catch (error) {
            console.error('Error fetching assignments:', error);
            throw error;
        }
    },

    getAssignment: async function(assignmentId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/assign-location.php`, {
                params: {
                    operation: 'getAssignment',
                    json: JSON.stringify({ assign_id: assignmentId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching assignment:', error);
            throw error;
        }
    },

    insertAssignment: async function(formData) {
        console.log('Creating assignment with data: ', formData);
        try {
            const response = await axios.post(`${API_BASE_URL}/assign-location.php?operation=insertAssignment`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating assignment:', error);
            throw error;
        }
    },

    updateAssignment: async function(formData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/assign-location.php?operation=updateAssignment`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating assignment:', error);
            throw error;
        }
    },

    deleteAssignment: async function(assignmentId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/assign-location.php`, {
                params: {
                    operation: 'deleteAssignment',
                    json: JSON.stringify({ assign_id: assignmentId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting assignment:', error);
            throw error;
        }
    },

    getUserAssignments: async function(userId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/assign-location.php`, {
                params: {
                    operation: 'getUserAssignments',
                    json: JSON.stringify({ user_id: userId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching user assignments:', error);
            throw error;
        }
    },

    getLocationAssignments: async function(locationId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/assign-location.php`, {
                params: {
                    operation: 'getLocationAssignments',
                    json: JSON.stringify({ location_id: locationId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching location assignments:', error);
            throw error;
        }
    },

    getActiveUserAssignments: async function(userId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/assign-location.php`, {
                params: {
                    operation: 'getActiveUserAssignments',
                    json: JSON.stringify({ user_id: userId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching active user assignments:', error);
            throw error;
        }
    },

    toggleAssignmentStatus: async function(assignmentData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/assign-location.php?operation=toggleAssignmentStatus`, assignmentData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error toggling assignment status:', error);
            throw error;
        }
    },

    // checkExistingAssignment: async function(params) {
    //     try {
    //         const response = await axios.get(`${API_BASE_URL}/assign-location.php`, {
    //             params: {
    //                 operation: 'checkExistingAssignment',
    //                 json: JSON.stringify(params)
    //             }
    //         });
    //         return response.data;
    //     } catch (error) {
    //         console.error('Error checking existing assignment:', error);
    //         throw error;
    //     }
    // },

    // Additional methods for dropdowns and search functionality
    getAvailableUsers: async function() {
        try {
            // Get warehouse manager users
            const response = await axios.get(`${API_BASE_URL}/roles.php?operation=getWarehouseManagerUsers`);
            return response.data;
        } catch (error) {
            console.error('Error fetching available users:', error);
            throw error;
        }
    },

    getWarehouseLocations: async function() {
        console.log("Fetching warehouse locations");
        try {
            // Get locations where location_type = 'Warehouse'
            const response = await axios.get(`${API_BASE_URL}/Location.php?operation=getWarehousesWithNoAssignments`);
            return response.data;
        } catch (error) {
            console.error('Error fetching warehouse locations:', error);
            throw error;
        }
    },

    searchAssignments: async function(searchTerm) {
        try {
            // For now, get all assignments and filter on frontend
            // You might want to implement server-side search in your PHP
            const response = await this.getAllAssignments();
            
            if (response.status === 'success' && response.data) {
                let filteredData = response.data;
                
                // Apply search filter
                if (searchTerm.trim()) {
                    filteredData = filteredData.filter(assignment => {
                        const searchLower = searchTerm.toLowerCase();
                        return (
                            assignment.full_name?.toLowerCase().includes(searchLower) ||
                            assignment.email?.toLowerCase().includes(searchLower) ||
                            assignment.location_name?.toLowerCase().includes(searchLower) ||
                            assignment.role_name?.toLowerCase().includes(searchLower)
                        );
                    });
                }
                
                return {
                    status: 'success',
                    data: filteredData
                };
            }
            
            return response;
        } catch (error) {
            console.error('Error searching assignments:', error);
            throw error;
        }
    }
};

export default AssignmentApiService;