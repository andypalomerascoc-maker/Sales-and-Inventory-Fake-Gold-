// stockApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const StockApiService = {
    // Get all stock data
    getAllStock: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/Stock.php?operation=getAllStock`);
            return response.data;
        } catch (error) {
            console.error('Error fetching stock data:', error);
            throw error;
        }
    },

    // Get stock by location
    getStockByLocation: async function(locationId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/Stock.php`, {
                params: {
                    operation: 'getStockByLocation',
                    json: JSON.stringify({ location_id: locationId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching stock by location:', error);
            throw error;
        }
    },

    // Get stock with filters (including section filter)
    getFilteredStock: async function(filters = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/Stock.php`, {
                params: {
                    operation: 'getFilteredStock',
                    json: JSON.stringify(filters)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching filtered stock:', error);
            throw error;
        }
    },

    // Search stock with filters
    searchStock: async function(searchTerm, filters = {}) {
        try {
            const searchData = {
                search_term: searchTerm,
                ...filters
            };
            
            const response = await axios.get(`${API_BASE_URL}/Stock.php`, {
                params: {
                    operation: 'searchStock',
                    json: JSON.stringify(searchData)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching stock:', error);
            throw error;
        }
    },

    // Get stock statistics with location and section filters
    getStockStatistics: async function(locationId = null, categoryId = null) {
        try {
            const params = {
                operation: 'getStockStatistics'
            };
            
            const filterData = {};
            if (locationId) filterData.location_id = locationId;
            if (categoryId) filterData.category_id = categoryId;
            
            if (Object.keys(filterData).length > 0) {
                params.json = JSON.stringify(filterData);
            }
            
            const response = await axios.get(`${API_BASE_URL}/Stock.php`, { params });
            return response.data;
        } catch (error) {
            console.error('Error fetching stock statistics:', error);
            throw error;
        }
    },

    // Get low stock items with filters
    getLowStock: async function(locationId = null, categoryId = null) {
        try {
            const params = {
                operation: 'getLowStock'
            };
            
            const filterData = {};
            if (locationId) filterData.location_id = locationId;
            if (categoryId) filterData.category_id = categoryId;
            
            if (Object.keys(filterData).length > 0) {
                params.json = JSON.stringify(filterData);
            }
            
            const response = await axios.get(`${API_BASE_URL}/Stock.php`, { params });
            return response.data;
        } catch (error) {
            console.error('Error fetching low stock items:', error);
            throw error;
        }
    },

    // Get out of stock items with filters
    getOutOfStock: async function(locationId = null, categoryId = null) {
        try {
            const params = {
                operation: 'getOutOfStock'
            };
            
            const filterData = {};
            if (locationId) filterData.location_id = locationId;
            if (categoryId) filterData.category_id = categoryId;
            
            if (Object.keys(filterData).length > 0) {
                params.json = JSON.stringify(filterData);
            }
            
            const response = await axios.get(`${API_BASE_URL}/Stock.php`, { params });
            return response.data;
        } catch (error) {
            console.error('Error fetching out of stock items:', error);
            throw error;
        }
    },

    // Get all locations for filter dropdown
    getAllLocations: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/Location.php?operation=getActiveLocations`);
            return response.data;
        } catch (error) {
            console.error('Error fetching locations:', error);
            throw error;
        }
    },

    // Get location sections for filter dropdown
    getCategoriesWithStockByLocation: async function(locationId) {
        try { 
            const response = await axios.get(`${API_BASE_URL}/Stock.php`, {
                params: {
                   operation: 'getCategoriesWithStockByLocation',
                   json: JSON.stringify({ location_id: locationId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching location sections:', error);
            throw error;
        }
    },

    // Get stock summary by location
    getStockSummaryByLocation: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/Stock.php?operation=getStockSummaryByLocation`);
            return response.data;
        } catch (error) {
            console.error('Error fetching stock summary by location:', error);
            throw error;
        }
    },

    // Get detailed stock report for printing
    getStockReport: async function(filters = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/Stock.php`, {
                params: {
                    operation: 'getStockReport',
                    json: JSON.stringify(filters)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching stock report:', error);
            throw error;
        }
    }
};

export default StockApiService;