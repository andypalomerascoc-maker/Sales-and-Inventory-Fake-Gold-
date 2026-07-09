// salesApiService.js - Updated to use Sales.php directly
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const SalesApiService = {
    // Get sale by ID with items
    getSale: async function(saleId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/Sales.php`, {
                params: {
                    operation: 'getSaleDetails',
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
    getSalesByDateRange: async function(startDate = null, endDate = null, storeId = null, counterId = null) {
        try {
            const params = {};
            
            if (startDate) params.date_from = startDate;
            if (endDate) params.date_to = endDate;
            if (storeId) params.store_id = storeId;
            if (counterId) params.counter_id = counterId;

            const response = await axios.get(`${API_BASE_URL}/Sales.php`, {
                params: {
                    operation: 'getSalesByDateRange',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching sales by date range:', error);
            throw error;
        }
    },

    // Search sales
    searchSales: async function(searchTerm = '') {
        try {
            const response = await axios.get(`${API_BASE_URL}/Sales.php`, {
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

    // Get all sales (using getSalesWithFilters with no filters)
    getAllSales: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/Sales.php`, {
                params: {
                    operation: 'getAllSales'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching all sales:', error);
            throw error;
        }
    },

    // Get sales with specific filters
    getSalesWithFilters: async function(filters = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/Sales.php`, {
                params: {
                    operation: 'getSalesWithFilters',
                    json: JSON.stringify(filters)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching sales with filters:', error);
            throw error;
        }
    },

    // Get today's sales
    getTodaySales: async function() {
        try {
            const today = new Date().toISOString().split('T')[0];
            return await this.getSalesByDateRange(today, today);
        } catch (error) {
            console.error('Error fetching today\'s sales:', error);
            throw error;
        }
    },

    // Get daily sales summary
    getDailySalesSummary: async function(date = null, storeId = null) {
        try {
            const params = {};
            if (date) params.date = date;
            if (storeId) params.store_id = storeId;

            const response = await axios.get(`${API_BASE_URL}/Sales.php`, {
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

    // Get monthly sales report
    getMonthlySalesReport: async function(year = null, month = null, storeId = null) {
        try {
            const params = {};
            if (year) params.year = year;
            if (month) params.month = month;
            if (storeId) params.store_id = storeId;

            const response = await axios.get(`${API_BASE_URL}/Sales.php`, {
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

    // Get sales statistics (calculated from date range)
    getSalesStats: async function(startDate = null, endDate = null, storeId = null) {
        try {
            const response = await this.getSalesByDateRange(startDate, endDate, storeId);
            
            if (response.status === 'success') {
                const sales = response.data.sales;
                const today = new Date().toISOString().split('T')[0];
                
                // Calculate additional stats
                const todaySales = sales.filter(sale => 
                    sale.sale_date.startsWith(today)
                );
                
                const stats = {
                    total_sales: sales.length,
                    today_sales: todaySales.length,
                    total_revenue: sales.reduce((sum, sale) => sum + parseFloat(sale.total_amount || 0), 0),
                    today_revenue: todaySales.reduce((sum, sale) => sum + parseFloat(sale.total_amount || 0), 0),
                    average_sale: sales.length > 0 ? 
                        sales.reduce((sum, sale) => sum + parseFloat(sale.total_amount || 0), 0) / sales.length : 0,
                    total_items: sales.reduce((sum, sale) => sum + parseInt(sale.total_items || 0), 0)
                };
                
                return {
                    status: 'success',
                    data: stats
                };
            }
            
            return response;
        } catch (error) {
            console.error('Error fetching sales stats:', error);
            throw error;
        }
    },
};

export default SalesApiService;