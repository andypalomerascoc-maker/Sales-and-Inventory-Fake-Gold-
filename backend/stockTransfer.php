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

class AutoStockTransfer {
    private $conn;
    
    public function __construct() {
        include "connection-pdo.php";
        $this->conn = $conn;
    }
    
    // Main function to check ROP and create auto transfers
    function checkROPAndCreateTransfers($json) {
        try {
            $this->conn->beginTransaction();
            
            $trigger_type = $json['trigger_type'] ?? 'manual';
            $force_check = $json['force_check'] ?? false;
            
            // Get main warehouse
            $main_warehouse = $this->getMainWarehouse();
            if (!$main_warehouse) {
                throw new Exception('No main warehouse found');
            }
            
            // Get all sub warehouses
            $sub_warehouses = $this->getSubWarehouses();
            if (empty($sub_warehouses)) {
                throw new Exception('No sub warehouses found');
            }
            
            $transfer_summary = [];
            $total_transfers_created = 0;
            
            // Process each sub warehouse
            foreach ($sub_warehouses as $sub_warehouse) {
                $products_needing_restock = $this->getProductsNeedingRestock($sub_warehouse['location_id'], $main_warehouse['location_id']);
                
                if (!empty($products_needing_restock)) {
                    $transfer_items = [];
                    $total_transfer_value = 0;
                    
                    foreach ($products_needing_restock as $product) {
                        // Use the main warehouse stock info already fetched in the query
                        $available_stock = $product['main_available_stock'];
                        $unit_price = $product['main_unit_price'];
                        
                        if ($available_stock > 0 && $unit_price > 0) {
                            // Calculate transfer quantity (max 2000 per product as requested)
                            $needed_qty = min($product['needed_quantity'], 2000);
                            $transfer_qty = min($needed_qty, $available_stock);
                            
                            if ($transfer_qty > 0) {
                                $transfer_items[] = [
                                    'product_id' => $product['product_id'],
                                    'product_name' => $product['product_name'],
                                    'current_stock' => $product['current_stock'],
                                    'min_stock_level' => $product['min_stock_level'],
                                    'needed_quantity' => $product['needed_quantity'],
                                    'main_available_stock' => $available_stock,
                                    'transfer_quantity' => $transfer_qty,
                                    'unit_price' => $unit_price,
                                    'total_price' => $transfer_qty * $unit_price,
                                    'stock_status' => $product['stock_status']
                                ];
                                
                                $total_transfer_value += $transfer_qty * $unit_price;
                            }
                        }
                    }
                    
                    // Create transfer if there are items to transfer
                    if (!empty($transfer_items)) {
                        $transfer_id = $this->createAutoTransfer(
                            $main_warehouse['location_id'], 
                            $sub_warehouse['location_id'], 
                            $transfer_items,
                            $trigger_type
                        );
                        
                        if ($transfer_id) {
                            $transfer_summary[] = [
                                'transfer_id' => $transfer_id,
                                'from_location' => $main_warehouse['location_name'],
                                'to_location' => $sub_warehouse['location_name'],
                                'items_count' => count($transfer_items),
                                'total_value' => $total_transfer_value,
                                'items' => $transfer_items
                            ];
                            $total_transfers_created++;
                        }
                    }
                }
            }
            
            $this->conn->commit();
            
            echo json_encode([
                'status' => 'success',
                'message' => "Auto transfer check completed. {$total_transfers_created} transfers created.",
                'data' => [
                    'trigger_type' => $trigger_type,
                    'main_warehouse' => $main_warehouse,
                    'total_transfers_created' => $total_transfers_created,
                    'transfers' => $transfer_summary,
                    'timestamp' => date('Y-m-d H:i:s')
                ]
            ]);
            
        } catch (Exception $e) {
            $this->conn->rollback();
            echo json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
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
    
    // Check products that need restocking in sub warehouses
    private function getProductsNeedingRestock($sub_warehouse_id, $main_warehouse_id) {
        $sql = "SELECT 
                    p.product_id,
                    p.product_name,
                    p.min_stock_level,
                    p.max_stock_level,
                    COALESCE(sub_stock.stock_quantity, 0) as current_stock,
                    GREATEST(0, p.max_stock_level - COALESCE(sub_stock.stock_quantity, 0)) as needed_quantity,
                    COALESCE(main_stock.stock_quantity, 0) as main_available_stock,
                    COALESCE(main_stock.unit_price, 0) as main_unit_price,
                    CASE 
                        WHEN COALESCE(sub_stock.stock_quantity, 0) = 0 THEN 'out_of_stock'
                        WHEN COALESCE(sub_stock.stock_quantity, 0) < p.min_stock_level THEN 'low_stock'
                        ELSE 'adequate'
                    END as stock_status
                FROM products p
                LEFT JOIN location_stock sub_stock ON p.product_id = sub_stock.product_id 
                  AND sub_stock.location_id = :sub_warehouse_id
                LEFT JOIN location_stock main_stock ON p.product_id = main_stock.product_id 
                  AND main_stock.location_id = :main_warehouse_id
                WHERE p.is_active = TRUE 
                  AND COALESCE(sub_stock.stock_quantity, 0) < p.min_stock_level
                  AND COALESCE(main_stock.stock_quantity, 0) > 0
                ORDER BY p.product_name";
        
        $stmt = $this->conn->prepare($sql);
        $stmt->bindParam(':sub_warehouse_id', $sub_warehouse_id);
        $stmt->bindParam(':main_warehouse_id', $main_warehouse_id);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
    
    // Create auto transfer with items
    private function createAutoTransfer($from_location_id, $to_location_id, $transfer_items, $trigger_type) {
        try {
            $transfer_id = $this->generateUUID();
            
            // Create transfer header (simplified without status and created_by)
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
            
            // Create transfer items
            foreach ($transfer_items as $item) {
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
            
            // If auto-approve is enabled, immediately process the transfer
            if ($trigger_type === 'auto_monitor') {
                $this->processTransfer($transfer_id, $from_location_id, $to_location_id, $transfer_items);
            }
            
            return $transfer_id;
            
        } catch (Exception $e) {
            throw new Exception("Failed to create auto transfer: " . $e->getMessage());
        }
    }
    
    // Process/Complete the transfer (move stock)
    private function processTransfer($transfer_id, $from_location_id, $to_location_id, $transfer_items) {
        try {
            foreach ($transfer_items as $item) {
                // Deduct from source location
                $sql = "UPDATE location_stock 
                        SET stock_quantity = stock_quantity - :transfer_quantity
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
                    throw new Exception("Insufficient stock for product ID: " . $item['product_id']);
                }
                
                // Add to destination location
                $sql = "INSERT INTO location_stock (stock_id, location_id, product_id, stock_quantity, unit_price) 
                        VALUES (:stock_id, :location_id, :product_id, :quantity, :unit_price)
                        ON DUPLICATE KEY UPDATE 
                        stock_quantity = stock_quantity + :quantity,
                        unit_price = :unit_price";
                
                $stmt = $this->conn->prepare($sql);
                $stmt->execute([
                    ':stock_id' => $this->generateUUID(),
                    ':location_id' => $to_location_id,
                    ':product_id' => $item['product_id'],
                    ':quantity' => $item['transfer_quantity'],
                    ':unit_price' => $item['unit_price']
                ]);
            }
            
            // Update transfer timestamp (no status column anymore)
            $sql = "UPDATE stock_transfer 
                    SET updated_at = CURRENT_TIMESTAMP 
                    WHERE transfer_id = :transfer_id";
            
            $stmt = $this->conn->prepare($sql);
            $stmt->execute([':transfer_id' => $transfer_id]);
            
        } catch (Exception $e) {
            throw new Exception("Failed to process transfer: " . $e->getMessage());
        }
    }
    
    // Get transfer status/history
    function getTransferHistory($json) {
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
            
            if (!empty($json['location_id'])) {
                $filters[] = "(st.from_location_id = :location_id OR st.to_location_id = :location_id)";
                $params[':location_id'] = $json['location_id'];
            }
            
            $whereClause = !empty($filters) ? "WHERE " . implode(" AND ", $filters) : "";
            
            $sql = "SELECT 
                        st.transfer_id,
                        st.created_at,
                        st.updated_at,
                        from_loc.location_name as from_location,
                        to_loc.location_name as to_location,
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
                'message' => 'Transfer history retrieved successfully',
                'data' => $transfers
            ]);
            
        } catch (Exception $e) {
            echo json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }
    
    // Get stock levels summary
    function getStockLevelsSummary($json) {
        try {
            $location_filter = "";
            $params = [];
            
            if (!empty($json['location_id'])) {
                $location_filter = "AND l.location_id = :location_id";
                $params[':location_id'] = $json['location_id'];
            }
            
            $sql = "SELECT 
                        l.location_id,
                        l.location_name,
                        l.location_type,
                        l.is_main_location,
                        COUNT(CASE WHEN COALESCE(ls.stock_quantity, 0) < p.min_stock_level THEN 1 END) as low_stock_count,
                        COUNT(CASE WHEN COALESCE(ls.stock_quantity, 0) >= p.min_stock_level THEN 1 END) as adequate_stock_count,
                        SUM(COALESCE(ls.stock_quantity, 0)) as total_stock_quantity,
                        SUM(COALESCE(ls.total_price, 0)) as total_stock_value
                    FROM locations l
                    LEFT JOIN location_stock ls ON l.location_id = ls.location_id
                    LEFT JOIN products p ON ls.product_id = p.product_id
                    WHERE l.is_active = TRUE 
                      AND l.location_type = 'Warehouse'
                      $location_filter
                    GROUP BY l.location_id
                    ORDER BY l.is_main_location DESC, l.location_name";
            
            $stmt = $this->conn->prepare($sql);
            $stmt->execute($params);
            $summary = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Stock levels summary retrieved successfully',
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
$autoTransfer = new AutoStockTransfer();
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
    case "checkROPAndCreateTransfers":
        $autoTransfer->checkROPAndCreateTransfers($data);
        break;
    case "getTransferHistory":
        $autoTransfer->getTransferHistory($data);
        break;
    case "getStockLevelsSummary":
        $autoTransfer->getStockLevelsSummary($data);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation',
            'available_operations' => [
                'checkROPAndCreateTransfers - Main auto transfer function',
                'getTransferHistory - Get transfer history with filters',
                'getStockLevelsSummary - Get stock levels summary by location'
            ],
            'usage_example' => 'stockTransfer.php?operation=checkROPAndCreateTransfers&json={"trigger_type":"auto_monitor","force_check":true}'
        ]);
}
?>