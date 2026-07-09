<?php
header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

class LocationSection {
    private function generateUuid() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }

    // Create a new location section
    function createLocationSection($data) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            if (empty($data['location_id'])) {
                throw new Exception("Location ID is required");
            }

            if (empty($data['category_id'])) {
                throw new Exception("Category ID is required");
            }

            if (empty($data['section_name'])) {
                throw new Exception("Section name is required");
            }

            // Generate UUID for location section
            $sectionId = $this->generateUuid();

            // Check if location exists and is active
            $locationCheck = "SELECT COUNT(*) as count FROM locations WHERE location_id = :locationId AND is_active = 1";
            $locationStmt = $conn->prepare($locationCheck);
            $locationStmt->bindValue(":locationId", $data['location_id']);
            $locationStmt->execute();
            $locationResult = $locationStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($locationResult['count'] == 0) {
                throw new Exception("Location not found or inactive");
            }

            // Check if category exists and is active
            $categoryCheck = "SELECT COUNT(*) as count FROM categories WHERE category_id = :categoryId AND is_active = 1";
            $categoryStmt = $conn->prepare($categoryCheck);
            $categoryStmt->bindValue(":categoryId", $data['category_id']);
            $categoryStmt->execute();
            $categoryResult = $categoryStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($categoryResult['count'] == 0) {
                throw new Exception("Category not found or inactive");
            }

            // Check if this category already exists in this location
            $categoryLocationCheck = "SELECT COUNT(*) as count FROM sections 
                                   WHERE location_id = :locationId AND category_id = :categoryId";
            $categoryLocationStmt = $conn->prepare($categoryLocationCheck);
            $categoryLocationStmt->bindValue(":locationId", $data['location_id']);
            $categoryLocationStmt->bindValue(":categoryId", $data['category_id']);
            $categoryLocationStmt->execute();
            $categoryLocationResult = $categoryLocationStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($categoryLocationResult['count'] > 0) {
                throw new Exception("This category already exists in this location. Each category can only have one section per location.");
            }

            // Check if section name already exists for this location
            $sectionNameCheck = "SELECT COUNT(*) as count FROM sections 
                               WHERE location_id = :locationId AND section_name = :sectionName";
            $sectionNameStmt = $conn->prepare($sectionNameCheck);
            $sectionNameStmt->bindValue(":locationId", $data['location_id']);
            $sectionNameStmt->bindValue(":sectionName", $data['section_name']);
            $sectionNameStmt->execute();
            $sectionNameResult = $sectionNameStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($sectionNameResult['count'] > 0) {
                throw new Exception("Section name already exists for this location");
            }

            // Prepare data
            $description = isset($data['description']) ? $data['description'] : null;
            $isActive = isset($data['is_active']) ? (int)$data['is_active'] : 1;

            // Insert location section
            $sql = "INSERT INTO sections(
                        section_id, location_id, category_id, section_name, 
                        description, is_active
                    ) VALUES(
                        :sectionId, :locationId, :categoryId, :sectionName, 
                        :description, :isActive
                    )";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":sectionId", $sectionId);
            $stmt->bindValue(":locationId", $data['location_id']);
            $stmt->bindValue(":categoryId", $data['category_id']);
            $stmt->bindValue(":sectionName", $data['section_name']);
            $stmt->bindValue(":description", $description);
            $stmt->bindValue(":isActive", $isActive, PDO::PARAM_INT);
            
            if (!$stmt->execute()) {
                throw new Exception("Failed to create location section");
            }

            // Get the created section with related data for response
            $getCreatedSql = "SELECT s.*, l.location_name, l.location_type, c.category_name 
                            FROM sections s
                            JOIN locations l ON s.location_id = l.location_id
                            JOIN categories c ON s.category_id = c.category_id
                            WHERE s.section_id = :sectionId";
            $getCreatedStmt = $conn->prepare($getCreatedSql);
            $getCreatedStmt->bindValue(":sectionId", $sectionId);
            $getCreatedStmt->execute();
            $responseData = $getCreatedStmt->fetch(PDO::FETCH_ASSOC);
            
            $conn->commit();
            
            return json_encode([
                'status' => 'success',
                'message' => 'Location section created successfully',
                'data' => $responseData
            ]);
            
        } catch (Exception $e) {
            $conn->rollBack();
            return json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }

    // Update location section
    function updateLocationSection($data) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            if (empty($data['section_id'])) {
                throw new Exception("Section ID is required");
            }

            if (empty($data['category_id'])) {
                throw new Exception("Category ID is required");
            }

            if (empty($data['section_name'])) {
                throw new Exception("Section name is required");
            }

            // Check if section exists
            $sectionCheck = "SELECT location_id FROM sections WHERE section_id = :sectionId";
            $sectionStmt = $conn->prepare($sectionCheck);
            $sectionStmt->bindValue(":sectionId", $data['section_id']);
            $sectionStmt->execute();
            $sectionResult = $sectionStmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$sectionResult) {
                throw new Exception("Section not found");
            }

            $locationId = $sectionResult['location_id'];

            // Check if category exists and is active
            $categoryCheck = "SELECT COUNT(*) as count FROM categories WHERE category_id = :categoryId AND is_active = 1";
            $categoryStmt = $conn->prepare($categoryCheck);
            $categoryStmt->bindValue(":categoryId", $data['category_id']);
            $categoryStmt->execute();
            $categoryResult = $categoryStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($categoryResult['count'] == 0) {
                throw new Exception("Category not found or inactive");
            }

            // Check if this category already exists in this location (excluding current section)
            $categoryLocationCheck = "SELECT COUNT(*) as count FROM sections 
                                   WHERE location_id = :locationId 
                                   AND category_id = :categoryId 
                                   AND section_id != :sectionId";
            $categoryLocationStmt = $conn->prepare($categoryLocationCheck);
            $categoryLocationStmt->bindValue(":locationId", $locationId);
            $categoryLocationStmt->bindValue(":categoryId", $data['category_id']);
            $categoryLocationStmt->bindValue(":sectionId", $data['section_id']);
            $categoryLocationStmt->execute();
            $categoryLocationResult = $categoryLocationStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($categoryLocationResult['count'] > 0) {
                throw new Exception("This category already exists in this location. Each category can only have one section per location.");
            }

            // Check if section name already exists for this location (excluding current section)
            $sectionNameCheck = "SELECT COUNT(*) as count FROM sections 
                               WHERE location_id = :locationId 
                               AND section_name = :sectionName 
                               AND section_id != :sectionId";
            $sectionNameStmt = $conn->prepare($sectionNameCheck);
            $sectionNameStmt->bindValue(":locationId", $locationId);
            $sectionNameStmt->bindValue(":sectionName", $data['section_name']);
            $sectionNameStmt->bindValue(":sectionId", $data['section_id']);
            $sectionNameStmt->execute();
            $sectionNameResult = $sectionNameStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($sectionNameResult['count'] > 0) {
                throw new Exception("Section name already exists for this location");
            }

            // Prepare data
            $description = isset($data['description']) ? $data['description'] : null;
            $isActive = isset($data['is_active']) ? (int)$data['is_active'] : 1;

            // Update location section
            $sql = "UPDATE sections SET
                        category_id = :categoryId,
                        section_name = :sectionName,
                        description = :description,
                        is_active = :isActive,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE section_id = :sectionId";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":categoryId", $data['category_id']);
            $stmt->bindValue(":sectionName", $data['section_name']);
            $stmt->bindValue(":description", $description);
            $stmt->bindValue(":isActive", $isActive, PDO::PARAM_INT);
            $stmt->bindValue(":sectionId", $data['section_id']);
            
            if (!$stmt->execute()) {
                throw new Exception("Failed to update location section");
            }

            // Get the updated section with related data for response
            $getUpdatedSql = "SELECT s.*, l.location_name, l.location_type, c.category_name 
                            FROM sections s
                            JOIN locations l ON s.location_id = l.location_id
                            JOIN categories c ON s.category_id = c.category_id
                            WHERE s.section_id = :sectionId";
            $getUpdatedStmt = $conn->prepare($getUpdatedSql);
            $getUpdatedStmt->bindValue(":sectionId", $data['section_id']);
            $getUpdatedStmt->execute();
            $responseData = $getUpdatedStmt->fetch(PDO::FETCH_ASSOC);
            
            $conn->commit();
            
            return json_encode([
                'status' => 'success',
                'message' => 'Location section updated successfully',
                'data' => $responseData
            ]);
            
        } catch (Exception $e) {
            $conn->rollBack();
            return json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }

    // Get all location sections
    function getAllLocationSections() {
        include "connection-pdo.php";

        try {
            $sql = "SELECT s.*, l.location_name, l.location_type, c.category_name 
                    FROM sections s
                    JOIN locations l ON s.location_id = l.location_id
                    JOIN categories c ON s.category_id = c.category_id
                    ORDER BY l.location_name, c.category_name, s.section_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute();
            $sections = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Location sections retrieved successfully',
                'data' => $sections
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get active location sections only
    function getActiveLocationSections() {
        include "connection-pdo.php";

        try {
            $sql = "SELECT s.*, l.location_name, l.location_type, c.category_name 
                    FROM sections s
                    JOIN locations l ON s.location_id = l.location_id
                    JOIN categories c ON s.category_id = c.category_id
                    WHERE s.is_active = 1 AND l.is_active = 1 AND c.is_active = 1
                    ORDER BY l.location_name, c.category_name, s.section_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute();
            $sections = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Active location sections retrieved successfully',
                'data' => $sections
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get location sections by location ID
    function getLocationSectionsByLocation($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            $sql = "SELECT s.*, l.location_name, l.location_type, c.category_name 
                    FROM sections s
                    JOIN locations l ON s.location_id = l.location_id
                    JOIN categories c ON s.category_id = c.category_id
                    WHERE s.location_id = :locationId
                    ORDER BY c.category_name, s.section_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":locationId", $json['location_id']);
            $stmt->execute();
            $sections = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Location sections retrieved successfully',
                'data' => $sections
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get location sections by category ID
    function getLocationSectionsByCategory($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['category_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: category_id'
                ]);
                return;
            }

            $sql = "SELECT s.*, l.location_name, l.location_type, c.category_name 
                    FROM sections s
                    JOIN locations l ON s.location_id = l.location_id
                    JOIN categories c ON s.category_id = c.category_id
                    WHERE s.category_id = :categoryId
                    ORDER BY l.location_name, s.section_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":categoryId", $json['category_id']);
            $stmt->execute();
            $sections = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Category sections retrieved successfully',
                'data' => $sections
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get available categories for a location (categories not yet assigned to sections in that location)
    function getAvailableCategoriesForLocation($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            $sql = "SELECT c.*
                    FROM categories c
                    WHERE c.is_active = 1
                    AND c.category_id NOT IN (
                        SELECT DISTINCT s.category_id 
                        FROM sections s 
                        WHERE s.location_id = :locationId
                    )
                    ORDER BY c.category_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":locationId", $json['location_id']);
            $stmt->execute();
            $categories = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Available categories retrieved successfully',
                'data' => $categories
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get a single location section
    function getLocationSection($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['section_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: section_id'
                ]);
                return;
            }

            $sql = "SELECT s.*, l.location_name, l.location_type, c.category_name 
                    FROM sections s
                    JOIN locations l ON s.location_id = l.location_id
                    JOIN categories c ON s.category_id = c.category_id
                    WHERE s.section_id = :sectionId";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":sectionId", $json['section_id']);
            $stmt->execute();
            $section = $stmt->fetch(PDO::FETCH_ASSOC);

            if($section) {
                echo json_encode([
                    'status' => 'success',
                    'message' => 'Location section retrieved successfully',
                    'data' => $section
                ]);
            } else {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Location section not found'
                ]);
            }
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Delete a location section
    function deleteLocationSection($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();
        
        try {
            $data = json_decode($json, true);
            
            if(empty($data['section_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: section_id'
                ]);
                return;
            }

            $sectionId = $data['section_id'];

            // First check if location section exists
            $checkSql = "SELECT COUNT(*) as count FROM sections WHERE section_id = :sectionId";
            $checkStmt = $conn->prepare($checkSql);
            $checkStmt->bindParam(":sectionId", $sectionId);
            $checkStmt->execute();
            $result = $checkStmt->fetch(PDO::FETCH_ASSOC);
            
            if($result['count'] == 0) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Location section not found'
                ]);
                return;
            }

            // Check if location section has any items assigned or stock
            $stockCheckSql = "SELECT COUNT(*) as count FROM location_stock ls 
                            JOIN products p ON ls.product_id = p.product_id
                            JOIN sections s ON p.category_id = s.category_id
                            WHERE s.section_id = :sectionId AND ls.stock_quantity > 0";
            $stockCheckStmt = $conn->prepare($stockCheckSql);
            $stockCheckStmt->bindParam(":sectionId", $sectionId);
            $stockCheckStmt->execute();
            $stockResult = $stockCheckStmt->fetch(PDO::FETCH_ASSOC);
            
            if($stockResult['count'] > 0) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Cannot delete section with products that have stock in this location'
                ]);
                return;
            }

            // Delete the location section
            $sql = "DELETE FROM sections WHERE section_id = :sectionId";
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":sectionId", $sectionId);
            $stmt->execute();

            $conn->commit();
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Location section deleted successfully',
                'data' => [
                    'section_id' => $sectionId
                ]
            ]);
            
        } catch (PDOException $e) {
            $conn->rollBack();
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Check if category already exists for a location
    function checkCategoryLocation($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            if(empty($json['category_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: category_id'
                ]);
                return;
            }

            $sql = "SELECT COUNT(*) as count FROM sections 
                    WHERE location_id = :locationId AND category_id = :categoryId";
            $params = [
                ':locationId' => $json['location_id'],
                ':categoryId' => $json['category_id']
            ];
            
            if(isset($json['section_id'])) {
                $sql .= " AND section_id != :sectionId";
                $params[':sectionId'] = $json['section_id'];
            }
            
            $stmt = $conn->prepare($sql);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            
            $stmt->execute();
            $rs = $stmt->fetch(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Check completed',
                'data' => [
                    'exists' => $rs['count'] > 0,
                    'location_id' => $json['location_id'],
                    'category_id' => $json['category_id']
                ]
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Check if section name exists for a location
    function checkSectionName($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            if(empty($json['section_name'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: section_name'
                ]);
                return;
            }

            $sql = "SELECT COUNT(*) as count FROM sections 
                    WHERE location_id = :locationId AND section_name = :sectionName";
            $params = [
                ':locationId' => $json['location_id'],
                ':sectionName' => $json['section_name']
            ];
            
            if(isset($json['section_id'])) {
                $sql .= " AND section_id != :sectionId";
                $params[':sectionId'] = $json['section_id'];
            }
            
            $stmt = $conn->prepare($sql);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            
            $stmt->execute();
            $rs = $stmt->fetch(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Check completed',
                'data' => [
                    'exists' => $rs['count'] > 0,
                    'location_id' => $json['location_id'],
                    'section_name' => $json['section_name']
                ]
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Search location sections
    function searchLocationSections($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['search_term'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: search_term'
                ]);
                return;
            }

            $searchTerm = '%' . $json['search_term'] . '%';
            $sql = "SELECT s.*, l.location_name, l.location_type, c.category_name 
                    FROM sections s
                    JOIN locations l ON s.location_id = l.location_id
                    JOIN categories c ON s.category_id = c.category_id
                    WHERE s.section_name LIKE :searchTerm 
                    OR l.location_name LIKE :searchTerm
                    OR c.category_name LIKE :searchTerm
                    ORDER BY l.location_name, c.category_name, s.section_name
                    LIMIT 50";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":searchTerm", $searchTerm);
            $stmt->execute();
            $sections = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Location sections search completed',
                'data' => $sections
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get category with all products for a specific section
    function getCategoryWithProductsBySection($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['section_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: section_id'
                ]);
                return;
            }

            $sectionId = $json['section_id'];

            // First get the section details with category information
            $sectionSql = "SELECT s.*, c.*, l.location_name 
                        FROM sections s
                        JOIN categories c ON s.category_id = c.category_id
                        JOIN locations l ON s.location_id = l.location_id
                        WHERE s.section_id = :sectionId";
            
            $sectionStmt = $conn->prepare($sectionSql);
            $sectionStmt->bindValue(":sectionId", $sectionId);
            $sectionStmt->execute();
            $section = $sectionStmt->fetch(PDO::FETCH_ASSOC);

            if(!$section) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Section not found'
                ]);
                return;
            }

            // Get only products that have stock in this location for this category
            $productsSql = "SELECT p.*, b.brand_name, u.unit_name, ls.stock_quantity, ls.unit_price as stock_unit_price
                        FROM products p
                        LEFT JOIN brands b ON p.brand_id = b.brand_id
                        LEFT JOIN units u ON p.unit_id = u.unit_id
                        INNER JOIN location_stock ls ON p.product_id = ls.product_id
                        WHERE p.category_id = :categoryId
                        AND p.is_active = 1
                        AND ls.location_id = :locationId
                        AND ls.stock_quantity > 0
                        ORDER BY p.product_name";
            
            $productsStmt = $conn->prepare($productsSql);
            $productsStmt->bindValue(":categoryId", $section['category_id']);
            $productsStmt->bindValue(":locationId", $section['location_id']);
            $productsStmt->execute();
            $products = $productsStmt->fetchAll(PDO::FETCH_ASSOC);

            // Format products with stock information
            foreach ($products as &$product) {
                $product['stock'] = [
                    'stock_quantity' => (int)$product['stock_quantity'],
                    'unit_price' => (float)$product['stock_unit_price'],
                    'total_value' => (float)($product['stock_quantity'] * $product['stock_unit_price'])
                ];
                
                // Remove the duplicated fields
                unset($product['stock_quantity']);
                unset($product['stock_unit_price']);
            }

            // Prepare the response data
            $responseData = [
                'section' => [
                    'section_id' => $section['section_id'],
                    'section_name' => $section['section_name'],
                    'description' => $section['description'],
                    'location_id' => $section['location_id'],
                    'location_name' => $section['location_name']
                ],
                'category' => [
                    'category_id' => $section['category_id'],
                    'category_name' => $section['category_name'],
                    'category_description' => $section['description'],
                    'is_active' => $section['is_active']
                ],
                'products' => $products,
                'product_count' => count($products),
                'total_stock_value' => array_sum(array_column($products, 'stock'))
            ];

            echo json_encode([
                'status' => 'success',
                'message' => 'Category and products with stock retrieved successfully',
                'data' => $responseData
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get only sections that have products with stock in a specific location
    function getSectionsWithStockByLocation($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            $locationId = $json['location_id'];

            // Get only sections that have products with stock in this location
            $sql = "SELECT DISTINCT s.*
                    FROM sections s
                    JOIN products p ON s.category_id = p.category_id
                    JOIN location_stock ls ON p.product_id = ls.product_id
                    WHERE s.location_id = :locationId
                    AND ls.location_id = :locationId
                    AND ls.stock_quantity > 0
                    AND s.is_active = 1
                    AND p.is_active = 1
                    ORDER BY s.section_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":locationId", $locationId);
            $stmt->execute();
            $sections = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Sections with stock retrieved successfully',
                'data' => $sections,
                'count' => count($sections)
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
}

// Handle the request
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] == 'GET') {
    $operation = $_GET['operation'] ?? '';
    $json = $_GET['json'] ?? '{}';
} else if ($_SERVER['REQUEST_METHOD'] == 'POST') {
    $operation = $_GET['operation'] ?? '';
    
    $input = file_get_contents('php://input');
    $data = json_decode($input, true) ?: [];
    
    if (empty($data) && !empty($_POST)) {
        $data = $_POST;
    }
    
    if (empty($operation)) {
        $operation = $_POST['operation'] ?? '';
    }
}

$locationSection = new LocationSection();

if ($operation === "createLocationSection") {
    echo $locationSection->createLocationSection($data);
} elseif ($operation === "updateLocationSection") {
    echo $locationSection->updateLocationSection($data);
} else {
    // Handle other operations
    switch($operation) {
        case "getAllLocationSections":
            $locationSection->getAllLocationSections();
            break;
        case "getActiveLocationSections":
            $locationSection->getActiveLocationSections();
            break;
        case "getLocationSectionsByLocation":
            $locationSection->getLocationSectionsByLocation($json);
            break;
        case "getLocationSectionsByCategory":
            $locationSection->getLocationSectionsByCategory($json);
            break;
        case "getAvailableCategoriesForLocation":
            $locationSection->getAvailableCategoriesForLocation($json);
            break;
        case "getLocationSection":
            $locationSection->getLocationSection($json);
            break;
        case "deleteLocationSection":
            $locationSection->deleteLocationSection($json);
            break;
        case "checkCategoryLocation":
            $locationSection->checkCategoryLocation($json);
            break;
        case "checkSectionName":
            $locationSection->checkSectionName($json);
            break;
        case "searchLocationSections":
            $locationSection->searchLocationSections($json);
            break;
        case "getCategoryWithProductsBySection":
            $locationSection->getCategoryWithProductsBySection($json);
            break;
        case "getSectionsWithStockByLocation":
            $locationSection->getSectionsWithStockByLocation($json);
            break;
        default:
            echo json_encode([
                'status' => 'error',
                'message' => 'Invalid operation'
            ]);
    }
}
?>