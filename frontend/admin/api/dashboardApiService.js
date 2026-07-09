// dashboardApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const DashboardApiService = {
    getDashboardMetrics: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/dashboard.php?operation=getDashboardMetrics`);
            return response.data;
        } catch (error) {
            console.error('Error fetching dashboard metrics:', error);
            throw error;
        }
    },

    getDashboardMetricsWithDateRange: async function(startDate, endDate) {
        try {
            const response = await axios.post(`${API_BASE_URL}/dashboard.php?operation=getDashboardMetricsWithDateRange`, {
                start_date: startDate,
                end_date: endDate
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching dashboard metrics with date range:', error);
            throw error;
        }
    }
};

export default DashboardApiService;