// brandApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const BrandApiService = {
    getAllBrands: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/brands.php?operation=getAllBrands`);
            return response.data;
        } catch (error) {
            console.error('Error fetching brands:', error);
            throw error;
        }
    },

    getBrand: async function(brandId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/brands.php`, {
                params: {
                    operation: 'getBrand',
                    json: JSON.stringify({ brand_id: brandId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching brand:', error);
            throw error;
        }
    },

    createBrand: async function(formData) {
        console.log('Creating brand with data: ', formData);
        try {
            const response = await axios.post(`${API_BASE_URL}/brands.php?operation=insertBrand`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating brand:', error);
            throw error;
        }
    },

    updateBrand: async function(brandId, formData) {
        try {
            formData.brand_id = brandId;
            const response = await axios.post(`${API_BASE_URL}/brands.php?operation=updateBrand`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating brand:', error);
            throw error;
        }
    },

    deleteBrand: async function(brandId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/brands.php`, {
                params: {
                    operation: 'deleteBrand',
                    json: JSON.stringify({ brand_id: brandId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting brand:', error);
            throw error;
        }
    },

    searchBrands: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/brands.php`, {
                params: {
                    operation: 'searchBrands',
                    json: JSON.stringify({ search_term: searchTerm})
                }
            });
            
            return response.data;
        } catch (error) {
            console.error('Error searching brands:', error);
            throw error;
        }
    },

    checkBrandName: async function(brandName, brandId = null) {
        try {
            const params = { brand_name: brandName };
            if (brandId) params.brand_id = brandId;

            const response = await axios.get(`${API_BASE_URL}/brands.php`, {
                params: {
                    operation: 'checkBrandName',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error checking brand name:', error);
            throw error;
        }
    },

    getActiveBrands: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/brands.php?operation=getActiveBrands`);
            return response.data;
        } catch (error) {
            console.error('Error fetching active brands:', error);
            throw error;
        }
    }
};

export default BrandApiService;