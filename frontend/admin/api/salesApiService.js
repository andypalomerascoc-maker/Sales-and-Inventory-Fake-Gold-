const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const SalesApiService = {
    getAllSales: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/sales.php?operation=getAllSales`);
            return response.data;
        } catch (error) {
            console.error('Error fetching sales:', error);
            throw error;
        }
    },

    getSalesWithFilters: async function(filters) {
        try {
            const response = await axios.get(`${API_BASE_URL}/sales.php`, {
                params: {
                    operation: 'getSalesWithFilters',
                    json: JSON.stringify(filters)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching filtered sales:', error);
            throw error;
        }
    },

    searchSales: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/sales.php`, {
                params: {
                    operation: 'searchSales',
                    json: JSON.stringify({ search_term: searchTerm })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching sales:', error);
            throw error;
        }
    },

    getSalesByDateRange: async function(dateFrom, dateTo) {
        try {
            const response = await axios.get(`${API_BASE_URL}/sales.php`, {
                params: {
                    operation: 'getSalesByDateRange',
                    json: JSON.stringify({ date_from: dateFrom, date_to: dateTo })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching sales by date range:', error);
            throw error;
        }
    },

    getSaleDetails: async function(saleId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/sales.php`, {
                params: {
                    operation: 'getSaleDetails',
                    json: JSON.stringify({ sale_id: saleId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching sale details:', error);
            throw error;
        }
    },

    getDailySalesSummary: async function(date = null, locationId = null) {
        try {
            const params = {};
            if (date) params.date = date;
            if (locationId) params.location_id = locationId;

            const response = await axios.get(`${API_BASE_URL}/sales.php`, {
                params: {
                    operation: 'getDailySalesSummary',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching daily sales summary:', error);
            throw error;
        }
    },

    getMonthlySalesReport: async function(year = null, month = null, locationId = null) {
        try {
            const params = {};
            if (year) params.year = year;
            if (month) params.month = month;
            if (locationId) params.location_id = locationId;

            const response = await axios.get(`${API_BASE_URL}/sales.php`, {
                params: {
                    operation: 'getMonthlySalesReport',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching monthly sales report:', error);
            throw error;
        }
    },

    // Additional methods for sales management
    createSale: async function(saleData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/sales.php?operation=createSale`, saleData, {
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

    updateSale: async function(saleId, saleData) {
        try {
            saleData.sale_id = saleId;
            const response = await axios.post(`${API_BASE_URL}/sales.php?operation=updateSale`, saleData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating sale:', error);
            throw error;
        }
    },

    deleteSale: async function(saleId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/sales.php`, {
                params: {
                    operation: 'deleteSale',
                    json: JSON.stringify({ sale_id: saleId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting sale:', error);
            throw error;
        }
    }
};

export default SalesApiService;