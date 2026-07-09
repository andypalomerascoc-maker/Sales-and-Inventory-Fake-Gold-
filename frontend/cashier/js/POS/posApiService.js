// posApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const PosApiService = {
    getStoreId: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/store.php?operation=getStoreId`);
            return response.data;
        } catch (error) {
            console.error('Error fetching stores id:', error);
            throw error;
        }
    },

    getAllStockStoreProducts: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/store.php?operation=getAllStoreStockProducts`);
            return response.data;
        } catch (error) {
            console.error('Error fetching stores products:', error);
            throw error;
        }
    },

    // Search products by name/barcode
    searchProducts: async function(searchTerm, storeId, limit = 20) {
        console.log("Request items: ", searchTerm, storeId, limit = 20)
        try {
            const response = await axios.get(`${API_BASE_URL}/POSAPI.php`, {
                params: {
                    operation: 'searchProducts',
                    json: JSON.stringify({ 
                        search_term: searchTerm,
                        store_id: storeId,
                        limit: limit
                    })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching products:', error);
            throw error;
        }
    },

    // Create new sale
    createSale: async function(saleData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/POSAPI.php?operation=createSale`, saleData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating sale:', error);
            throw error;
        }
    },

    // Get sale details
    getSale: async function(saleId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/POSAPI.php`, {
                params: {
                    operation: 'getSale',
                    json: JSON.stringify({ sale_id: saleId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching sale:', error);
            throw error;
        }
    },

    // Get sales by date range
    getSalesByDateRange: async function(startDate, endDate, storeId = null, counterId = null) {
        try {
            const params = {
                start_date: startDate,
                end_date: endDate
            };
            
            if (storeId) params.store_id = storeId;
            if (counterId) params.counter_id = counterId;

            const response = await axios.get(`${API_BASE_URL}/POSAPI.php`, {
                params: {
                    operation: 'getSalesByDateRange',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching sales:', error);
            throw error;
        }
    },

    // Process return
    processReturn: async function(returnData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/POSAPI.php?operation=processReturn`, returnData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error processing return:', error);
            throw error;
        }
    },

    getCounter: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/counters.php?operation=getCounter`);
            return response.data;
        } catch (error) {
            console.error('Error fetching counters:', error);
            throw error;
        }
    },
};

export default PosApiService;