Location// warehouseApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const WarehouseApiService = {
    getAllWarehouses: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/Location.php?operation=getWarehouses`);
            return response.data;
        } catch (error) {
            console.error('Error fetching warehouses:', error);
            throw error;
        }
    },

    getWarehouse: async function(warehouseId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/Location.php`, {
                params: {
                    operation: 'getLocation',
                    json: JSON.stringify({ location_id: warehouseId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching warehouse:', error);
            throw error;
        }
    },

    createWarehouse: async function(formData) {
        try {
            // Use the correct field names that match the backend
            const apiData = {
                location_name: formData.location_name,
                address: formData.address,
                is_active: formData.is_active !== undefined ? formData.is_active : 1,
                is_main_location: formData.is_main_location || false 
            };
            
            const response = await axios.post(`${API_BASE_URL}/Location.php?operation=createWarehouse`, apiData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating warehouse:', error);
            throw error;
        }
    },

    updateWarehouse: async function(warehouseId, formData) {
        try {
            // Use the correct field names that match the backend
            const apiData = {
                location_id: warehouseId,
                location_name: formData.location_name,
                address: formData.address,
                is_active: formData.is_active !== undefined ? formData.is_active : 1,
                is_main_location: formData.is_main_location || false
            };

            const response = await axios.post(`${API_BASE_URL}/Location.php?operation=updateWarehouse`, apiData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating warehouse:', error);
            throw error;
        }
    },

    deleteWarehouse: async function(warehouseId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/Location.php`, {
                params: {
                    operation: 'deleteWarehouse',
                    json: JSON.stringify({ location_id: warehouseId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting warehouse:', error);
            throw error;
        }
    },

    searchWarehouses: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/Location.php`, {
                params: {
                    operation: 'searchLocations',
                    json: JSON.stringify({ 
                        search_term: searchTerm,
                        location_type: 'Warehouse'
                    })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching warehouses:', error);
            throw error;
        }
    },

    checkWarehouseName: async function(warehouseName, warehouseId = null) {
        try {
            // This might need to be implemented differently based on your API
            // For now, we'll search for the name and check if it exists
            const response = await this.searchWarehouses(warehouseName);
            
            if (response.status === 'success') {
                const matchingWarehouses = response.data.filter(warehouse => 
                    warehouse.location_name.toLowerCase() === warehouseName.toLowerCase()
                );
                
                // If we're updating, exclude the current warehouse from the check
                if (warehouseId) {
                    const filteredMatches = matchingWarehouses.filter(
                        warehouse => warehouse.location_id !== warehouseId
                    );
                    return {
                        status: 'success',
                        data: { exists: filteredMatches.length > 0 }
                    };
                }
                
                return {
                    status: 'success',
                    data: { exists: matchingWarehouses.length > 0 }
                };
            }
            
            return {
                status: 'error',
                data: { exists: false }
            };
        } catch (error) {
            console.error('Error checking warehouse name:', error);
            throw error;
        }
    },

    getActiveWarehouses: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/Location.php`, {
                params: {
                    operation: 'getWarehouses',
                    json: JSON.stringify({ is_active: 1 })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching active warehouses:', error);
            throw error;
        }
    },

    // Main warehouse operations
    getMainWarehouse: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/Location.php?operation=getMainWarehouse`);
            return response.data;
        } catch (error) {
            console.error('Error fetching main warehouse:', error);
            throw error;
        }
    },

    setMainWarehouse: async function(warehouseId) {
        try {
            const apiData = {
                location_id: warehouseId,
                is_main_location: true
            };

            const response = await axios.post(`${API_BASE_URL}/Location.php?operation=updateWarehouse`, apiData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error setting main warehouse:', error);
            throw error;
        }
    }
};

export default WarehouseApiService;