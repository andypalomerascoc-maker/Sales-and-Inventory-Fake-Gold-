// cashierShiftApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const CashierShiftApiService = {
    getAllShifts: async function(filters = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/cashierShifting.php`, {
                params: {
                    operation: 'getAllShifts',
                    json: JSON.stringify(filters)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching shifts:', error);
            throw error;
        }
    },

    getShiftById: async function(shiftId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/cashierShifting.php`, {
                params: {
                    operation: 'getShiftById',
                    json: JSON.stringify({ shift_id: shiftId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching shift:', error);
            throw error;
        }
    },

    getActiveShift: async function(userId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/cashierShifting.php`, {
                params: {
                    operation: 'getActiveShift',
                    json: JSON.stringify({ user_id: userId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching active shift:', error);
            throw error;
        }
    },

    getShiftTransactions: async function(shiftId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/cashierShifting.php`, {
                params: {
                    operation: 'getShiftTransactions',
                    json: JSON.stringify({ shift_id: shiftId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching shift transactions:', error);
            throw error;
        }
    },

    getShiftReturns: async function(shiftId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/cashierShifting.php`, {
                params: {
                    operation: 'getShiftReturns',
                    json: JSON.stringify({ shift_id: shiftId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching shift returns:', error);
            throw error;
        }
    },

    getShiftSummary: async function(shiftId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/cashierShifting.php`, {
                params: {
                    operation: 'getShiftSummary',
                    json: JSON.stringify({ shift_id: shiftId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching shift summary:', error);
            throw error;
        }
    }
};

export default CashierShiftApiService;