<?php
// FixedStockTransfer.php - Updated to match your actual database schema
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

class FixedStockTransfer {
    
    // Check ROP and create store transfers (Updated for correct schema)
    function checkROPAndCreateTransfers($json = null) {
        include "connection-pdo.php";
        
        try {
            $data = $json ? json_decode($json, true) : [];
            $storeId = $data['store_id'] ?? null;
            $triggerType = $data['trigger_type'] ?? 'auto_monitor';
            $forceCheck = $data['force_check'] ?? false;
            
            // Get store ID if not provided (get first active store)
            if (!$storeId) {
                $storeSql = "SELECT location_id FROM locations WHERE location_type = 'Store' AND is_active = 1 LIMIT 1";
                $storeStmt = $conn->prepare($storeSql);
                $storeStmt->execute();
                $storeId = $storeStmt->fetchColumn();
                
                if (!$storeId) {
                    throw new Exception("No active store found in the system");
                }
            }
            
            // Get admin user for auto-created transfers
            $adminSql = "SELECT u.user_id FROM users u 
                        INNER JOIN roles r ON u.role_id = r.role_id 
                        WHERE r.role_name IN ('admin', 'super_admin') 
                        AND u.is_active = 1 
                        ORDER BY r.role_name = 'super_admin' DESC 
                        LIMIT 1";
            $adminStmt = $conn->prepare($adminSql);
            $adminStmt->execute();
            $adminUserId = $adminStmt->fetchColumn();
            
            if (!$adminUserId) {
                throw new Exception("No active admin user found to create transfers");
            }
            
            // Get all warehouses ordered by priority (main warehouses first)
            $warehousesSql = "SELECT location_id, location_name, is_main_location 
                             FROM locations 
                             WHERE location_type = 'Warehouse' AND is_active = 1 
                             ORDER BY is_main_location DESC, location_name ASC";
            $warehousesStmt = $conn->prepare($warehousesSql);
            $warehousesStmt->execute();
            $warehouses = $warehousesStmt->fetchAll(PDO::FETCH_ASSOC);
            
            if (empty($warehouses)) {
                throw new Exception("No active warehouses found");
            }
            
            // Initialize summary
            $summary = [
                'trigger_type' => $triggerType,
                'store_id' => $storeId,
                'admin_user_id' => $adminUserId,
                'check_time' => date('Y-m-d H:i:s'),
                'total_products_checked' => 0,
                'critical_stock_items' => 0,
                'low_stock_items' => 0,
                'transfers_created' => 0,
                'transfers_skipped' => 0,
                'warehouses_checked' => [],
                'store_processed' => null,
                'warnings' => [],
                'errors' => []
            ];

            // FIXED: Get low stock items for the store using correct schema
            $lowStockSql = "SELECT 
                                ls.location_id as store_id,
                                ls.product_id,
                                ls.stock_quantity as current_quantity,
                                ls.unit_price as current_unit_price,
                                p.product_name,
                                p.barcode,
                                p.min_stock_level,
                                p.max_stock_level,
                                p.selling_price,
                                l.location_name as store_name,
                                c.category_name,
                                b.brand_name,
                                u.unit_name,
                                -- Check for existing pending transfers to avoid duplicates
                                COALESCE(pending_transfers.pending_quantity, 0) as pending_transfer_quantity,
                                -- Calculate stock status using min_stock_level as reorder point
                                CASE 
                                    WHEN ls.stock_quantity <= (p.min_stock_level * 0.5) THEN 'critical'
                                    WHEN ls.stock_quantity <= p.min_stock_level THEN 'low' 
                                    ELSE 'sufficient'
                                END as stock_status,
                                -- Calculate recommended transfer quantity
                                GREATEST(
                                    p.max_stock_level - ls.stock_quantity, -- Bring to max level
                                    15 -- Minimum efficient transfer quantity
                                ) as recommended_transfer_qty,
                                -- Use min_stock_level as reorder_point
                                p.min_stock_level as reorder_point
                            FROM location_stock ls
                            INNER JOIN locations l ON ls.location_id = l.location_id
                            INNER JOIN products p ON ls.product_id = p.product_id
                            LEFT JOIN categories c ON p.category_id = c.category_id
                            LEFT JOIN brands b ON p.brand_id = b.brand_id  
                            LEFT JOIN units u ON p.unit_id = u.unit_id
                            -- Check for existing pending transfers to avoid duplicates
                            LEFT JOIN (
                                SELECT 
                                    st.to_location_id,
                                    sti.product_id,
                                    SUM(sti.transfer_quantity) as pending_quantity
                                FROM stock_transfer st
                                INNER JOIN stock_transfer_items sti ON st.transfer_id = sti.transfer_id
                                WHERE st.status IN ('pending', 'in_transit')
                                AND st.to_location_id = :store_id_for_pending
                                GROUP BY st.to_location_id, sti.product_id
                            ) pending_transfers ON (
                                ls.location_id = pending_transfers.to_location_id 
                                AND ls.product_id = pending_transfers.product_id
                            )
                            WHERE ls.location_id = :store_id
                            AND l.location_type = 'Store'
                            AND p.is_active = 1
                            AND ls.stock_quantity <= p.min_stock_level -- At or below min stock level
                            ORDER BY 
                                stock_status DESC, -- Critical first
                                p.product_name";

            $lowStockStmt = $conn->prepare($lowStockSql);
            $lowStockStmt->bindValue(':store_id', $storeId);
            $lowStockStmt->bindValue(':store_id_for_pending', $storeId);
            $lowStockStmt->execute();
            $lowStockItems = $lowStockStmt->fetchAll(PDO::FETCH_ASSOC);

            $summary['total_products_checked'] = count($lowStockItems);

            // If no items need attention
            if (empty($lowStockItems)) {
                $result = [
                    'status' => 'success',
                    'message' => 'Store stock monitoring completed - all products above minimum stock level',
                    'data' => $summary
                ];
                
                if ($json !== null) {
                    echo json_encode($result);
                }
                return $result;
            }

            // Count stock status
            foreach ($lowStockItems as $item) {
                if ($item['stock_status'] === 'critical') {
                    $summary['critical_stock_items']++;
                } elseif ($item['stock_status'] === 'low') {
                    $summary['low_stock_items']++;
                }
            }

            // Process store
            $storeProcessed = [
                'store_id' => $storeId,
                'store_name' => $lowStockItems[0]['store_name'] ?? 'Store',
                'admin_user_id' => $adminUserId,
                'total_low_stock_products' => count($lowStockItems),
                'transfers_created' => [],
                'items_processed' => [],
                'warnings' => []
            ];

            // Track products that still need stock after checking all warehouses
            $remainingNeeds = [];
            
            // Initialize remaining needs with all low stock items
            foreach ($lowStockItems as $item) {
                $currentStock = (int)$item['current_quantity'];
                $minStockLevel = (int)$item['min_stock_level'];
                $maxStockLevel = (int)$item['max_stock_level'];
                $pendingQty = (int)$item['pending_transfer_quantity'];
                
                // Skip if there's already sufficient pending transfer
                if ($pendingQty > 0 && !$forceCheck) {
                    if (($currentStock + $pendingQty) > $minStockLevel) {
                        $storeProcessed['items_processed'][] = [
                            'product_id' => $item['product_id'],
                            'product_name' => $item['product_name'],
                            'current_stock' => $currentStock,
                            'min_stock_level' => $minStockLevel,
                            'pending_transfers' => $pendingQty,
                            'action' => 'skipped',
                            'reason' => "Sufficient pending transfer exists ({$pendingQty} units)"
                        ];
                        continue;
                    }
                }
                
                // Calculate target stock level for store (80% of max or at least min + 20)
                $targetStockLevel = min($maxStockLevel * 0.8, $maxStockLevel);
                if ($targetStockLevel <= $minStockLevel) {
                    $targetStockLevel = $minStockLevel + 20; 
                }

                // Calculate quantity needed
                $neededQty = $targetStockLevel - $currentStock - $pendingQty;
                $neededQty = max($neededQty, 10); // Minimum efficient transfer
                
                // Don't exceed max stock level
                $maxTransferQty = $maxStockLevel - $currentStock - $pendingQty;
                $transferQty = min($neededQty, $maxTransferQty);
                $transferQty = max(0, $transferQty);
                
                if ($transferQty > 0) {
                    $remainingNeeds[$item['product_id']] = [
                        'product_id' => $item['product_id'],
                        'product_name' => $item['product_name'],
                        'needed_qty' => $transferQty,
                        'current_stock' => $currentStock,
                        'min_stock_level' => $minStockLevel,
                        'pending_qty' => $pendingQty
                    ];
                }
            }
            
            // Check each warehouse in priority order (main warehouses first)
            foreach ($warehouses as $warehouse) {
                $warehouseId = $warehouse['location_id'];
                $warehouseName = $warehouse['location_name'];
                $isMain = (bool)$warehouse['is_main_location'];
                
                // Skip if no remaining needs
                if (empty($remainingNeeds)) {
                    break;
                }
                
                $warehouseCheck = [
                    'warehouse_id' => $warehouseId,
                    'warehouse_name' => $warehouseName,
                    'is_main' => $isMain,
                    'products_checked' => count($remainingNeeds),
                    'transfer_created' => false,
                    'transfer_id' => null,
                    'items_transferred' => [],
                    'insufficient_stock' => []
                ];
                
                $transferItems = [];
                
                // Check stock availability for each needed product in this warehouse
                foreach ($remainingNeeds as $productId => $need) {
                    // FIXED: Get warehouse stock using correct table structure
                    $warehouseStockSql = "SELECT stock_quantity as quantity, unit_price 
                                         FROM location_stock 
                                         WHERE location_id = :warehouse_id AND product_id = :product_id";
                    $warehouseStockStmt = $conn->prepare($warehouseStockSql);
                    $warehouseStockStmt->execute([
                        ':warehouse_id' => $warehouseId,
                        ':product_id' => $productId
                    ]);
                    $warehouseStock = $warehouseStockStmt->fetch(PDO::FETCH_ASSOC);
                    
                    if (!$warehouseStock) {
                        // Product not available in this warehouse
                        $warehouseCheck['insufficient_stock'][] = [
                            'product_name' => $need['product_name'],
                            'needed' => $need['needed_qty'],
                            'available' => 0,
                            'reason' => 'Product not found in warehouse'
                        ];
                        continue;
                    }
                    
                    $availableStock = (int)$warehouseStock['quantity'];
                    $unitPrice = $warehouseStock['unit_price'];
                    
                    // Calculate warehouse buffer (main warehouses keep larger buffer)
                    if ($isMain) {
                        // Main warehouse keeps larger buffer
                        $buffer = max(50, $need['min_stock_level']);
                    } else {
                        // Sub-warehouses can transfer with smaller buffer
                        $buffer = max(20, $need['min_stock_level'] * 0.3);
                    }
                    
                    $availableForTransfer = max(0, $availableStock - $buffer);
                    
                    if ($availableForTransfer >= $need['needed_qty']) {
                        // Full transfer possible from this warehouse
                        $transferItems[] = [
                            'product_id' => $productId,
                            'quantity' => $need['needed_qty']
                        ];
                        
                        $warehouseCheck['items_transferred'][] = [
                            'product_name' => $need['product_name'],
                            'quantity' => $need['needed_qty'],
                            'unit_price' => $unitPrice,
                            'available_stock' => $availableStock,
                            'buffer_kept' => $buffer
                        ];
                        
                        // Remove from remaining needs since it's fully satisfied
                        unset($remainingNeeds[$productId]);
                        
                    } elseif ($availableForTransfer > 0) {
                        // Partial transfer possible
                        $transferItems[] = [
                            'product_id' => $productId,
                            'quantity' => $availableForTransfer
                        ];
                        
                        $warehouseCheck['items_transferred'][] = [
                            'product_name' => $need['product_name'],
                            'quantity' => $availableForTransfer,
                            'unit_price' => $unitPrice,
                            'available_stock' => $availableStock,
                            'buffer_kept' => $buffer
                        ];
                        
                        // Update remaining need
                        $remainingNeeds[$productId]['needed_qty'] -= $availableForTransfer;
                        
                    } else {
                        // No stock available for transfer
                        $warehouseCheck['insufficient_stock'][] = [
                            'product_name' => $need['product_name'],
                            'needed' => $need['needed_qty'],
                            'available' => $availableStock,
                            'buffer_required' => $buffer,
                            'available_for_transfer' => $availableForTransfer,
                            'reason' => 'Insufficient stock after buffer'
                        ];
                    }
                }
                
                // Create transfer if items are available
                if (!empty($transferItems)) {
                    try {
                        $transferRequest = [
                            'from_location_id' => $warehouseId,
                            'to_location_id' => $storeId,
                            'created_by' => $adminUserId,
                            'request_type' => 'auto_rop',
                            'items' => $transferItems
                        ];

                        $transferResult = $this->createTransferRequestInternal(json_encode($transferRequest));
                        
                        if ($transferResult && $transferResult['status'] === 'success') {
                            $warehouseCheck['transfer_created'] = true;
                            $warehouseCheck['transfer_id'] = $transferResult['data']['transfer_id'];
                            $summary['transfers_created']++;
                            
                            $storeProcessed['transfers_created'][] = [
                                'warehouse_name' => $warehouseName,
                                'transfer_id' => $transferResult['data']['transfer_id'],
                                'items_count' => count($transferItems),
                                'is_main_warehouse' => $isMain
                            ];
                            
                        } else {
                            $error = "Failed to create transfer from {$warehouseName}: " . 
                                    ($transferResult['message'] ?? 'Unknown error');
                            $summary['errors'][] = $error;
                            $warehouseCheck['error'] = $error;
                        }
                        
                    } catch (Exception $e) {
                        $error = "Exception creating transfer from {$warehouseName}: " . $e->getMessage();
                        $summary['errors'][] = $error;
                        $warehouseCheck['error'] = $error;
                    }
                }
                
                $summary['warehouses_checked'][] = $warehouseCheck;
            }
            
            // Record any items that couldn't be fulfilled by any warehouse
            foreach ($remainingNeeds as $productId => $need) {
                $storeProcessed['items_processed'][] = [
                    'product_id' => $productId,
                    'product_name' => $need['product_name'],
                    'current_stock' => $need['current_stock'],
                    'min_stock_level' => $need['min_stock_level'],
                    'needed_qty' => $need['needed_qty'],
                    'action' => 'unfulfilled',
                    'reason' => 'No warehouse has sufficient stock to fulfill this requirement'
                ];
            }
            
            if ($summary['transfers_created'] == 0) {
                $summary['transfers_skipped']++;
            }

            $summary['store_processed'] = $storeProcessed;

            // Prepare final result
            $message = "Store stock monitoring completed";
            if ($summary['transfers_created'] > 0) {
                $message .= " - {$summary['transfers_created']} transfer(s) created";
            }
            if ($summary['transfers_skipped'] > 0) {
                $message .= " - {$summary['transfers_skipped']} transfer(s) skipped";
            }

            $result = [
                'status' => 'success',
                'message' => $message,
                'data' => [
                    'summary' => $summary,
                    'low_stock_analysis' => $lowStockItems
                ]
            ];

            // Output or return based on call type
            if ($json !== null) {
                echo json_encode($result);
            }
            return $result;

        } catch (Exception $e) {
            $errorResult = [
                'status' => 'error',
                'message' => 'Store stock monitoring failed: ' . $e->getMessage(),
                'data' => [
                    'error_details' => [
                        'file' => $e->getFile(),
                        'line' => $e->getLine(),
                        'trace' => $e->getTraceAsString()
                    ]
                ]
            ];
            
            if ($json !== null) {
                echo json_encode($errorResult);
            }
            return $errorResult;
        }
    }

    // FIXED: Create transfer request using correct schema
    private function createTransferRequestInternal($json) {
        include "connection-pdo.php";
        
        try {
            $conn->beginTransaction();
            $data = json_decode($json, true);
            
            $required = ['from_location_id', 'to_location_id', 'created_by', 'items'];
            foreach ($required as $field) {
                if (empty($data[$field])) {
                    throw new Exception("Missing required field: $field");
                }
            }

            if (!is_array($data['items']) || empty($data['items'])) {
                throw new Exception("Items must be a non-empty array");
            }

            $transferId = $this->generateUUID();
            
            $requestType = $data['request_type'] ?? 'manual';
            $status = ($requestType === 'auto_rop') ? 'completed' : 'pending'; // Auto-approve ROP transfers

            // FIXED: Create main transfer record using correct table structure
            $sql = "INSERT INTO stock_transfer (
                        transfer_id, from_location_id, to_location_id, 
                        status, created_by, created_at
                    ) VALUES (
                        :transfer_id, :from_location_id, :to_location_id, 
                        :status, :created_by, NOW()
                    )";

            $stmt = $conn->prepare($sql);
            $stmt->execute([
                ':transfer_id' => $transferId,
                ':from_location_id' => $data['from_location_id'],
                ':to_location_id' => $data['to_location_id'],
                ':status' => $status,
                ':created_by' => $data['created_by']
            ]);

            // Insert transfer items and update stock
            foreach ($data['items'] as $item) {
                if (empty($item['product_id']) || empty($item['quantity'])) {
                    throw new Exception("Each item must have product_id and quantity");
                }

                // Check source stock
                $stockCheck = "SELECT stock_quantity, unit_price FROM location_stock 
                              WHERE location_id = :location_id AND product_id = :product_id";
                $stockStmt = $conn->prepare($stockCheck);
                $stockStmt->execute([
                    ':location_id' => $data['from_location_id'],
                    ':product_id' => $item['product_id']
                ]);
                $stockData = $stockStmt->fetch(PDO::FETCH_ASSOC);
                
                if (!$stockData) {
                    throw new Exception("Product not found in source location: " . $item['product_id']);
                }
                
                $currentStock = $stockData['stock_quantity'];
                $unitPrice = $stockData['unit_price'];

                if ($currentStock < $item['quantity']) {
                    throw new Exception("Insufficient stock for product " . $item['product_id']);
                }

                // Insert transfer item
                $itemSql = "INSERT INTO stock_transfer_items (
                               transfer_item_id, transfer_id, product_id, transfer_quantity, unit_price
                           ) VALUES (?, ?, ?, ?, ?)";
                
                $itemStmt = $conn->prepare($itemSql);
                $itemStmt->execute([
                    $this->generateUUID(),
                    $transferId,
                    $item['product_id'],
                    $item['quantity'],
                    $unitPrice
                ]);

                // If auto-approved, execute the stock transfer immediately
                if ($status === 'completed') {
                    // Reduce from source
                    $updateFromSql = "UPDATE location_stock 
                                     SET stock_quantity = stock_quantity - :quantity,
                                         last_updated = NOW()
                                     WHERE location_id = :location_id AND product_id = :product_id";
                    
                    $updateFromStmt = $conn->prepare($updateFromSql);
                    $updateFromStmt->execute([
                        ':quantity' => $item['quantity'],
                        ':location_id' => $data['from_location_id'],
                        ':product_id' => $item['product_id']
                    ]);

                    // Add to destination (insert or update)
                    $checkDestSql = "SELECT stock_id, stock_quantity, unit_price FROM location_stock 
                                    WHERE location_id = :location_id AND product_id = :product_id";
                    $checkDestStmt = $conn->prepare($checkDestSql);
                    $checkDestStmt->execute([
                        ':location_id' => $data['to_location_id'],
                        ':product_id' => $item['product_id']
                    ]);
                    $destStock = $checkDestStmt->fetch(PDO::FETCH_ASSOC);

                    if ($destStock) {
                        // Update existing stock with weighted average price
                        $existingQty = (float)$destStock['stock_quantity'];
                        $existingPrice = (float)$destStock['unit_price'];
                        $newQty = (float)$item['quantity'];
                        $newPrice = (float)$unitPrice;
                        
                        $totalQty = $existingQty + $newQty;
                        $avgPrice = (($existingQty * $existingPrice) + ($newQty * $newPrice)) / $totalQty;
                        
                        $updateDestSql = "UPDATE location_stock 
                                         SET stock_quantity = stock_quantity + :quantity,
                                             unit_price = :avg_price,
                                             last_updated = NOW()
                                         WHERE location_id = :location_id AND product_id = :product_id";
                        
                        $updateDestStmt = $conn->prepare($updateDestSql);
                        $updateDestStmt->execute([
                            ':quantity' => $item['quantity'],
                            ':avg_price' => $avgPrice,
                            ':location_id' => $data['to_location_id'],
                            ':product_id' => $item['product_id']
                        ]);
                    } else {
                        // Create new stock record
                        $insertDestSql = "INSERT INTO location_stock 
                                         (stock_id, location_id, product_id, stock_quantity, unit_price, created_at, last_updated) 
                                         VALUES (:stock_id, :location_id, :product_id, :quantity, :unit_price, NOW(), NOW())";
                        
                        $insertDestStmt = $conn->prepare($insertDestSql);
                        $insertDestStmt->execute([
                            ':stock_id' => $this->generateUUID(),
                            ':location_id' => $data['to_location_id'],
                            ':product_id' => $item['product_id'],
                            ':quantity' => $item['quantity'],
                            ':unit_price' => $unitPrice
                        ]);
                    }
                }
            }

            $conn->commit();

            return [
                'status' => 'success',
                'message' => 'Transfer request created successfully',
                'data' => [
                    'transfer_id' => $transferId,
                    'status' => $status,
                    'request_type' => $requestType,
                    'items_transferred' => count($data['items'])
                ]
            ];

        } catch (Exception $e) {
            $conn->rollback();
            return [
                'status' => 'error',
                'message' => $e->getMessage()
            ];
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

$stockTransfer = new FixedStockTransfer();

// Handle operations
switch($operation) {
    case "checkROPAndCreateTransfers":
        $stockTransfer->checkROPAndCreateTransfers($json);
        break;
        
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation. Available operations: checkROPAndCreateTransfers'
        ]);
}
?>