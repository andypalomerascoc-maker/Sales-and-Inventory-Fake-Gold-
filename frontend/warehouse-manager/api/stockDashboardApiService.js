// stockDashboardApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const StockDashboardApiService = {
    getStockDashboardMetrics: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/dashboard-stock.php?operation=getStockDashboardMetrics`);
            return response.data;
        } catch (error) {
            console.error('Error fetching stock dashboard metrics:', error);
            throw error;
        }
    },

    getStockDashboardMetricsWithDateRange: async function(startDate, endDate) {
        try {
            const response = await axios.post(`${API_BASE_URL}/dashboard-stock.php?operation=getStockDashboardMetricsWithDateRange`, {
                start_date: startDate,
                end_date: endDate
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching stock dashboard metrics with date range:', error);
            throw error;
        }
    }
};

export default StockDashboardApiService;