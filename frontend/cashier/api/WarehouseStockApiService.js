// stockApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const StockApiService = {
    getAllWarehouseStock: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/WarehouseStock.php?operation=getAllWarehouseStock`);
            return response.data;
        } catch (error) {
            console.error('Error fetching all warehouse stock:', error);
            throw error;
        }
    },

    getWarehouseStock: async function(warehouseId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/WarehouseStock.php`, {
                params: {
                    operation: 'getWarehouseStock',
                    json: JSON.stringify({ warehouse_id: warehouseId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching warehouse stock:', error);
            throw error;
        }
    },

    getLowStockAlerts: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/WarehouseStock.php?operation=getLowStockAlerts`);
            return response.data;
        } catch (error) {
            console.error('Error fetching low stock alerts:', error);
            throw error;
        }
    },

    getStockValueByCategory: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/WarehouseStock.php?operation=getStockValueByCategory`);
            return response.data;
        } catch (error) {
            console.error('Error fetching stock value by category:', error);
            throw error;
        }
    },

    getRecentStockMovement: async function(days = 7) {
        try {
            const response = await axios.get(`${API_BASE_URL}/WarehouseStock.php`, {
                params: {
                    operation: 'getRecentStockMovement',
                    json: JSON.stringify({ days: days })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching recent stock movement:', error);
            throw error;
        }
    },

    getStockAgingAnalysis: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/WarehouseStock.php?operation=getStockAgingAnalysis`);
            return response.data;
        } catch (error) {
            console.error('Error fetching stock aging analysis:', error);
            throw error;
        }
    },

    getTopProductsByValue: async function(limit = 10) {
        try {
            const response = await axios.get(`${API_BASE_URL}/WarehouseStock.php`, {
                params: {
                    operation: 'getTopProductsByValue',
                    json: JSON.stringify({ limit: limit })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching top products by value:', error);
            throw error;
        }
    },

    getStockTurnoverRate: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/WarehouseStock.php?operation=getStockTurnoverRate`);
            return response.data;
        } catch (error) {
            console.error('Error fetching stock turnover rate:', error);
            throw error;
        }
    },

    // Additional API calls for warehouses (assuming you have a warehouses endpoint)
    getAllWarehouses: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/warehouse.php?operation=getAllWarehouses`);
            return response.data;
        } catch (error) {
            console.error('Error fetching warehouses:', error);
            throw error;
        }
    },

    // Search function for stock items
    searchStock: async function(searchTerm, warehouseId = null) {
        try {
            const searchData = { search_term: searchTerm };
            if (warehouseId) {
                searchData.warehouse_id = warehouseId;
            }

            const response = await axios.get(`${API_BASE_URL}/WarehouseStock.php`, {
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
    }
};

export default StockApiService;