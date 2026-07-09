// sectionApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const SectionApiService = {
    getAllSections: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/locationSection.php?operation=getAllLocationSections`);
            return response.data;
        } catch (error) {
            console.error('Error fetching sections:', error);
            throw error;
        }
    },

    getActiveSections: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/locationSection.php?operation=getActiveLocationSections`);
            return response.data;
        } catch (error) {
            console.error('Error fetching active sections:', error);
            throw error;
        }
    },

    getSection: async function(sectionId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/locationSection.php`, {
                params: {
                    operation: 'getLocationSection',
                    json: JSON.stringify({ section_id: sectionId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching section:', error);
            throw error;
        }
    },

    getSectionsByLocation: async function(locationId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/locationSection.php`, {
                params: {
                    operation: 'getLocationSectionsByLocation',
                    json: JSON.stringify({ location_id: locationId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching sections by location:', error);
            throw error;
        }
    },

    createSection: async function(formData) {
        console.log('Creating section with data:', formData);
        try {
            const response = await axios.post(`${API_BASE_URL}/locationSection.php?operation=createLocationSection`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating section:', error);
            throw error;
        }
    },

    updateSection: async function(sectionId, formData) {
        console.log('Updating section: ', sectionId, formData)
        try {
            formData.section_id = sectionId;
            const response = await axios.post(`${API_BASE_URL}/locationSection.php?operation=updateLocationSection`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating section:', error);
            throw error;
        }
    },

    deleteSection: async function(sectionId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/locationSection.php`, {
                params: {
                    operation: 'deleteLocationSection',
                    json: JSON.stringify({ section_id: sectionId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting section:', error);
            throw error;
        }
    },

    searchSections: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/locationSection.php`, {
                params: {
                    operation: 'searchLocationSections',
                    json: JSON.stringify({ search_term: searchTerm })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching sections:', error);
            throw error;
        }
    },

    checkSectionName: async function(locationId, sectionName, sectionId = null) {
        try {
            const params = { 
                location_id: locationId,
                section_name: sectionName 
            };
            if (sectionId) params.section_id = sectionId;

            const response = await axios.get(`${API_BASE_URL}/locationSection.php`, {
                params: {
                    operation: 'checkSectionName',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error checking section name:', error);
            throw error;
        }
    },

    // Check if category already exists for a location
    checkCategoryLocation: async function(locationId, categoryId, sectionId = null) {
        try {
            const params = { 
                location_id: locationId,
                category_id: categoryId 
            };
            if (sectionId) params.section_id = sectionId;

            const response = await axios.get(`${API_BASE_URL}/locationSection.php`, {
                params: {
                    operation: 'checkCategoryLocation',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error checking category location:', error);
            throw error;
        }
    },

    // Get available categories for a location (not yet assigned to sections)
    getAvailableCategoriesForLocation: async function(locationId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/locationSection.php`, {
                params: {
                    operation: 'getAvailableCategoriesForLocation',
                    json: JSON.stringify({ location_id: locationId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching available categories:', error);
            throw error;
        }
    },

    // Get all locations for dropdown
    getAllLocations: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/Location.php?operation=getActiveLocations`);
            return response.data;
        } catch (error) {
            console.error('Error fetching locations:', error);
            throw error;
        }
    },

    // Get all categories for dropdown
    getAllCategories: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/categories.php?operation=getActiveCategories`);
            return response.data;
        } catch (error) {
            console.error('Error fetching categories:', error);
            throw error;
        }
    }
};

export default SectionApiService;