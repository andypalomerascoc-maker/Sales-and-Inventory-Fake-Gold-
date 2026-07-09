<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

// Handle OPTIONS request for CORS preflight
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

class AutoStoreTransfer {
    private $conn;
    
    public function __construct() {
        include "connection-pdo.php";
        $this->conn = $conn;
    }
    
    // Main function to check ROP for stores and create auto transfers
    function checkStoreROPAndCreateTransfers($json) {
        try {
            $this->conn->beginTransaction();
            
            $trigger_type = $json['trigger_type'] ?? 'manual';
            $force_check = $json['force_check'] ?? false;
            
            // Get main warehouse
            $main_warehouse = $this->getMainWarehouse();
            if (!$main_warehouse) {
                throw new Exception('No main warehouse found');
            }
            
            // Get sub warehouses
            $sub_warehouses = $this->getSubWarehouses();
            
            // Get all stores
            $stores = $this->getAllStores();
            if (empty($stores)) {
                throw new Exception('No stores found');
            }
            
            $transfer_summary = [];
            $total_transfers_created = 0;
            
            // Process each store
            foreach ($stores as $store) {
                $products_needing_restock = $this->getStoreProductsNeedingRestock($store['location_id']);
                
                if (!empty($products_needing_restock)) {
                    // Try to fulfill from sub warehouses first, then main warehouse
                    $transfer_plan = $this->createStoreTransferPlan(
                        $products_needing_restock, 
                        $sub_warehouses, 
                        $main_warehouse
                    );
                    
                    // Create transfers based on the plan
                    foreach ($transfer_plan as $source_location_id => $items) {
                        if (!empty($items)) {
                            // Validate items before creating transfer
                            $validated_items = $this->validateAndDeduplicateTransferItems($items);
                            
                            if (!empty($validated_items)) {
                                $transfer_id = $this->createAutoStoreTransfer(
                                    $source_location_id,
                                    $store['location_id'],
                                    $validated_items,
                                    $trigger_type
                                );
                                
                                if ($transfer_id) {
                                    $source_location_name = $this->getLocationName($source_location_id);
                                    $total_transfer_value = array_sum(array_column($validated_items, 'total_price'));
                                    
                                    $transfer_summary[] = [
                                        'transfer_id' => $transfer_id,
                                        'from_location' => $source_location_name,
                                        'to_location' => $store['location_name'],
                                        'items_count' => count($validated_items),
                                        'original_items_count' => count($items),
                                        'total_value' => $total_transfer_value,
                                        'items' => $validated_items
                                    ];
                                    $total_transfers_created++;
                                }
                            }
                        }
                    }
                }
            }
            
            $this->conn->commit();
            
            echo json_encode([
                'status' => 'success',
                'message' => "Auto store transfer check completed. {$total_transfers_created} transfers created.",
                'data' => [
                    'trigger_type' => $trigger_type,
                    'main_warehouse' => $main_warehouse,
                    'sub_warehouses' => $sub_warehouses,
                    'total_transfers_created' => $total_transfers_created,
                    'transfers' => $transfer_summary,
                    'timestamp' => date('Y-m-d H:i:s')
                ]
            ]);
            
        } catch (Exception $e) {
            if ($this->conn->inTransaction()) {
                $this->conn->rollback();
            }
            echo json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }
    
    // Validate and deduplicate transfer items to prevent duplicate product_ids
    private function validateAndDeduplicateTransferItems($items) {
        $validated_items = [];
        $product_map = [];
        
        foreach ($items as $item) {
            // Validate required fields
            if (empty($item['product_id']) || empty($item['transfer_quantity']) || $item['transfer_quantity'] <= 0) {
                continue; // Skip invalid items
            }
            
            $product_id = $item['product_id'];
            
            if (isset($product_map[$product_id])) {
                // Product already exists - combine quantities and use higher unit price
                $existing_item = &$product_map[$product_id];
                $existing_item['transfer_quantity'] += $item['transfer_quantity'];
                
                // Use the higher unit price (or latest price if they're equal)
                if ($item['unit_price'] >= $existing_item['unit_price']) {
                    $existing_item['unit_price'] = $item['unit_price'];
                }
                
                // Recalculate total price
                $existing_item['total_price'] = $existing_item['transfer_quantity'] * $existing_item['unit_price'];
                
                // Update other fields with latest values
                $existing_item['source_available_stock'] = max($existing_item['source_available_stock'], $item['source_available_stock']);
                $existing_item['needed_quantity'] = max($existing_item['needed_quantity'], $item['needed_quantity']);
                
            } else {
                // New product - add to map
                $product_map[$product_id] = [
                    'product_id' => $item['product_id'],
                    'product_name' => $item['product_name'],
                    'current_store_stock' => $item['current_store_stock'] ?? 0,
                    'min_stock_level' => $item['min_stock_level'] ?? 0,
                    'needed_quantity' => $item['needed_quantity'] ?? $item['transfer_quantity'],
                    'source_available_stock' => $item['source_available_stock'] ?? $item['transfer_quantity'],
                    'transfer_quantity' => (int)$item['transfer_quantity'],
                    'unit_price' => (float)$item['unit_price'],
                    'total_price' => (float)($item['transfer_quantity'] * $item['unit_price']),
                    'stock_status' => $item['stock_status'] ?? 'unknown',
                    'source_type' => $item['source_type'] ?? 'unknown',
                    'source_name' => $item['source_name'] ?? 'Unknown'
                ];
            }
        }
        
        // Convert map back to indexed array
        return array_values($product_map);
    }
    
    // Get main warehouse location
    private function getMainWarehouse() {
        $sql = "SELECT location_id, location_name 
                FROM locations 
                WHERE location_type = 'Warehouse' 
                  AND is_main_location = TRUE 
                  AND is_active = TRUE 
                LIMIT 1";
        
        $stmt = $this->conn->prepare($sql);
        $stmt->execute();
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }
    
    // Get sub warehouses (warehouses that are not main)
    private function getSubWarehouses() {
        $sql = "SELECT location_id, location_name 
                FROM locations 
                WHERE location_type = 'Warehouse' 
                  AND (is_main_location = FALSE OR is_main_location IS NULL) 
                  AND is_active = TRUE";
        
        $stmt = $this->conn->prepare($sql);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
    
    // Get all active stores
    private function getAllStores() {
        $sql = "SELECT location_id, location_name 
                FROM locations 
                WHERE location_type = 'Store' 
                  AND is_active = TRUE";
        
        $stmt = $this->conn->prepare($sql);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
    
    // Check products that need restocking in stores (no duplicates by design)
    private function getStoreProductsNeedingRestock($store_id) {
        $sql = "SELECT DISTINCT
                    p.product_id,
                    p.product_name,
                    p.min_stock_level,
                    p.max_stock_level,
                    COALESCE(store_stock.stock_quantity, 0) as current_stock,
                    GREATEST(0, p.max_stock_level - COALESCE(store_stock.stock_quantity, 0)) as needed_quantity,
                    CASE 
                        WHEN COALESCE(store_stock.stock_quantity, 0) = 0 THEN 'out_of_stock'
                        WHEN COALESCE(store_stock.stock_quantity, 0) < p.min_stock_level THEN 'low_stock'
                        ELSE 'adequate'
                    END as stock_status
                FROM products p
                LEFT JOIN location_stock store_stock ON p.product_id = store_stock.product_id 
                  AND store_stock.location_id = :store_id
                WHERE p.is_active = TRUE 
                  AND COALESCE(store_stock.stock_quantity, 0) < p.min_stock_level
                ORDER BY p.product_name";
        
        $stmt = $this->conn->prepare($sql);
        $stmt->bindParam(':store_id', $store_id);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
    
    // Create transfer plan: prioritize sub warehouses first, then main warehouse
    private function createStoreTransferPlan($products_needing_restock, $sub_warehouses, $main_warehouse) {
        $transfer_plan = [];
        
        foreach ($products_needing_restock as $product) {
            $remaining_needed = min($product['needed_quantity'], 2000); // Max 2000 per product
            
            // First, check sub warehouses
            foreach ($sub_warehouses as $sub_warehouse) {
                if ($remaining_needed <= 0) break;
                
                $available_stock_info = $this->getLocationStockInfo(
                    $sub_warehouse['location_id'], 
                    $product['product_id']
                );
                
                if ($available_stock_info && $available_stock_info['stock_quantity'] > 0) {
                    $transfer_qty = min($remaining_needed, $available_stock_info['stock_quantity']);
                    
                    if ($transfer_qty > 0) {
                        if (!isset($transfer_plan[$sub_warehouse['location_id']])) {
                            $transfer_plan[$sub_warehouse['location_id']] = [];
                        }
                        
                        $transfer_plan[$sub_warehouse['location_id']][] = [
                            'product_id' => $product['product_id'],
                            'product_name' => $product['product_name'],
                            'current_store_stock' => $product['current_stock'],
                            'min_stock_level' => $product['min_stock_level'],
                            'needed_quantity' => $product['needed_quantity'],
                            'source_available_stock' => $available_stock_info['stock_quantity'],
                            'transfer_quantity' => $transfer_qty,
                            'unit_price' => $available_stock_info['unit_price'],
                            'total_price' => $transfer_qty * $available_stock_info['unit_price'],
                            'stock_status' => $product['stock_status'],
                            'source_type' => 'sub_warehouse',
                            'source_name' => $sub_warehouse['location_name']
                        ];
                        
                        $remaining_needed -= $transfer_qty;
                    }
                }
            }
            
            // If still need more stock, check main warehouse
            if ($remaining_needed > 0) {
                $main_stock_info = $this->getLocationStockInfo(
                    $main_warehouse['location_id'], 
                    $product['product_id']
                );
                
                if ($main_stock_info && $main_stock_info['stock_quantity'] > 0) {
                    $transfer_qty = min($remaining_needed, $main_stock_info['stock_quantity']);
                    
                    if ($transfer_qty > 0) {
                        if (!isset($transfer_plan[$main_warehouse['location_id']])) {
                            $transfer_plan[$main_warehouse['location_id']] = [];
                        }
                        
                        $transfer_plan[$main_warehouse['location_id']][] = [
                            'product_id' => $product['product_id'],
                            'product_name' => $product['product_name'],
                            'current_store_stock' => $product['current_stock'],
                            'min_stock_level' => $product['min_stock_level'],
                            'needed_quantity' => $product['needed_quantity'],
                            'source_available_stock' => $main_stock_info['stock_quantity'],
                            'transfer_quantity' => $transfer_qty,
                            'unit_price' => $main_stock_info['unit_price'],
                            'total_price' => $transfer_qty * $main_stock_info['unit_price'],
                            'stock_status' => $product['stock_status'],
                            'source_type' => 'main_warehouse',
                            'source_name' => $main_warehouse['location_name']
                        ];
                    }
                }
            }
        }
        
        return $transfer_plan;
    }
    
    // Get stock information for a specific location and product
    private function getLocationStockInfo($location_id, $product_id) {
        $sql = "SELECT stock_quantity, unit_price 
                FROM location_stock 
                WHERE location_id = :location_id 
                  AND product_id = :product_id";
        
        $stmt = $this->conn->prepare($sql);
        $stmt->execute([
            ':location_id' => $location_id,
            ':product_id' => $product_id
        ]);
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }
    
    // Get location name by ID
    private function getLocationName($location_id) {
        $sql = "SELECT location_name FROM locations WHERE location_id = :location_id";
        $stmt = $this->conn->prepare($sql);
        $stmt->execute([':location_id' => $location_id]);
        $result = $stmt->fetch(PDO::FETCH_ASSOC);
        return $result ? $result['location_name'] : 'Unknown Location';
    }
    
    // Create auto transfer with items (simplified without status)
    private function createAutoStoreTransfer($from_location_id, $to_location_id, $transfer_items, $trigger_type) {
        try {
            // Final validation - ensure no duplicates in the items being processed
            $unique_products = [];
            $final_items = [];
            
            foreach ($transfer_items as $item) {
                if (isset($unique_products[$item['product_id']])) {
                    throw new Exception("Duplicate product detected in transfer items: " . $item['product_id']);
                }
                
                $unique_products[$item['product_id']] = true;
                $final_items[] = $item;
            }
            
            $transfer_id = $this->generateUUID();
            
            // Create transfer header (without status field)
            $sql = "INSERT INTO stock_transfer (
                        transfer_id, 
                        from_location_id, 
                        to_location_id
                    ) VALUES (
                        :transfer_id, 
                        :from_location_id, 
                        :to_location_id
                    )";
            
            $stmt = $this->conn->prepare($sql);
            $stmt->execute([
                ':transfer_id' => $transfer_id,
                ':from_location_id' => $from_location_id,
                ':to_location_id' => $to_location_id
            ]);
            
            // Create transfer items (each product only once)
            foreach ($final_items as $item) {
                $transfer_item_id = $this->generateUUID();
                
                $sql = "INSERT INTO stock_transfer_items (
                            transfer_item_id,
                            transfer_id,
                            product_id,
                            transfer_quantity,
                            unit_price
                        ) VALUES (
                            :transfer_item_id,
                            :transfer_id,
                            :product_id,
                            :transfer_quantity,
                            :unit_price
                        )";
                
                $stmt = $this->conn->prepare($sql);
                $stmt->execute([
                    ':transfer_item_id' => $transfer_item_id,
                    ':transfer_id' => $transfer_id,
                    ':product_id' => $item['product_id'],
                    ':transfer_quantity' => $item['transfer_quantity'],
                    ':unit_price' => $item['unit_price']
                ]);
            }
            
            // Always process the transfer immediately since there's no status field
            $this->processStoreTransfer($transfer_id, $from_location_id, $to_location_id, $final_items);
            
            return $transfer_id;
            
        } catch (Exception $e) {
            throw new Exception("Failed to create auto store transfer: " . $e->getMessage());
        }
    }
    
    // Process/Complete the store transfer (move stock)
    private function processStoreTransfer($transfer_id, $from_location_id, $to_location_id, $transfer_items) {
        try {
            foreach ($transfer_items as $item) {
                // Verify no duplicate processing by checking current stock levels
                $current_from_stock = $this->getLocationStockInfo($from_location_id, $item['product_id']);
                
                if (!$current_from_stock || $current_from_stock['stock_quantity'] < $item['transfer_quantity']) {
                    throw new Exception("Insufficient stock for product ID: " . $item['product_id'] . 
                                      " (Available: " . ($current_from_stock['stock_quantity'] ?? 0) . 
                                      ", Required: " . $item['transfer_quantity'] . ")");
                }
                
                // Deduct from source location (sub warehouse or main warehouse)
                $sql = "UPDATE location_stock 
                        SET stock_quantity = stock_quantity - :transfer_quantity,
                            last_updated = CURRENT_TIMESTAMP
                        WHERE location_id = :from_location_id 
                          AND product_id = :product_id
                          AND stock_quantity >= :transfer_quantity";
                
                $stmt = $this->conn->prepare($sql);
                $stmt->execute([
                    ':transfer_quantity' => $item['transfer_quantity'],
                    ':from_location_id' => $from_location_id,
                    ':product_id' => $item['product_id']
                ]);
                
                if ($stmt->rowCount() == 0) {
                    throw new Exception("Failed to deduct stock for product ID: " . $item['product_id']);
                }
                
                // Add to destination store
                $sql = "INSERT INTO location_stock (stock_id, location_id, product_id, stock_quantity, unit_price) 
                        VALUES (:stock_id, :location_id, :product_id, :quantity, :unit_price)
                        ON DUPLICATE KEY UPDATE 
                        stock_quantity = stock_quantity + VALUES(stock_quantity),
                        unit_price = VALUES(unit_price),
                        last_updated = CURRENT_TIMESTAMP";
                
                $stmt = $this->conn->prepare($sql);
                $stmt->execute([
                    ':stock_id' => $this->generateUUID(),
                    ':location_id' => $to_location_id,
                    ':product_id' => $item['product_id'],
                    ':quantity' => $item['transfer_quantity'],
                    ':unit_price' => $item['unit_price']
                ]);
            }
            
        } catch (Exception $e) {
            throw new Exception("Failed to process store transfer: " . $e->getMessage());
        }
    }
    
    // Get store transfer history
    function getStoreTransferHistory($json) {
        try {
            $filters = [];
            $params = [];
            
            if (!empty($json['from_date'])) {
                $filters[] = "st.created_at >= :from_date";
                $params[':from_date'] = $json['from_date'];
            }
            
            if (!empty($json['to_date'])) {
                $filters[] = "st.created_at <= :to_date";
                $params[':to_date'] = $json['to_date'] . ' 23:59:59';
            }
            
            if (!empty($json['store_id'])) {
                $filters[] = "st.to_location_id = :store_id";
                $params[':store_id'] = $json['store_id'];
            }
            
            // Only show transfers TO stores
            $filters[] = "to_loc.location_type = 'Store'";
            
            $whereClause = !empty($filters) ? "WHERE " . implode(" AND ", $filters) : "WHERE to_loc.location_type = 'Store'";
            
            // Removed status field from SELECT
            $sql = "SELECT 
                        st.transfer_id,
                        st.created_at,
                        st.updated_at,
                        from_loc.location_name as from_location,
                        from_loc.location_type as from_location_type,
                        to_loc.location_name as to_location,
                        to_loc.location_type as to_location_type,
                        COUNT(sti.transfer_item_id) as items_count,
                        SUM(sti.total_price) as total_value
                    FROM stock_transfer st
                    LEFT JOIN locations from_loc ON st.from_location_id = from_loc.location_id
                    LEFT JOIN locations to_loc ON st.to_location_id = to_loc.location_id
                    LEFT JOIN stock_transfer_items sti ON st.transfer_id = sti.transfer_id
                    $whereClause
                    GROUP BY st.transfer_id
                    ORDER BY st.created_at DESC";
            
            $stmt = $this->conn->prepare($sql);
            $stmt->execute($params);
            $transfers = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Store transfer history retrieved successfully',
                'data' => $transfers
            ]);
            
        } catch (Exception $e) {
            echo json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }
    
    // Get store stock levels summary
    function getStoreStockLevelsSummary($json) {
        try {
            $location_filter = "";
            $params = [];
            
            if (!empty($json['store_id'])) {
                $location_filter = "AND l.location_id = :store_id";
                $params[':store_id'] = $json['store_id'];
            }
            
            $sql = "SELECT 
                        l.location_id,
                        l.location_name,
                        l.location_type,
                        COUNT(CASE WHEN COALESCE(ls.stock_quantity, 0) = 0 THEN 1 END) as out_of_stock_count,
                        COUNT(CASE WHEN COALESCE(ls.stock_quantity, 0) < p.min_stock_level AND COALESCE(ls.stock_quantity, 0) > 0 THEN 1 END) as low_stock_count,
                        COUNT(CASE WHEN COALESCE(ls.stock_quantity, 0) >= p.min_stock_level THEN 1 END) as adequate_stock_count,
                        SUM(COALESCE(ls.stock_quantity, 0)) as total_stock_quantity,
                        SUM(COALESCE(ls.total_price, 0)) as total_stock_value
                    FROM locations l
                    LEFT JOIN location_stock ls ON l.location_id = ls.location_id
                    LEFT JOIN products p ON ls.product_id = p.product_id AND p.is_active = TRUE
                    WHERE l.is_active = TRUE 
                      AND l.location_type = 'Store'
                      $location_filter
                    GROUP BY l.location_id
                    ORDER BY l.location_name";
            
            $stmt = $this->conn->prepare($sql);
            $stmt->execute($params);
            $summary = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Store stock levels summary retrieved successfully',
                'data' => $summary
            ]);
            
        } catch (Exception $e) {
            echo json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }
    
    // Generate UUID
    private function generateUUID() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }
}

// Initialize the class and handle requests
$autoStoreTransfer = new AutoStoreTransfer();
$operation = '';
$data = [];

$operation = $_GET['operation'] ?? ($_POST['operation'] ?? '');

if ($_SERVER['REQUEST_METHOD'] == 'GET') {
    $json = $_GET['json'] ?? '{}';
    $data = json_decode($json, true) ?: [];
} else {
    $input = file_get_contents('php://input');
    $data = json_decode($input, true) ?: [];
    
    if (empty($data) && $_SERVER['REQUEST_METHOD'] == 'POST') {
        $data = $_POST;
    }
}

switch($operation) {
    case "checkStoreROPAndCreateTransfers":
        $autoStoreTransfer->checkStoreROPAndCreateTransfers($data);
        break;
    case "getStoreTransferHistory":
        $autoStoreTransfer->getStoreTransferHistory($data);
        break;
    case "getStoreStockLevelsSummary":
        $autoStoreTransfer->getStoreStockLevelsSummary($data);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation',
            'available_operations' => [
                'checkStoreROPAndCreateTransfers - Main auto transfer function for stores',
                'getStoreTransferHistory - Get store transfer history with filters',
                'getStoreStockLevelsSummary - Get store stock levels summary'
            ],
            'usage_example' => 'storeStockTransfer.php?operation=checkStoreROPAndCreateTransfers&json={"trigger_type":"auto_monitor","force_check":true}'
        ]);
}
?>