<?php
header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");

class SupplierProduct {
    private function generateUuid() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }

      function insertSupplierProduct($data) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            if (empty($data['supplier_id'])) {
                throw new Exception("Supplier ID is required");
            }
            
            if (empty($data['product_id'])) {
                throw new Exception("Product ID is required");
            }

            // Validate unit_cost
            if (!isset($data['unit_cost']) || $data['unit_cost'] === '') {
                throw new Exception("Unit cost is required");
            }
            
            $unitCost = (float)$data['unit_cost'];
            if ($unitCost <= 0) {
                throw new Exception("Unit cost must be greater than 0");
            }

            // Generate UUIDs
            $supplierProductId = $this->generateUuid();
            $supplierPriceId = $this->generateUuid();

            // Check if this supplier-product combination already exists
            $checkSql = "SELECT COUNT(*) as count FROM supplier_products 
                         WHERE supplier_id = :supplierId AND product_id = :productId";
            $checkStmt = $conn->prepare($checkSql);
            $checkStmt->bindValue(":supplierId", $data['supplier_id']);
            $checkStmt->bindValue(":productId", $data['product_id']);
            $checkStmt->execute();
            $result = $checkStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($result['count'] > 0) {
                throw new Exception("This product is already associated with this supplier");
            }

            // Prepare data
            $isActive = isset($data['is_active']) ? (int)$data['is_active'] : 1;

            // Insert supplier product (without unit_cost)
            $sql = "INSERT INTO supplier_products(
                        supplier_product_id, supplier_id, product_id, is_active
                    ) VALUES(
                        :supplierProductId, :supplierId, :productId, :isActive
                    )";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":supplierProductId", $supplierProductId);
            $stmt->bindValue(":supplierId", $data['supplier_id']);
            $stmt->bindValue(":productId", $data['product_id']);
            $stmt->bindValue(":isActive", $isActive, PDO::PARAM_INT);
            
            if (!$stmt->execute()) {
                throw new Exception("Failed to create supplier product");
            }

            // Insert initial price
            $priceSql = "INSERT INTO supplier_product_prices(
                            supplier_price_id, supplier_product_id, unit_cost
                         ) VALUES(
                            :supplierPriceId, :supplierProductId, :unitCost
                         )";
            
            $priceStmt = $conn->prepare($priceSql);
            $priceStmt->bindValue(":supplierPriceId", $supplierPriceId);
            $priceStmt->bindValue(":supplierProductId", $supplierProductId);
            $priceStmt->bindValue(":unitCost", $unitCost, PDO::PARAM_STR);
            
            if (!$priceStmt->execute()) {
                throw new Exception("Failed to create supplier product price");
            }
            
            $conn->commit();
            
            return json_encode([
                'status' => 'success',
                'message' => 'Supplier product created successfully',
                'data' => [
                    'supplier_product_id' => $supplierProductId,
                    'supplier_id' => $data['supplier_id'],
                    'product_id' => $data['product_id'],
                    'unit_cost' => $unitCost,
                    'is_active' => $isActive
                ]
            ]);
            
        } catch (Exception $e) {
            $conn->rollBack();
            return json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }

    // Update supplier product - now handles price updates separately
    function updateSupplierProduct($data) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            if (empty($data['supplier_product_id'])) {
                throw new Exception("Supplier Product ID is required");
            }

            $supplierProductId = $data['supplier_product_id'];
            $priceUpdated = false;
            $newUnitCost = null;

            // Build update query for supplier_products table
            $updateFields = [];
            $params = [':supplierProductId' => $supplierProductId];
            
            // Update is_active if provided
            if (isset($data['is_active'])) {
                $isActive = (int)$data['is_active'];
                $updateFields[] = "is_active = :isActive";
                $params[':isActive'] = $isActive;
            }

            // Handle price update separately
            if (isset($data['unit_cost']) && $data['unit_cost'] !== '') {
                $newUnitCost = (float)$data['unit_cost'];
                if ($newUnitCost <= 0) {
                    throw new Exception("Unit cost must be greater than 0");
                }
                $priceUpdated = true;
            }

            // Update supplier product details if there are fields to update
            if (!empty($updateFields)) {
                $sql = "UPDATE supplier_products SET " . implode(', ', $updateFields) . 
                       " WHERE supplier_product_id = :supplierProductId";
                
                $stmt = $conn->prepare($sql);
                foreach ($params as $key => $value) {
                    $stmt->bindValue($key, $value);
                }
                
                if (!$stmt->execute()) {
                    throw new Exception("Failed to update supplier product");
                }
            }

            // Insert new price record if unit_cost was updated
            if ($priceUpdated) {
                $priceId = $this->generateUuid();
                $priceSql = "INSERT INTO supplier_product_prices(
                                supplier_price_id, supplier_product_id, unit_cost
                             ) VALUES(
                                :priceId, :supplierProductId, :unitCost
                             )";
                
                $priceStmt = $conn->prepare($priceSql);
                $priceStmt->bindValue(":priceId", $priceId);
                $priceStmt->bindValue(":supplierProductId", $supplierProductId);
                $priceStmt->bindValue(":unitCost", $newUnitCost, PDO::PARAM_STR);
                
                if (!$priceStmt->execute()) {
                    throw new Exception("Failed to update supplier product price");
                }
            }
            
            $conn->commit();
            
            $responseData = [
                'supplier_product_id' => $supplierProductId
            ];
            
            if (isset($isActive)) {
                $responseData['is_active'] = $isActive;
            }
            
            if ($priceUpdated) {
                $responseData['unit_cost'] = $newUnitCost;
                $responseData['price_updated'] = true;
            }
            
            return json_encode([
                'status' => 'success',
                'message' => 'Supplier product updated successfully',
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

    // Get current price for a supplier product
    private function getCurrentPrice($supplierProductId) {
        include "connection-pdo.php";
        
        $sql = "SELECT unit_cost 
                FROM supplier_product_prices 
                WHERE supplier_product_id = :supplierProductId 
                ORDER BY created_at DESC 
                LIMIT 1";
        
        $stmt = $conn->prepare($sql);
        $stmt->bindValue(":supplierProductId", $supplierProductId);
        $stmt->execute();
        $result = $stmt->fetch(PDO::FETCH_ASSOC);
        
        return $result ? (float)$result['unit_cost'] : 0;
    }

    // Get all supplier products with current prices
    function getAllSupplierProducts() {
        include "connection-pdo.php";

        try {
            $sql = "SELECT sp.*, 
                           (SELECT unit_cost FROM supplier_product_prices 
                            WHERE supplier_product_id = sp.supplier_product_id 
                            ORDER BY created_at DESC LIMIT 1) as current_unit_cost,
                           s.supplier_name, p.product_name, p.barcode, p.selling_price 
                    FROM supplier_products sp
                    JOIN suppliers s ON sp.supplier_id = s.supplier_id
                    JOIN products p ON sp.product_id = p.product_id
                    ORDER BY s.supplier_name, p.product_name";
            $stmt = $conn->prepare($sql);
            $stmt->execute();
            $supplierProducts = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Supplier products retrieved successfully',
                'data' => $supplierProducts
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get active supplier products only with current prices
    function getActiveSupplierProducts() {
        include "connection-pdo.php";

        try {
            $sql = "SELECT sp.*, 
                           (SELECT unit_cost FROM supplier_product_prices 
                            WHERE supplier_product_id = sp.supplier_product_id 
                            ORDER BY created_at DESC LIMIT 1) as current_unit_cost,
                           s.supplier_name, p.product_name 
                    FROM supplier_products sp
                    JOIN suppliers s ON sp.supplier_id = s.supplier_id
                    JOIN products p ON sp.product_id = p.product_id
                    WHERE sp.is_active = 1
                    ORDER BY s.supplier_name, p.product_name";
            $stmt = $conn->prepare($sql);
            $stmt->execute();
            $supplierProducts = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Active supplier products retrieved successfully',
                'data' => $supplierProducts
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get products by supplier with current prices
    function getProductsBySupplier($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['supplier_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: supplier_id'
                ]);
                return;
            }

            $sql = "SELECT sp.*, 
                           (SELECT unit_cost FROM supplier_product_prices 
                            WHERE supplier_product_id = sp.supplier_product_id 
                            ORDER BY created_at DESC LIMIT 1) as current_unit_cost,
                           p.product_name, p.product_code, p.price
                    FROM supplier_products sp
                    JOIN products p ON sp.product_id = p.product_id
                    WHERE sp.supplier_id = :supplierId
                    ORDER BY p.product_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":supplierId", $json['supplier_id']);
            $stmt->execute();
            $products = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Supplier products retrieved successfully',
                'data' => $products
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get suppliers by product with current prices
    function getSuppliersByProduct($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['product_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: product_id'
                ]);
                return;
            }

            $sql = "SELECT sp.*, 
                           (SELECT unit_cost FROM supplier_product_prices 
                            WHERE supplier_product_id = sp.supplier_product_id 
                            ORDER BY created_at DESC LIMIT 1) as current_unit_cost,
                           s.supplier_name, s.contact_person, s.phone
                    FROM supplier_products sp
                    JOIN suppliers s ON sp.supplier_id = s.supplier_id
                    WHERE sp.product_id = :productId
                    ORDER BY s.supplier_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":productId", $json['product_id']);
            $stmt->execute();
            $suppliers = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Product suppliers retrieved successfully',
                'data' => $suppliers
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Delete a supplier product (cascade will handle prices)
    function deleteSupplierProduct($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            if(empty($data['supplier_product_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: supplier_product_id'
                ]);
                return;
            }

            $supplierProductId = $data['supplier_product_id'];

            // First check if supplier product exists
            $checkSql = "SELECT COUNT(*) as count FROM supplier_products 
                        WHERE supplier_product_id = :supplierProductId";
            $checkStmt = $conn->prepare($checkSql);
            $checkStmt->bindParam(":supplierProductId", $supplierProductId);
            $checkStmt->execute();
            $result = $checkStmt->fetch(PDO::FETCH_ASSOC);
            
            if($result['count'] == 0) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Supplier product not found'
                ]);
                return;
            }

            // Delete the supplier product (prices will be deleted due to foreign key cascade)
            $sql = "DELETE FROM supplier_products 
                    WHERE supplier_product_id = :supplierProductId";
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":supplierProductId", $supplierProductId);
            $stmt->execute();

            echo json_encode([
                'status' => 'success',
                'message' => 'Supplier product deleted successfully',
                'data' => [
                    'supplier_product_id' => $supplierProductId
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Search supplier products with current prices
    function searchSupplierProducts($json) {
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
            $sql = "SELECT sp.*, 
                           (SELECT unit_cost FROM supplier_product_prices 
                            WHERE supplier_product_id = sp.supplier_product_id 
                            ORDER BY created_at DESC LIMIT 1) as current_unit_cost,
                           s.supplier_name, p.product_name 
                    FROM supplier_products sp
                    JOIN suppliers s ON sp.supplier_id = s.supplier_id
                    JOIN products p ON sp.product_id = p.product_id
                    WHERE s.supplier_name LIKE :searchTerm 
                    OR p.product_name LIKE :searchTerm
                    OR p.product_code LIKE :searchTerm
                    ORDER BY s.supplier_name, p.product_name
                    LIMIT 20";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":searchTerm", $searchTerm);
            $stmt->execute();
            $rs = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Supplier products search completed',
                'data' => $rs
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get supplier products with details and current prices
    function getSupplierProductsWithDetails($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['supplier_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: supplier_id'
                ]);
                return;
            }

            $supplier_id = $json['supplier_id'];
            $isActive = isset($json['is_active']) ? (bool)$json['is_active'] : true;

            $sql = "SELECT 
                        sp.supplier_product_id,
                        (SELECT unit_cost FROM supplier_product_prices 
                         WHERE supplier_product_id = sp.supplier_product_id 
                         ORDER BY created_at DESC LIMIT 1) as unit_cost,
                        sp.is_active as supplier_product_active,
                        sp.created_at as association_created_at,
                        sp.updated_at as association_updated_at,
                        
                        p.product_id,
                        p.product_name,
                        p.barcode,
                        p.selling_price,
                        p.description,
                        p.min_stock_level,
                        p.max_stock_level,
                        p.is_active as product_active,
                        p.created_at as product_created_at,
                        p.updated_at as product_updated_at,
                        
                        c.category_id,
                        c.category_name,
                        c.description as category_description,
                        
                        b.brand_id,
                        b.brand_name,
                        
                        u.unit_id,
                        u.unit_name,
                        
                        COALESCE(ls.stock_quantity, 0) as warehouse_stock,
                        COALESCE(ls.unit_price, 0) as warehouse_unit_price,
                        COALESCE(ls.total_price, 0) as warehouse_total_value
                        
                    FROM supplier_products sp
                    INNER JOIN products p ON sp.product_id = p.product_id
                    INNER JOIN categories c ON p.category_id = c.category_id
                    INNER JOIN brands b ON p.brand_id = b.brand_id
                    INNER JOIN units u ON p.unit_id = u.unit_id
                    INNER JOIN suppliers s ON sp.supplier_id = s.supplier_id
                    LEFT JOIN location_stock ls ON p.product_id = ls.product_id 
                        AND ls.location_id IN (
                            SELECT location_id 
                            FROM locations 
                            WHERE location_type = 'Warehouse' 
                            AND is_main_location = TRUE
                            AND is_active = TRUE
                        )
                    WHERE sp.supplier_id = :supplier_id
                    AND sp.is_active = :isActive
                    ORDER BY p.product_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":supplier_id", $supplier_id);
            $stmt->bindValue(":isActive", $isActive, PDO::PARAM_BOOL);
            $stmt->execute();
            $products = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Calculate required quantity for each product to reach max stock level
            foreach ($products as &$product) {
                $currentStock = (int)$product['warehouse_stock'];
                $maxStockLevel = (int)$product['max_stock_level'];
                
                // Calculate quantity needed to reach max stock level
                $quantityNeeded = max(0, $maxStockLevel - $currentStock);
                
                // Add the calculated field to the product
                $product['quantity_to_max'] = $quantityNeeded;
            }

            if (count($products) > 0) {
                echo json_encode([
                    'status' => 'success',
                    'message' => 'Supplier products with details and warehouse stock retrieved successfully',
                    'data' => $products,
                    'count' => count($products)
                ]);
            } else {
                echo json_encode([
                    'status' => 'success',
                    'message' => 'No products found for this supplier',
                    'data' => [],
                    'count' => 0
                ]);
            }
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // NEW METHOD: Get price history for a supplier product
    function getPriceHistory($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['supplier_product_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: supplier_product_id'
                ]);
                return;
            }

            $sql = "SELECT spp.*, sp.supplier_id, sp.product_id,
                           s.supplier_name, p.product_name
                    FROM supplier_product_prices spp
                    JOIN supplier_products sp ON spp.supplier_product_id = sp.supplier_product_id
                    JOIN suppliers s ON sp.supplier_id = s.supplier_id
                    JOIN products p ON sp.product_id = p.product_id
                    WHERE spp.supplier_product_id = :supplierProductId
                    ORDER BY spp.created_at DESC";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":supplierProductId", $json['supplier_product_id']);
            $stmt->execute();
            $priceHistory = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Price history retrieved successfully',
                'data' => $priceHistory
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // NEW METHOD: Update only price (without affecting other supplier product details)
    function updatePriceOnly($data) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            if (empty($data['supplier_product_id'])) {
                throw new Exception("Supplier Product ID is required");
            }

            if (!isset($data['unit_cost']) || $data['unit_cost'] === '') {
                throw new Exception("Unit cost is required");
            }

            $unitCost = (float)$data['unit_cost'];
            if ($unitCost <= 0) {
                throw new Exception("Unit cost must be greater than 0");
            }

            $supplierProductId = $data['supplier_product_id'];
            $priceId = $this->generateUuid();

            // Insert new price record
            $priceSql = "INSERT INTO supplier_product_prices(
                            supplier_price_id, supplier_product_id, unit_cost
                         ) VALUES(
                            :priceId, :supplierProductId, :unitCost
                         )";
            
            $priceStmt = $conn->prepare($priceSql);
            $priceStmt->bindValue(":priceId", $priceId);
            $priceStmt->bindValue(":supplierProductId", $supplierProductId);
            $priceStmt->bindValue(":unitCost", $unitCost, PDO::PARAM_STR);
            
            if (!$priceStmt->execute()) {
                throw new Exception("Failed to update supplier product price");
            }
            
            $conn->commit();
            
            return json_encode([
                'status' => 'success',
                'message' => 'Supplier product price updated successfully',
                'data' => [
                    'supplier_product_id' => $supplierProductId,
                    'unit_cost' => $unitCost,
                    'supplier_price_id' => $priceId
                ]
            ]);
            
        } catch (Exception $e) {
            $conn->rollBack();
            return json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }

    function getSuppliersWithProducts() {
          include "connection-pdo.php";

        try {
            $sql = "SELECT s.*, COUNT(sp.product_id) as product_count
                    FROM suppliers s
                    INNER JOIN supplier_products sp ON s.supplier_id = sp.supplier_id
                    WHERE s.is_active = 1 AND sp.is_active = 1
                    GROUP BY s.supplier_id
                    HAVING product_count > 0
                    ORDER BY s.supplier_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute();
            $suppliers = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Suppliers with products retrieved successfully',
                'data' => $suppliers,
                'count' => count($suppliers)
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    function bulkInsertSupplierProducts($data) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            if (empty($data['supplier_id'])) {
                throw new Exception("Supplier ID is required");
            }
            
            if (empty($data['product_ids']) || !is_array($data['product_ids'])) {
                throw new Exception("Product IDs array is required");
            }

            $supplierId = $data['supplier_id'];
            $productIds = $data['product_ids'];
            $defaultUnitCost = isset($data['unit_cost']) ? (float)$data['unit_cost'] : 0;
            
            $successCount = 0;
            $failedCount = 0;
            $duplicateCount = 0;
            $results = [];

            foreach ($productIds as $productId) {
                try {
                    // Generate UUID
                    $supplierProductId = $this->generateUuid();

                    // Check if this supplier-product combination already exists
                    $checkSql = "SELECT COUNT(*) as count FROM supplier_products 
                                WHERE supplier_id = :supplierId AND product_id = :productId";
                    $checkStmt = $conn->prepare($checkSql);
                    $checkStmt->bindValue(":supplierId", $supplierId);
                    $checkStmt->bindValue(":productId", $productId);
                    $checkStmt->execute();
                    $result = $checkStmt->fetch(PDO::FETCH_ASSOC);
                    
                    if ($result['count'] > 0) {
                        $duplicateCount++;
                        $results[] = [
                            'product_id' => $productId,
                            'status' => 'duplicate',
                            'message' => 'Already associated'
                        ];
                        continue;
                    }

                    // Insert supplier product
                    $sql = "INSERT INTO supplier_products(
                                supplier_product_id, supplier_id, product_id, unit_cost, is_active
                            ) VALUES(
                                :supplierProductId, :supplierId, :productId, :unitCost, 1
                            )";
                    
                    $stmt = $conn->prepare($sql);
                    $stmt->bindValue(":supplierProductId", $supplierProductId);
                    $stmt->bindValue(":supplierId", $supplierId);
                    $stmt->bindValue(":productId", $productId);
                    $stmt->bindValue(":unitCost", $defaultUnitCost, PDO::PARAM_STR);
                    
                    if ($stmt->execute()) {
                        $successCount++;
                        $results[] = [
                            'product_id' => $productId,
                            'supplier_product_id' => $supplierProductId,
                            'unit_cost' => $defaultUnitCost,
                            'status' => 'success',
                            'message' => 'Created successfully'
                        ];
                    } else {
                        $failedCount++;
                        $results[] = [
                            'product_id' => $productId,
                            'status' => 'error',
                            'message' => 'Failed to create association'
                        ];
                    }
                    
                } catch (Exception $e) {
                    $failedCount++;
                    $results[] = [
                        'product_id' => $productId,
                        'status' => 'error',
                        'message' => $e->getMessage()
                    ];
                }
            }
            
            $conn->commit();
            
            return json_encode([
                'status' => 'success',
                'message' => "Bulk operation completed. Success: $successCount, Failed: $failedCount, Duplicates: $duplicateCount",
                'summary' => [
                    'total_processed' => count($productIds),
                    'successful' => $successCount,
                    'failed' => $failedCount,
                    'duplicates' => $duplicateCount
                ],
                'details' => $results
            ]);
            
        } catch (Exception $e) {
            $conn->rollBack();
            return json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }

    // Get brands associated with a supplier
    function getBrandsBySupplier($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['supplier_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: supplier_id'
                ]);
                return;
            }

            $sql = "SELECT DISTINCT b.brand_id, b.brand_name, 
                        COUNT(sp.product_id) as product_count
                    FROM brands b
                    JOIN products p ON b.brand_id = p.brand_id
                    JOIN supplier_products sp ON p.product_id = sp.product_id
                    WHERE sp.supplier_id = :supplierId
                    AND b.is_active = 1
                    AND p.is_active = 1
                    AND sp.is_active = 1
                    GROUP BY b.brand_id, b.brand_name
                    ORDER BY b.brand_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":supplierId", $json['supplier_id']);
            $stmt->execute();
            $brands = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Supplier brands retrieved successfully',
                'data' => $brands
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get only supplier details that have supplier products
    function getSuppliersWithActiveProducts() {
        include "connection-pdo.php";

        try {
            $sql = "SELECT DISTINCT s.*
                    FROM suppliers s
                    INNER JOIN supplier_products sp ON s.supplier_id = sp.supplier_id
                    WHERE s.is_active = 1 
                    AND sp.is_active = 1
                    ORDER BY s.supplier_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute();
            $suppliers = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Suppliers with active products retrieved successfully',
                'data' => $suppliers,
                'count' => count($suppliers)
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Check if supplier already has all products of a brand
    function checkBrandCompleteAssociation($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            if(empty($data['supplier_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: supplier_id'
                ]);
                return;
            }
            
            if(empty($data['brand_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: brand_id'
                ]);
                return;
            }

            $supplierId = $data['supplier_id'];
            $brandId = $data['brand_id'];

            // Get total products for this brand
            $brandProductsSql = "SELECT COUNT(*) as total_products 
                                FROM products 
                                WHERE brand_id = :brandId 
                                AND is_active = 1";
            $brandStmt = $conn->prepare($brandProductsSql);
            $brandStmt->bindValue(":brandId", $brandId);
            $brandStmt->execute();
            $brandResult = $brandStmt->fetch(PDO::FETCH_ASSOC);
            $totalProducts = $brandResult['total_products'];

            // Get products already associated with this supplier for this brand
            $associatedProductsSql = "SELECT COUNT(*) as associated_products 
                                    FROM supplier_products sp
                                    JOIN products p ON sp.product_id = p.product_id
                                    WHERE sp.supplier_id = :supplierId 
                                    AND p.brand_id = :brandId
                                    AND sp.is_active = 1
                                    AND p.is_active = 1";
            $associatedStmt = $conn->prepare($associatedProductsSql);
            $associatedStmt->bindValue(":supplierId", $supplierId);
            $associatedStmt->bindValue(":brandId", $brandId);
            $associatedStmt->execute();
            $associatedResult = $associatedStmt->fetch(PDO::FETCH_ASSOC);
            $associatedProducts = $associatedResult['associated_products'];

            $isComplete = ($totalProducts > 0) && ($associatedProducts == $totalProducts);

            echo json_encode([
                'status' => 'success',
                'message' => 'Brand association check completed',
                'data' => [
                    'brand_id' => $brandId,
                    'supplier_id' => $supplierId,
                    'total_products' => $totalProducts,
                    'associated_products' => $associatedProducts,
                    'is_complete_association' => $isComplete
                ]
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get available brands for supplier (excluding completely associated ones)
    function getAvailableBrandsForSupplier($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            if(empty($data['supplier_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: supplier_id'
                ]);
                return;
            }

            $supplierId = $data['supplier_id'];

            $sql = "SELECT b.brand_id, b.brand_name,
                    (SELECT COUNT(*) FROM products p WHERE p.brand_id = b.brand_id AND p.is_active = 1) as total_products,
                    (SELECT COUNT(*) FROM supplier_products sp 
                    JOIN products p ON sp.product_id = p.product_id 
                    WHERE sp.supplier_id = :supplierId 
                    AND p.brand_id = b.brand_id 
                    AND sp.is_active = 1 
                    AND p.is_active = 1) as associated_products
                    FROM brands b
                    WHERE b.is_active = 1
                    HAVING total_products > 0 AND (associated_products < total_products OR associated_products IS NULL)
                    ORDER BY b.brand_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":supplierId", $supplierId);
            $stmt->execute();
            $brands = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Available brands retrieved successfully',
                'data' => $brands
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
}

// Handle request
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

$supplierProduct = new SupplierProduct();

if ($operation === "insertSupplierProduct") {
    echo $supplierProduct->insertSupplierProduct($data);
} elseif ($operation === "updateSupplierProduct") {
    echo $supplierProduct->updateSupplierProduct($data);
} else {
    // Handle other operations
    switch($operation) {
        case "getAllSupplierProducts":
            $supplierProduct->getAllSupplierProducts();
            break;
        case "getActiveSupplierProducts":
            $supplierProduct->getActiveSupplierProducts();
            break;
        case "getProductsBySupplier":
            $supplierProduct->getProductsBySupplier($json);
            break;
        case "getSupplierProductsWithDetails":
            $supplierProduct->getSupplierProductsWithDetails($json);
            break;
        case "getSuppliersByProduct":
            $supplierProduct->getSuppliersByProduct($json);
            break;
        case "deleteSupplierProduct":
            $supplierProduct->deleteSupplierProduct($json);
            break;
        case "searchSupplierProducts":
            $supplierProduct->searchSupplierProducts($json);
            break;
        case "getSuppliersWithProducts":
            $supplierProduct->getSuppliersWithProducts();
            break;
        case "getBrandsBySupplier":
            $supplierProduct->getBrandsBySupplier($json);
            break;
        case "getSuppliersWithActiveProducts":
            $supplierProduct->getSuppliersWithActiveProducts();
            break;
        case "checkBrandCompleteAssociation":
            $supplierProduct->checkBrandCompleteAssociation($json);
            break;
        case "getAvailableBrandsForSupplier":
            $supplierProduct->getAvailableBrandsForSupplier($json);
            break;
        default:
            echo json_encode([
                'status' => 'error',
                'message' => 'Invalid operation'
            ]);
    }
}
?>