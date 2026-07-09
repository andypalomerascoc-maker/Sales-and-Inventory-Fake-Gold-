// shiftService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const ShiftService = {
    // Start a new cashier shift
    startShift: async function(shiftData) {
        try {
            const response = await axios.post(
                `${API_BASE_URL}/cashierShift.php?operation=startShift`,
                shiftData,
                {
                    headers: {
                        'Content-Type': 'application/json'
                    }
                }
            );
            return response.data;
        } catch (error) {
            console.error('Error starting shift:', error);
            throw error;
        }
    },

    // End current cashier shift
    endShift: async function(endShiftData) {
        try {
            const response = await axios.post(
                `${API_BASE_URL}/cashierShift.php?operation=endShift`,
                endShiftData,
                {
                    headers: {
                        'Content-Type': 'application/json'
                    }
                }
            );
            return response.data;
        } catch (error) {
            console.error('Error ending shift:', error);
            throw error;
        }
    },

    getSalesByCounterShift: async function(shiftId) {
        try {
            const response = await axios.get(
                `${API_BASE_URL}/cashierShift.php?operation=getSalesByCounterShift&json=${encodeURIComponent(JSON.stringify({ shift_id: shiftId }))}`
            );
            return response.data;
        } catch (error) {
            console.error('Error fetching shift sales:', error);
            throw error;
        }
    },

    // Get active shifts
    getActiveShifts: async function(locationId = null) {
        try {
            const params = locationId ? { location_id: locationId } : {};
            const response = await axios.get(
                `${API_BASE_URL}/cashierShift.php?operation=getActiveShifts&json=${encodeURIComponent(JSON.stringify(params))}`
            );
            return response.data;
        } catch (error) {
            console.error('Error fetching active shifts:', error);
            throw error;
        }
    },

    // Get shift history
    getShiftHistory: async function(filters = {}) {
        try {
            const response = await axios.get(
                `${API_BASE_URL}/cashierShift.php?operation=getShiftHistory&json=${encodeURIComponent(JSON.stringify(filters))}`
            );
            return response.data;
        } catch (error) {
            console.error('Error fetching shift history:', error);
            throw error;
        }
    },

    // Get shift details by ID
    getShiftDetails: async function(shiftId) {
        try {
            const response = await axios.get(
                `${API_BASE_URL}/cashierShift.php?operation=getShiftDetails&json=${encodeURIComponent(JSON.stringify({ shift_id: shiftId }))}`
            );
            return response.data;
        } catch (error) {
            console.error('Error fetching shift details:', error);
            throw error;
        }
    },

    // Get today's shifts summary
    getTodayShiftsSummary: async function(locationId = null) {
        try {
            const params = locationId ? { location_id: locationId } : {};
            const response = await axios.get(
                `${API_BASE_URL}/cashierShift.php?operation=getTodayShiftsSummary&json=${encodeURIComponent(JSON.stringify(params))}`
            );
            return response.data;
        } catch (error) {
            console.error('Error fetching today\'s shifts summary:', error);
            throw error;
        }
    },

    // Update shift cash
    updateShiftCash: async function(updateData) {
        try {
            const response = await axios.post(
                `${API_BASE_URL}/cashierShift.php?operation=updateShiftCash`,
                updateData,
                {
                    headers: {
                        'Content-Type': 'application/json'
                    }
                }
            );
            return response.data;
        } catch (error) {
            console.error('Error updating shift cash:', error);
            throw error;
        }
    },

    // Check if user has active shift
    checkActiveShift: async function(userId) {
        try {
            const response = await this.getActiveShifts();
            if (response.status === 'success' && response.data.active_shifts) {
                return response.data.active_shifts.find(shift => shift.user_id === userId) || null;
            }
            return null;
        } catch (error) {
            console.error('Error checking active shift:', error);
            return null;
        }
    },

    // Get current user's active shift
    getCurrentUserShift: async function() {
        try {
            const userData = JSON.parse(localStorage.getItem('user_data') || '{}');
            if (!userData.user_id) return null;

            return await this.checkActiveShift(userData.user_id);
        } catch (error) {
            console.error('Error getting current user shift:', error);
            return null;
        }
    }
};

export default ShiftService;