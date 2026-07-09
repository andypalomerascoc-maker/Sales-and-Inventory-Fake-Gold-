<?php
// WarehouseTransferReturn.php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

// Handle OPTIONS request for CORS preflight
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

class WarehouseTransferReturn {
    // Create warehouse transfer return and process it immediately
    function createTransferReturn($json) {
        include "connection-pdo.php";
        
        try {
            $conn->beginTransaction();
            $data = json_decode($json, true);
            
            // Validate required fields
            $required = ['warehouse_transfer_id', 'from_warehouse_id', 'to_warehouse_id', 'created_by', 'items'];
            foreach ($required as $field) {
                if (empty($data[$field])) {
                    throw new Exception("Missing required field: $field");
                }
            }

            // Validate items array
            if (!is_array($data['items']) || empty($data['items'])) {
                throw new Exception("Items must be a non-empty array");
            }

            // Verify the original transfer exists and is completed
            $transferCheck = "SELECT * FROM warehouse_stock_transfer 
                             WHERE warehouse_transfer_id = :warehouse_transfer_id AND status = 'completed'";
            $transferStmt = $conn->prepare($transferCheck);
            $transferStmt->execute([':warehouse_transfer_id' => $data['warehouse_transfer_id']]);
            $originalTransfer = $transferStmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$originalTransfer) {
                throw new Exception("Original transfer not found or not completed");
            }

            // Verify warehouses match the original transfer
            if ($originalTransfer['from_warehouse_id'] !== $data['to_warehouse_id'] || 
                $originalTransfer['to_warehouse_id'] !== $data['from_warehouse_id']) {
                throw new Exception("Warehouse mismatch with original transfer");
            }

            // Generate return ID
            $returnId = $this->generateUUID();
            
            // Create main return record
            $sql = "INSERT INTO warehouse_transfer_returns (
                        warehouse_transfer_return_id, warehouse_transfer_id, from_warehouse_id, 
                        to_warehouse_id, reason, created_by, status
                    ) VALUES (
                        :return_id, :warehouse_transfer_id, :from_warehouse_id, 
                        :to_warehouse_id, :reason, :created_by, 'completed'
                    )";

            $stmt = $conn->prepare($sql);
            $stmt->execute([
                ':return_id' => $returnId,
                ':warehouse_transfer_id' => $data['warehouse_transfer_id'],
                ':from_warehouse_id' => $data['from_warehouse_id'],
                ':to_warehouse_id' => $data['to_warehouse_id'],
                ':reason' => $data['reason'] ?? null,
                ':created_by' => $data['created_by']
            ]);

            $processedItems = [];
            $totalValue = 0;

            // Insert return items and process stock immediately
            foreach ($data['items'] as $item) {
                if (empty($item['product_id']) || empty($item['quantity'])) {
                    throw new Exception("Each item must have product_id and quantity");
                }

                // Check if from_warehouse has sufficient stock
                $stockCheck = "SELECT quantity, unit_price FROM warehouse_stock 
                              WHERE warehouse_id = :warehouse_id AND product_id = :product_id";
                $stockStmt = $conn->prepare($stockCheck);
                $stockStmt->execute([
                    ':warehouse_id' => $data['from_warehouse_id'],
                    ':product_id' => $item['product_id']
                ]);
                $stockData = $stockStmt->fetch(PDO::FETCH_ASSOC);
                
                if (!$stockData) {
                    throw new Exception("Product not found in source warehouse: " . $item['product_id']);
                }
                
                $currentStock = $stockData['quantity'];
                $unitPrice = $stockData['unit_price'];

                if ($currentStock < $item['quantity']) {
                    throw new Exception("Insufficient stock for product " . $item['product_id']);
                }

                // Insert return item
                $itemSql = "INSERT INTO warehouse_transfer_return_items (
                               return_item_id, return_id, product_id, quantity, 
                               unit_price, item_condition, stock_action
                           ) VALUES (?, ?, ?, ?, ?, ?, ?)";
                
                $itemStmt = $conn->prepare($itemSql);
                $itemStmt->execute([
                    $this->generateUUID(),
                    $returnId,
                    $item['product_id'],
                    $item['quantity'],
                    $unitPrice,
                    $item['item_condition'] ?? 'good',
                    $item['stock_action'] ?? 'restock'
                ]);


                $deductSql = "UPDATE warehouse_stock 
                             SET quantity = quantity - :quantity
                             WHERE warehouse_id = :warehouse_id AND product_id = :product_id";
                
                $deductStmt = $conn->prepare($deductSql);
                $deductStmt->execute([
                    ':quantity' => $item['quantity'],
                    ':warehouse_id' => $data['from_warehouse_id'],
                    ':product_id' => $item['product_id']
                ]);

                // Handle stock based on condition and action
                if (($item['stock_action'] ?? 'restock') === 'restock') {
                    // Add stock to destination warehouse
                    $this->addStockToWarehouse(
                        $data['to_warehouse_id'],
                        $item['product_id'],
                        $item['quantity'],
                        $unitPrice,
                        $conn
                    );
                }
                // If stock_action is 'dispose', we just remove it without adding elsewhere

                $itemValue = $item['quantity'] * $unitPrice;
                $totalValue += $itemValue;
                
                $processedItems[] = [
                    'product_id' => $item['product_id'],
                    'quantity' => $item['quantity'],
                    'unit_price' => $unitPrice,
                    'total_value' => $itemValue,
                    'item_condition' => $item['item_condition'] ?? 'good',
                    'stock_action' => $item['stock_action'] ?? 'restock'
                ];
            }

            $conn->commit();

            // Get the created return with details
            $returnDetails = $this->getReturnDetails($returnId, $conn);

            echo json_encode([
                'status' => 'success',
                'message' => 'Transfer return created and processed successfully',
                'data' => [
                    'return_id' => $returnId,
                    'total_value' => $totalValue,
                    'items_processed' => count($processedItems),
                    'processed_items' => $processedItems,
                    'return_details' => $returnDetails
                ]
            ]);

        } catch (Exception $e) {
            $conn->rollback();
            echo json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }

    // Helper method to add stock to warehouse with weighted average pricing
    private function addStockToWarehouse($warehouseId, $productId, $quantity, $unitPrice, $conn) {
        // Check if product already exists in warehouse
        $existingStockSql = "SELECT quantity, unit_price FROM warehouse_stock 
                            WHERE warehouse_id = :warehouse_id AND product_id = :product_id";
        
        $existingStockStmt = $conn->prepare($existingStockSql);
        $existingStockStmt->execute([
            ':warehouse_id' => $warehouseId,
            ':product_id' => $productId
        ]);
        
        $existingStock = $existingStockStmt->fetch(PDO::FETCH_ASSOC);

        if ($existingStock) {
            // Calculate weighted average unit price
            $existingQty = (float)$existingStock['quantity'];
            $existingUnitPrice = (float)$existingStock['unit_price'];
            $newQty = (float)$quantity;
            $newUnitPrice = (float)$unitPrice;
            
            $existingValue = $existingQty * $existingUnitPrice;
            $newValue = $newQty * $newUnitPrice;
            
            $totalQty = $existingQty + $newQty;
            $averageUnitPrice = ($existingValue + $newValue) / $totalQty;
            
            // Update existing stock with weighted average price
            $updateStockSql = "UPDATE warehouse_stock 
                            SET quantity = quantity + :quantity, 
                                unit_price = :unit_price,
                                last_updated = NOW()
                            WHERE warehouse_id = :warehouse_id AND product_id = :product_id";
            
            $updateStockStmt = $conn->prepare($updateStockSql);
            $updateStockStmt->execute([
                ':quantity' => $quantity,
                ':unit_price' => $averageUnitPrice,
                ':warehouse_id' => $warehouseId,
                ':product_id' => $productId
            ]);
        } else {
            // Create new stock record
            $insertStockSql = "INSERT INTO warehouse_stock 
                            (stock_id, warehouse_id, product_id, quantity, unit_price, last_updated) 
                            VALUES (:stock_id, :warehouse_id, :product_id, :quantity, :unit_price, NOW())";
            
            $insertStockStmt = $conn->prepare($insertStockSql);
            $insertStockStmt->execute([
                ':stock_id' => $this->generateUUID(),
                ':warehouse_id' => $warehouseId,
                ':product_id' => $productId,
                ':quantity' => $quantity,
                ':unit_price' => $unitPrice
            ]);
        }
    }

    // Get return list with filters
    function getReturnList($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            $whereConditions = [];
            $params = [];
            
            // Apply filters
            if (!empty($data['warehouse_id'])) {
                $whereConditions[] = "(wtr.from_warehouse_id = :warehouse_id OR wtr.to_warehouse_id = :warehouse_id)";
                $params[':warehouse_id'] = $data['warehouse_id'];
            }
            
            if (!empty($data['transfer_id'])) {
                $whereConditions[] = "wtr.transfer_id = :transfer_id";
                $params[':transfer_id'] = $data['transfer_id'];
            }
            
            if (!empty($data['date_from'])) {
                $whereConditions[] = "wtr.created_at >= :date_from";
                $params[':date_from'] = $data['date_from'];
            }
            
            if (!empty($data['date_to'])) {
                $whereConditions[] = "wtr.created_at <= :date_to";
                $params[':date_to'] = $data['date_to'];
            }

            $whereClause = !empty($whereConditions) ? 'WHERE ' . implode(' AND ', $whereConditions) : '';
            
            $sql = "SELECT 
                        wtr.*,
                        w1.warehouse_name as from_warehouse_name,
                        w2.warehouse_name as to_warehouse_name,
                        u.full_name as created_by_name,
                        -- Count items in return
                        (SELECT COUNT(*) FROM warehouse_transfer_return_items WHERE return_id = wtr.warehouse_transfer_return_id) as total_items,
                        -- Total quantity being returned
                        (SELECT SUM(quantity) FROM warehouse_transfer_return_items WHERE return_id = wtr.warehouse_transfer_return_id) as total_quantity,
                        -- Total value of return
                        (SELECT SUM(total_price) FROM warehouse_transfer_return_items WHERE return_id = wtr.warehouse_transfer_return_id) as total_value
                    FROM warehouse_transfer_returns wtr
                    LEFT JOIN warehouses w1 ON wtr.from_warehouse_id = w1.warehouse_id
                    LEFT JOIN warehouses w2 ON wtr.to_warehouse_id = w2.warehouse_id
                    LEFT JOIN users u ON wtr.created_by = u.user_id
                    $whereClause
                    ORDER BY wtr.created_at DESC";

            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $returns = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Return list retrieved successfully',
                'data' => [
                    'total_returns' => count($returns),
                    'returns' => $returns
                ]
            ]);

        } catch (Exception $e) {
            echo json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }

    // Get detailed return information
    function getReturnDetails($returnId, $conn = null) {
        $shouldCloseConnection = false;
        
        if (!$conn) {
            include "connection-pdo.php";
            $shouldCloseConnection = true;
        }

        try {
            // Get return info
            $returnSql = "SELECT 
                           wtr.*,
                           w1.warehouse_name as from_warehouse_name,
                           w1.address as from_warehouse_address,
                           w2.warehouse_name as to_warehouse_name,
                           w2.address as to_warehouse_address,
                           u.full_name as created_by_name,
                           wst.transfer_id as original_transfer_id
                       FROM warehouse_transfer_returns wtr
                       LEFT JOIN warehouses w1 ON wtr.from_warehouse_id = w1.warehouse_id
                       LEFT JOIN warehouses w2 ON wtr.to_warehouse_id = w2.warehouse_id
                       LEFT JOIN users u ON wtr.created_by = u.user_id
                       LEFT JOIN warehouse_stock_transfer wst ON wtr.transfer_id = wst.transfer_id
                       WHERE wtr.warehouse_transfer_return_id = :return_id";

            $returnStmt = $conn->prepare($returnSql);
            $returnStmt->bindValue(':return_id', $returnId);
            $returnStmt->execute();
            $return = $returnStmt->fetch(PDO::FETCH_ASSOC);

            if (!$return) {
                return null;
            }

            // Get return items
            $itemsSql = "SELECT 
                            wtri.*,
                            p.product_name,
                            p.barcode,
                            c.category_name,
                            b.brand_name,
                            u.unit_name
                        FROM warehouse_transfer_return_items wtri
                        INNER JOIN products p ON wtri.product_id = p.product_id
                        LEFT JOIN categories c ON p.category_id = c.category_id
                        LEFT JOIN brands b ON p.brand_id = b.brand_id
                        LEFT JOIN units u ON p.unit_id = u.unit_id
                        WHERE wtri.return_id = :return_id
                        ORDER BY p.product_name";

            $itemsStmt = $conn->prepare($itemsSql);
            $itemsStmt->execute([':return_id' => $returnId]);
            $items = $itemsStmt->fetchAll(PDO::FETCH_ASSOC);

            $return['items'] = $items;
            $return['total_items'] = count($items);
            $return['total_quantity'] = array_sum(array_column($items, 'quantity'));
            $return['total_value'] = array_sum(array_column($items, 'total_price'));

            return $return;

        } catch (Exception $e) {
            return null;
        }
    }

    // Get return details (public method)
    function getReturnDetailsPublic($json) {
        $data = json_decode($json, true);
        
        if (empty($data['return_id'])) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Missing required field: return_id'
            ]);
            return;
        }

        $details = $this->getReturnDetails($data['return_id']);
        
        if ($details) {
            echo json_encode([
                'status' => 'success',
                'message' => 'Return details retrieved successfully',
                'data' => $details
            ]);
        } else {
            echo json_encode([
                'status' => 'error',
                'message' => 'Return not found'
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

// Handle request methods and operations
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
    
    $json = json_encode($data);
}

$warehouseTransferReturn = new WarehouseTransferReturn();

// Handle operations
switch($operation) {
    case "createTransferReturn":
        $warehouseTransferReturn->createTransferReturn($json);
        break;
        
    case "getReturnList":
        $warehouseTransferReturn->getReturnList($json);
        break;
        
    case "getReturnDetails":
        $warehouseTransferReturn->getReturnDetailsPublic($json);
        break;
        
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation. Available operations: createTransferReturn, getReturnList, getReturnDetails'
        ]);
}

?>