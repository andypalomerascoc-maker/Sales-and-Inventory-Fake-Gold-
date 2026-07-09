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

class WarehouseTransfer {
    private function generateUuid() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }

    // Create a new warehouse transfer
    function createTransfer($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            if (empty($json['from_warehouse_id']) || empty($json['to_warehouse_id']) || 
                empty($json['created_by']) || empty($json['requested_date']) || 
                empty($json['items']) || !is_array($json['items']) || count($json['items']) === 0) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required fields: from_warehouse_id, to_warehouse_id, created_by, requested_date, and items are required'
                ]);
                return;
            }

            $transferId = $this->generateUuid();
            
            // Insert transfer header
            $sql = "INSERT INTO warehouse_stock_transfer (warehouse_transfer_id, from_warehouse_id, to_warehouse_id, created_by, requested_date, status)
                    VALUES (:transferId, :fromWarehouseId, :toWarehouseId, :createdBy, :requestedDate, 'pending')";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":transferId", $transferId);
            $stmt->bindParam(":fromWarehouseId", $json['from_warehouse_id']);
            $stmt->bindParam(":toWarehouseId", $json['to_warehouse_id']);
            $stmt->bindParam(":createdBy", $json['created_by']);
            $stmt->bindParam(":requestedDate", $json['requested_date']);
            $stmt->execute();

            // Insert transfer items
            foreach ($json['items'] as $item) {
                if (empty($item['product_id']) || empty($item['request_quantity'])) {
                    throw new Exception("Each item must have product_id and request_quantity");
                }
                
                $itemId = $this->generateUuid();
                $unitPrice = $item['unit_price'] ?? 0;
                
                $sqlItem = "INSERT INTO warehouse_stock_transfer_items 
                            (warehouse_transfer_item_id, warehouse_transfer_id, product_id, request_quantity, unit_price)
                            VALUES (:itemId, :transferId, :productId, :quantity, :unitPrice)";
                
                $stmtItem = $conn->prepare($sqlItem);
                $stmtItem->bindParam(":itemId", $itemId);
                $stmtItem->bindParam(":transferId", $transferId);
                $stmtItem->bindParam(":productId", $item['product_id']);
                $stmtItem->bindParam(":quantity", $item['request_quantity']);
                $stmtItem->bindParam(":unitPrice", $unitPrice);
                $stmtItem->execute();
            }

            $conn->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Warehouse transfer created successfully',
                'data' => [
                    'transfer_id' => $transferId
                ]
            ]);
        } catch (Exception $e) {
            $conn->rollback();
            echo json_encode([
                'status' => 'error',
                'message' => 'Failed to create transfer: ' . $e->getMessage()
            ]);
        }
    }

    // Update transfer status
    function updateStatus($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            if (empty($json['warehouse_transfer_id']) || empty($json['status']) || empty($json['updated_by'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required fields: warehouse_transfer_id, status, and updated_by are required'
                ]);
                return;
            }

            $validStatuses = ['pending', 'approved', 'in_transit', 'completed', 'cancelled'];
            if (!in_array($json['status'], $validStatuses)) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Invalid status. Must be one of: ' . implode(', ', $validStatuses)
                ]);
                return;
            }

            // Get current status
            $sqlCurrent = "SELECT status FROM warehouse_stock_transfer WHERE warehouse_transfer_id = :transferId";
            $stmtCurrent = $conn->prepare($sqlCurrent);
            $stmtCurrent->bindParam(":transferId", $json['warehouse_transfer_id']);
            $stmtCurrent->execute();
            $result = $stmtCurrent->fetch(PDO::FETCH_ASSOC);
            
            if (!$result) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Transfer not found'
                ]);
                return;
            }
            
            $currentStatus = $result['status'];
            
            // Validate status transition
            if ($currentStatus === 'completed' || $currentStatus === 'cancelled') {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Cannot update a transfer that is already completed or cancelled'
                ]);
                return;
            }

            // Update status
            $sql = "UPDATE warehouse_stock_transfer SET status = :status";
            
            // Set appropriate dates based on status
            if ($json['status'] === 'approved') {
                $sql .= ", approved_date = CURDATE()";
            } elseif ($json['status'] === 'in_transit') {
                $sql .= ", dispatched_date = CURDATE()";
                // DEDUCT STOCK FROM SOURCE WAREHOUSE when status changes to in_transit
                $this->updateStockOnDispatch($json['warehouse_transfer_id'], $conn);
            } elseif ($json['status'] === 'completed') {
                // Add stock to destination warehouse when status changes to completed
                $this->updateStockOnCompletion($json['warehouse_transfer_id'], $conn);
            }
            
            $sql .= " WHERE warehouse_transfer_id = :transferId";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":status", $json['status']);
            $stmt->bindParam(":transferId", $json['warehouse_transfer_id']);
            $stmt->execute();

            $conn->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Transfer status updated successfully',
                'data' => [
                    'transfer_id' => $json['warehouse_transfer_id'],
                    'new_status' => $json['status']
                ]
            ]);
        } catch (Exception $e) {
            $conn->rollback();
            echo json_encode([
                'status' => 'error',
                'message' => 'Failed to update status: ' . $e->getMessage()
            ]);
        }
    }

    // Cancel a transfer
    function cancelTransfer($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            if (empty($json['warehouse_transfer_id']) || empty($json['cancelled_by'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required fields: warehouse_transfer_id and cancelled_by are required'
                ]);
                return;
            }

            // Check if transfer can be cancelled
            $sqlCheck = "SELECT status FROM warehouse_stock_transfer WHERE warehouse_transfer_id = :transferId";
            $stmtCheck = $conn->prepare($sqlCheck);
            $stmtCheck->bindParam(":transferId", $json['warehouse_transfer_id']);
            $stmtCheck->execute();
            $result = $stmtCheck->fetch(PDO::FETCH_ASSOC);
            
            if (!$result) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Transfer not found'
                ]);
                return;
            }
            
            $currentStatus = $result['status'];
            
            if ($currentStatus === 'completed' || $currentStatus === 'cancelled') {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Cannot cancel a transfer that is already completed or cancelled'
                ]);
                return;
            }

            // Update status to cancelled
            $sql = "UPDATE warehouse_stock_transfer SET status = 'cancelled' WHERE warehouse_transfer_id = :transferId";
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":transferId", $json['warehouse_transfer_id']);
            $stmt->execute();

            $conn->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Transfer cancelled successfully',
                'data' => [
                    'transfer_id' => $json['warehouse_transfer_id']
                ]
            ]);
        } catch (Exception $e) {
            $conn->rollback();
            echo json_encode([
                'status' => 'error',
                'message' => 'Failed to cancel transfer: ' . $e->getMessage()
            ]);
        }
    }

    // Receive a transfer
    function receiveTransfer($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            if (empty($json['warehouse_transfer_id']) || 
                empty($json['items']) || !is_array($json['items'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required fields: warehouse_transfer_id, and items are required'
                ]);
                return;
            }

            // Check if transfer is in transit
            $sqlCheck = "SELECT status, to_warehouse_id FROM warehouse_stock_transfer 
                         WHERE warehouse_transfer_id = :transferId";
            $stmtCheck = $conn->prepare($sqlCheck);
            $stmtCheck->bindParam(":transferId", $json['warehouse_transfer_id']);
            $stmtCheck->execute();
            $transfer = $stmtCheck->fetch(PDO::FETCH_ASSOC);
            
            if (!$transfer || $transfer['status'] !== 'in_transit') {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Transfer is not in transit or does not exist'
                ]);
                return;
            }

            // Create receive record
            $receiveId = $this->generateUuid();
            
            $sqlReceive = "INSERT INTO warehouse_transfer_receive 
                          (warehouse_transfer_receive_id, warehouse_transfer_id, received_date)
                          VALUES (:receiveId, :transferId, CURDATE())";
            
            $stmtReceive = $conn->prepare($sqlReceive);
            $stmtReceive->bindParam(":receiveId", $receiveId);
            $stmtReceive->bindParam(":transferId", $json['warehouse_transfer_id']);
            $stmtReceive->execute();

            // Process received items
            foreach ($json['items'] as $item) {
                if (empty($item['product_id']) || !isset($item['receive_quantity'])) {
                    throw new Exception("Each item must have product_id and receive_quantity");
                }
                
                $receiveItemId = $this->generateUuid();
                $unitPrice = $item['unit_price'] ?? 0;
                
                $sqlItem = "INSERT INTO warehouse_transfer_receive_items 
                           (transfer_receive_item_id, warehouse_transfer_receive_id, product_id, receive_quantity, unit_price)
                           VALUES (:itemId, :receiveId, :productId, :quantity, :unitPrice)";
                
                $stmtItem = $conn->prepare($sqlItem);
                $stmtItem->bindParam(":itemId", $receiveItemId);
                $stmtItem->bindParam(":receiveId", $receiveId);
                $stmtItem->bindParam(":productId", $item['product_id']);
                $stmtItem->bindParam(":quantity", $item['receive_quantity']);
                $stmtItem->bindParam(":unitPrice", $unitPrice);
                $stmtItem->execute();
            }

            // Update transfer status to completed
            $sqlUpdate = "UPDATE warehouse_stock_transfer SET status = 'completed'
                         WHERE warehouse_transfer_id = :transferId";
            $stmtUpdate = $conn->prepare($sqlUpdate);
            $stmtUpdate->bindParam(":transferId", $json['warehouse_transfer_id']);
            $stmtUpdate->execute();

            // Update stock levels at destination warehouse
            $this->updateStockOnReceive($transfer['to_warehouse_id'], $json['items'], $conn);

            $conn->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Transfer received successfully',
                'data' => [
                    'transfer_id' => $json['warehouse_transfer_id'],
                    'receive_id' => $receiveId
                ]
            ]);
        } catch (Exception $e) {
            $conn->rollback();
            echo json_encode([
                'status' => 'error',
                'message' => 'Failed to receive transfer: ' . $e->getMessage()
            ]);
        }
    }

    // Create a return transfer
    function createReturnTransfer($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            if (empty($json['warehouse_transfer_id']) || empty($json['created_by']) || 
                empty($json['reason']) || empty($json['items']) || !is_array($json['items'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required fields: warehouse_transfer_id, created_by, reason, and items are required'
                ]);
                return;
            }

            // Get transfer details including source warehouse
            $sqlCheck = "SELECT from_warehouse_id, to_warehouse_id, status 
                        FROM warehouse_stock_transfer 
                        WHERE warehouse_transfer_id = :transferId";
            $stmtCheck = $conn->prepare($sqlCheck);
            $stmtCheck->bindParam(":transferId", $json['warehouse_transfer_id']);
            $stmtCheck->execute();
            $transfer = $stmtCheck->fetch(PDO::FETCH_ASSOC);
            
            if (!$transfer || $transfer['status'] !== 'completed') {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Transfer does not exist or is not completed'
                ]);
                return;
            }

            // Check if this transfer already has a return to prevent duplication
            $sqlExistingReturn = "SELECT warehouse_transfer_return_id 
                                FROM warehouse_transfer_returns 
                                WHERE warehouse_transfer_id = :transferId";
            $stmtExistingReturn = $conn->prepare($sqlExistingReturn);
            $stmtExistingReturn->bindParam(":transferId", $json['warehouse_transfer_id']);
            $stmtExistingReturn->execute();
            $existingReturn = $stmtExistingReturn->fetch(PDO::FETCH_ASSOC);
            
            if ($existingReturn) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'A return already exists for this transfer'
                ]);
                return;
            }

            $sourceWarehouseId = $transfer['from_warehouse_id'];

            // Create return record
            $returnId = $this->generateUuid();
            
            $sqlReturn = "INSERT INTO warehouse_transfer_returns 
                        (warehouse_transfer_return_id, warehouse_transfer_id, reason, created_by)
                        VALUES (:returnId, :transferId, :reason, :createdBy)";
            
            $stmtReturn = $conn->prepare($sqlReturn);
            $stmtReturn->bindParam(":returnId", $returnId);
            $stmtReturn->bindParam(":transferId", $json['warehouse_transfer_id']);
            $stmtReturn->bindParam(":reason", $json['reason']);
            $stmtReturn->bindParam(":createdBy", $json['created_by']);
            $stmtReturn->execute();

            // Process return items
            foreach ($json['items'] as $item) {
                if (empty($item['product_id']) || empty($item['return_quantity'])) {
                    throw new Exception("Each item must have product_id and return_quantity");
                }

                // Determine stock action based on item condition
                $itemCondition = $item['item_condition'] ?? 'good';
                $stockAction = $item['stock_action'] ?? '';
                
                // If stock action is not provided, determine it based on condition
                if (empty($stockAction)) {
                    $stockAction = ($itemCondition === 'good') ? 'restock' : 'dispose';
                }

                $returnItemId = $this->generateUuid();
                $unitPrice = $item['unit_price'] ?? 0;
                
                $sqlItem = "INSERT INTO warehouse_transfer_return_items 
                        (return_item_id, warehouse_transfer_return_id, product_id, return_quantity, unit_price, item_condition, stock_action)
                        VALUES (:itemId, :returnId, :productId, :quantity, :unitPrice, :condition, :action)";
                
                $stmtItem = $conn->prepare($sqlItem);
                $stmtItem->bindParam(":itemId", $returnItemId);
                $stmtItem->bindParam(":returnId", $returnId);
                $stmtItem->bindParam(":productId", $item['product_id']);
                $stmtItem->bindParam(":quantity", $item['return_quantity']);
                $stmtItem->bindParam(":unitPrice", $unitPrice);
                $stmtItem->bindParam(":condition", $itemCondition);
                $stmtItem->bindParam(":action", $stockAction);
                $stmtItem->execute();

                // Handle stock updates based on condition and action
                $this->handleReturnStockUpdate(
                    $item['product_id'],
                    $item['return_quantity'],
                    $unitPrice,
                    $itemCondition,
                    $stockAction,
                    $sourceWarehouseId,
                    $conn
                );
            }

            $conn->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Return transfer created successfully',
                'data' => [
                    'return_id' => $returnId
                ]
            ]);
        } catch (Exception $e) {
            $conn->rollback();
            echo json_encode([
                'status' => 'error',
                'message' => 'Failed to create return transfer: ' . $e->getMessage()
            ]);
        }
    }

    // Helper function to handle stock updates for returns
    private function handleReturnStockUpdate($productId, $quantity, $unitPrice, $itemCondition, $stockAction, $sourceWarehouseId, $conn) {
        try {
            // If item is in good condition and should be restocked
            if ($itemCondition === 'good' && $stockAction === 'restock') {
                // Add quantity back to source warehouse
                $this->updateWarehouseStock($sourceWarehouseId, $productId, $quantity, $unitPrice, $conn);
            } 
            // If item is damaged and should be disposed OR good but marked for disposal
            elseif (($itemCondition === 'damaged' && $stockAction === 'dispose') || 
                    ($itemCondition === 'good' && $stockAction === 'dispose')) {
                // No stock update needed for disposal - items remain at destination warehouse
                // but are marked as disposed in the return records
                return;
            }
            // If item is damaged but marked for restock (shouldn't happen normally)
            elseif ($itemCondition === 'damaged' && $stockAction === 'restock') {
                throw new Exception("Cannot restock damaged items. Please dispose damaged items instead.");
            }
            
        } catch (Exception $e) {
            throw new Exception("Failed to update stock for return: " . $e->getMessage());
        }
    }


    // Get transfer details
    function getTransferDetails($json) {
        include "connection-pdo.php";

        try {
            $json = json_decode($json, true);
            if (empty($json['warehouse_transfer_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: warehouse_transfer_id'
                ]);
                return;
            }

            $transferId = $json['warehouse_transfer_id'];

            // Get transfer header
            $sqlHeader = "SELECT wst.*, 
                        fw.warehouse_name as from_warehouse_name,
                        tw.warehouse_name as to_warehouse_name,
                        u.full_name as created_by_name
                        FROM warehouse_stock_transfer wst
                        LEFT JOIN warehouses fw ON wst.from_warehouse_id = fw.warehouse_id
                        LEFT JOIN warehouses tw ON wst.to_warehouse_id = tw.warehouse_id
                        LEFT JOIN users u ON wst.created_by = u.user_id
                        WHERE wst.warehouse_transfer_id = :transferId";
            
            $stmtHeader = $conn->prepare($sqlHeader);
            $stmtHeader->bindParam(":transferId", $transferId);
            $stmtHeader->execute();
            $header = $stmtHeader->fetch(PDO::FETCH_ASSOC);
            
            if (!$header) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Transfer not found'
                ]);
                return;
            }

            // Get transfer items
            $sqlItems = "SELECT wsti.*, p.product_name, p.barcode, u.unit_name
                        FROM warehouse_stock_transfer_items wsti
                        LEFT JOIN products p ON wsti.product_id = p.product_id
                        LEFT JOIN units u ON p.unit_id = u.unit_id
                        WHERE wsti.warehouse_transfer_id = :transferId";
            
            $stmtItems = $conn->prepare($sqlItems);
            $stmtItems->bindParam(":transferId", $transferId);
            $stmtItems->execute();
            $items = $stmtItems->fetchAll(PDO::FETCH_ASSOC);

            // Get receive details (if any)
            $receiveDetails = $this->getTransferReceiveDetails($transferId, $conn);

            echo json_encode([
                'status' => 'success',
                'message' => 'Transfer details retrieved successfully',
                'data' => [
                    'header' => $header,
                    'items' => $items,
                    'receive_details' => $receiveDetails
                ]
            ]);
        } catch (Exception $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Failed to get transfer details: ' . $e->getMessage()
            ]);
        }
    }

    // Helper function to get transfer receive details
    private function getTransferReceiveDetails($transferId, $conn) {
        $receiveDetails = [];
        
        try {
            // Get receive header - Fixed: removed the undefined received_by field
            $sqlReceive = "SELECT wtr.* 
                        FROM warehouse_transfer_receive wtr
                        WHERE wtr.warehouse_transfer_id = :transferId
                        ORDER BY wtr.received_date DESC, wtr.created_at DESC
                        LIMIT 1";
            
            $stmtReceive = $conn->prepare($sqlReceive);
            $stmtReceive->bindParam(":transferId", $transferId);
            $stmtReceive->execute();
            $receiveHeader = $stmtReceive->fetch(PDO::FETCH_ASSOC);
            
            if ($receiveHeader) {
                $receiveDetails['header'] = $receiveHeader;
                
                // Get receive items
                $sqlReceiveItems = "SELECT wtri.*, p.product_name, p.barcode, u.unit_name
                                FROM warehouse_transfer_receive_items wtri
                                LEFT JOIN products p ON wtri.product_id = p.product_id
                                LEFT JOIN units u ON p.unit_id = u.unit_id
                                WHERE wtri.warehouse_transfer_receive_id = :receiveId";
                
                $stmtReceiveItems = $conn->prepare($sqlReceiveItems);
                $stmtReceiveItems->bindParam(":receiveId", $receiveHeader['warehouse_transfer_receive_id']);
                $stmtReceiveItems->execute();
                $receiveItems = $stmtReceiveItems->fetchAll(PDO::FETCH_ASSOC);
                
                $receiveDetails['items'] = $receiveItems;
                
                // Calculate summary
                $totalReceivedQuantity = 0;
                $totalReceivedValue = 0;
                
                foreach ($receiveItems as $item) {
                    $totalReceivedQuantity += $item['receive_quantity'];
                    $totalReceivedValue += ($item['receive_quantity'] * $item['unit_price']);
                }
                
                $receiveDetails['summary'] = [
                    'total_received_quantity' => $totalReceivedQuantity,
                    'total_received_value' => number_format($totalReceivedValue, 2),
                    'items_count' => count($receiveItems)
                ];
            }
            
        } catch (Exception $e) {
            // If there's an error getting receive details, just return empty array
            error_log("Error getting receive details: " . $e->getMessage());
        }
        
        return $receiveDetails;
    }

    // Get all transfer requests where a warehouse is the SOURCE
    function getSourceTransferRequests($json) {
        include "connection-pdo.php";

        try {
            $json = json_decode($json, true);
            if (empty($json['warehouse_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: warehouse_id'
                ]);
                return;
            }

            $warehouseId = $json['warehouse_id'];
            $statusFilter = $json['status'] ?? null;

            $sql = "SELECT 
                    wst.*,
                    fw.warehouse_name as from_warehouse_name,
                    tw.warehouse_name as to_warehouse_name,
                    creator.full_name as created_by_name
                FROM warehouse_stock_transfer wst
                LEFT JOIN warehouses fw ON wst.from_warehouse_id = fw.warehouse_id
                LEFT JOIN warehouses tw ON wst.to_warehouse_id = tw.warehouse_id
                LEFT JOIN users creator ON wst.created_by = creator.user_id
                WHERE wst.from_warehouse_id = :warehouseId";
            
            if ($statusFilter) {
                $sql .= " AND wst.status = :status";
            }
            
            $sql .= " ORDER BY wst.requested_date DESC, wst.created_at DESC";

            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":warehouseId", $warehouseId);
            
            if ($statusFilter) {
                $stmt->bindParam(":status", $statusFilter);
            }
            
            $stmt->execute();
            $transfers = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Get items for each transfer
            foreach ($transfers as &$transfer) {
                $sqlItems = "SELECT 
                            wsti.*,
                            p.product_name,
                            p.barcode,
                            u.unit_name,
                            cat.category_name,
                            brand.brand_name
                        FROM warehouse_stock_transfer_items wsti
                        LEFT JOIN products p ON wsti.product_id = p.product_id
                        LEFT JOIN units u ON p.unit_id = u.unit_id
                        LEFT JOIN categories cat ON p.category_id = cat.category_id
                        LEFT JOIN brands brand ON p.brand_id = brand.brand_id
                        WHERE wsti.warehouse_transfer_id = :transferId";
                
                $stmtItems = $conn->prepare($sqlItems);
                $stmtItems->bindParam(":transferId", $transfer['warehouse_transfer_id']);
                $stmtItems->execute();
                $transfer['items'] = $stmtItems->fetchAll(PDO::FETCH_ASSOC);
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Source transfer requests retrieved successfully',
                'data' => [
                    'transfers' => $transfers,
                    'total_count' => count($transfers)
                ]
            ]);

        } catch (Exception $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Failed to get source transfer requests: ' . $e->getMessage()
            ]);
        }
    }

    // Get all transfer requests where a warehouse is the DESTINATION
    // function getDestinationTransferRequests($json) {
    //     include "connection-pdo.php";

    //     try {
    //         $json = json_decode($json, true);
    //         if (empty($json['warehouse_id'])) {
    //             echo json_encode([
    //                 'status' => 'error',
    //                 'message' => 'Missing required field: warehouse_id'
    //             ]);
    //             return;
    //         }

    //         $warehouseId = $json['warehouse_id'];
    //         $statusFilter = $json['status'] ?? null;

    //         $sql = "SELECT 
    //                 wst.*,
    //                 fw.warehouse_name as from_warehouse_name,
    //                 tw.warehouse_name as to_warehouse_name,
    //                 creator.full_name as created_by_name
    //             FROM warehouse_stock_transfer wst
    //             LEFT JOIN warehouses fw ON wst.from_warehouse_id = fw.warehouse_id
    //             LEFT JOIN warehouses tw ON wst.to_warehouse_id = tw.warehouse_id
    //             LEFT JOIN users creator ON wst.created_by = creator.user_id
    //             WHERE wst.to_warehouse_id = :warehouseId";
            
    //         if ($statusFilter) {
    //             $sql .= " AND wst.status = :status";
    //         }
            
    //         $sql .= " ORDER BY wst.requested_date DESC, wst.created_at DESC";

    //         $stmt = $conn->prepare($sql);
    //         $stmt->bindParam(":warehouseId", $warehouseId);
            
    //         if ($statusFilter) {
    //             $stmt->bindParam(":status", $statusFilter);
    //         }
            
    //         $stmt->execute();
    //         $transfers = $stmt->fetchAll(PDO::FETCH_ASSOC);

    //         // Get items for each transfer
    //         foreach ($transfers as &$transfer) {
    //             $sqlItems = "SELECT 
    //                         wsti.*,
    //                         p.product_name,
    //                         p.barcode,
    //                         u.unit_name,
    //                         cat.category_name,
    //                         brand.brand_name
    //                     FROM warehouse_stock_transfer_items wsti
    //                     LEFT JOIN products p ON wsti.product_id = p.product_id
    //                     LEFT JOIN units u ON p.unit_id = u.unit_id
    //                     LEFT JOIN categories cat ON p.category_id = cat.category_id
    //                     LEFT JOIN brands brand ON p.brand_id = brand.brand_id
    //                     WHERE wsti.warehouse_transfer_id = :transferId";
                
    //             $stmtItems = $conn->prepare($sqlItems);
    //             $stmtItems->bindParam(":transferId", $transfer['warehouse_transfer_id']);
    //             $stmtItems->execute();
    //             $transfer['items'] = $stmtItems->fetchAll(PDO::FETCH_ASSOC);
    //         }

    //         echo json_encode([
    //             'status' => 'success',
    //             'message' => 'Destination transfer requests retrieved successfully',
    //             'data' => [
    //                 'transfers' => $transfers,
    //                 'total_count' => count($transfers)
    //             ]
    //         ]);

    //     } catch (Exception $e) {
    //         echo json_encode([
    //             'status' => 'error',
    //             'message' => 'Failed to get destination transfer requests: ' . $e->getMessage()
    //         ]);
    //     }
    // }
    // Get all transfer requests where a warehouse is the DESTINATION
function getDestinationTransferRequests($json) {
    include "connection-pdo.php";

    try {
        $json = json_decode($json, true);
        if (empty($json['warehouse_id'])) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Missing required field: warehouse_id'
            ]);
            return;
        }

        $warehouseId = $json['warehouse_id'];
        $statusFilter = $json['status'] ?? null;

        $sql = "SELECT 
                wst.*,
                fw.warehouse_name as from_warehouse_name,
                tw.warehouse_name as to_warehouse_name,
                creator.full_name as created_by_name
            FROM warehouse_stock_transfer wst
            LEFT JOIN warehouses fw ON wst.from_warehouse_id = fw.warehouse_id
            LEFT JOIN warehouses tw ON wst.to_warehouse_id = tw.warehouse_id
            LEFT JOIN users creator ON wst.created_by = creator.user_id
            WHERE wst.to_warehouse_id = :warehouseId";
        
        if ($statusFilter) {
            $sql .= " AND wst.status = :status";
        }
        
        $sql .= " ORDER BY wst.requested_date DESC, wst.created_at DESC";

        $stmt = $conn->prepare($sql);
        $stmt->bindParam(":warehouseId", $warehouseId);
        
        if ($statusFilter) {
            $stmt->bindParam(":status", $statusFilter);
        }
        
        $stmt->execute();
        $transfers = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Get items and additional data for each transfer
        foreach ($transfers as &$transfer) {
            // Get transfer items
            $sqlItems = "SELECT 
                        wsti.*,
                        p.product_name,
                        p.barcode,
                        u.unit_name,
                        cat.category_name,
                        brand.brand_name
                    FROM warehouse_stock_transfer_items wsti
                    LEFT JOIN products p ON wsti.product_id = p.product_id
                    LEFT JOIN units u ON p.unit_id = u.unit_id
                    LEFT JOIN categories cat ON p.category_id = cat.category_id
                    LEFT JOIN brands brand ON p.brand_id = brand.brand_id
                    WHERE wsti.warehouse_transfer_id = :transferId";
            
            $stmtItems = $conn->prepare($sqlItems);
            $stmtItems->bindParam(":transferId", $transfer['warehouse_transfer_id']);
            $stmtItems->execute();
            $transfer['items'] = $stmtItems->fetchAll(PDO::FETCH_ASSOC);

            // Initialize additional flags
            $transfer['is_fully_received'] = 0;
            $transfer['quantities_match'] = 0;
            $transfer['has_return'] = 0;

            // Check if there's already a return for this transfer
            $sqlReturn = "SELECT warehouse_transfer_return_id 
                         FROM warehouse_transfer_returns 
                         WHERE warehouse_transfer_id = :transferId";
            $stmtReturn = $conn->prepare($sqlReturn);
            $stmtReturn->bindParam(":transferId", $transfer['warehouse_transfer_id']);
            $stmtReturn->execute();
            $returnExists = $stmtReturn->fetch(PDO::FETCH_ASSOC);
            
            if ($returnExists) {
                $transfer['has_return'] = 1;
            }

            // Only check receive details if transfer is completed
            if ($transfer['status'] === 'completed') {
                // Get receive details
                $sqlReceive = "SELECT wtr.warehouse_transfer_receive_id
                              FROM warehouse_transfer_receive wtr
                              WHERE wtr.warehouse_transfer_id = :transferId
                              ORDER BY wtr.received_date DESC, wtr.created_at DESC
                              LIMIT 1";
                
                $stmtReceive = $conn->prepare($sqlReceive);
                $stmtReceive->bindParam(":transferId", $transfer['warehouse_transfer_id']);
                $stmtReceive->execute();
                $receiveHeader = $stmtReceive->fetch(PDO::FETCH_ASSOC);
                
                if ($receiveHeader) {
                    $transfer['is_fully_received'] = 1;
                    
                    // Get received items to compare quantities
                    $sqlReceiveItems = "SELECT wtri.product_id, wtri.receive_quantity
                                       FROM warehouse_transfer_receive_items wtri
                                       WHERE wtri.warehouse_transfer_receive_id = :receiveId";
                    
                    $stmtReceiveItems = $conn->prepare($sqlReceiveItems);
                    $stmtReceiveItems->bindParam(":receiveId", $receiveHeader['warehouse_transfer_receive_id']);
                    $stmtReceiveItems->execute();
                    $receiveItems = $stmtReceiveItems->fetchAll(PDO::FETCH_ASSOC);
                    
                    // Create a map of received quantities by product_id
                    $receivedQuantities = [];
                    foreach ($receiveItems as $item) {
                        $receivedQuantities[$item['product_id']] = $item['receive_quantity'];
                    }
                    
                    // Check if request and receive quantities match for all items
                    $quantitiesMatch = true;
                    foreach ($transfer['items'] as $requestItem) {
                        $productId = $requestItem['product_id'];
                        $requestQuantity = $requestItem['request_quantity'];
                        $receiveQuantity = $receivedQuantities[$productId] ?? 0;
                        
                        if ($requestQuantity != $receiveQuantity) {
                            $quantitiesMatch = false;
                            break;
                        }
                    }
                    
                    $transfer['quantities_match'] = $quantitiesMatch ? 1 : 0;
                }
            }
        }

        echo json_encode([
            'status' => 'success',
            'message' => 'Destination transfer requests retrieved successfully',
            'data' => [
                'transfers' => $transfers,
                'total_count' => count($transfers)
            ]
        ]);

    } catch (Exception $e) {
        echo json_encode([
            'status' => 'error',
            'message' => 'Failed to get destination transfer requests: ' . $e->getMessage()
        ]);
    }
}

    // Helper function: Deduct stock from source warehouse when dispatch happens
    private function updateStockOnDispatch($transferId, $conn) {
        // Get transfer details
        $sqlTransfer = "SELECT from_warehouse_id 
                        FROM warehouse_stock_transfer 
                        WHERE warehouse_transfer_id = :transferId";
        $stmtTransfer = $conn->prepare($sqlTransfer);
        $stmtTransfer->bindParam(":transferId", $transferId);
        $stmtTransfer->execute();
        $transfer = $stmtTransfer->fetch(PDO::FETCH_ASSOC);
        
        if (!$transfer) return;
        
        // Get transfer items
        $sqlItems = "SELECT product_id, request_quantity, unit_price 
                     FROM warehouse_stock_transfer_items 
                     WHERE warehouse_transfer_id = :transferId";
        $stmtItems = $conn->prepare($sqlItems);
        $stmtItems->bindParam(":transferId", $transferId);
        $stmtItems->execute();
        $items = $stmtItems->fetchAll(PDO::FETCH_ASSOC);
        
        // Update stock at source warehouse (deduct)
        foreach ($items as $item) {
            $this->updateWarehouseStock(
                $transfer['from_warehouse_id'], 
                $item['product_id'], 
                -$item['request_quantity'], 
                $item['unit_price'],
                $conn
            );
        }
    }

    // Helper function: Add stock to destination warehouse (when completed automatically)
    private function updateStockOnCompletion($transferId, $conn) {
        // Get transfer details
        $sqlTransfer = "SELECT to_warehouse_id 
                        FROM warehouse_stock_transfer 
                        WHERE warehouse_transfer_id = :transferId";
        $stmtTransfer = $conn->prepare($sqlTransfer);
        $stmtTransfer->bindParam(":transferId", $transferId);
        $stmtTransfer->execute();
        $transfer = $stmtTransfer->fetch(PDO::FETCH_ASSOC);
        
        if (!$transfer) return;
        
        // Get transfer items
        $sqlItems = "SELECT product_id, request_quantity, unit_price 
                     FROM warehouse_stock_transfer_items 
                     WHERE warehouse_transfer_id = :transferId";
        $stmtItems = $conn->prepare($sqlItems);
        $stmtItems->bindParam(":transferId", $transferId);
        $stmtItems->execute();
        $items = $stmtItems->fetchAll(PDO::FETCH_ASSOC);
        
        // Update stock at destination warehouse (add)
        foreach ($items as $item) {
            $this->updateWarehouseStock(
                $transfer['to_warehouse_id'], 
                $item['product_id'], 
                $item['request_quantity'], 
                $item['unit_price'],
                $conn
            );
        }
    }
        
    // Helper function: Update stock on receive (with actual received quantities)
    private function updateStockOnReceive($warehouseId, $receivedItems, $conn) {
        foreach ($receivedItems as $item) {
            $this->updateWarehouseStock(
                $warehouseId, 
                $item['product_id'], 
                $item['receive_quantity'], 
                $item['unit_price'] ?? 0,
                $conn
            );
        }
    }
    
    // Helper function to update warehouse stock
    private function updateWarehouseStock($warehouseId, $productId, $quantity, $unitPrice, $conn) {
        // Check if stock record exists
        $sqlCheck = "SELECT quantity FROM warehouse_stock 
                     WHERE warehouse_id = :warehouseId AND product_id = :productId";
        $stmtCheck = $conn->prepare($sqlCheck);
        $stmtCheck->bindParam(":warehouseId", $warehouseId);
        $stmtCheck->bindParam(":productId", $productId);
        $stmtCheck->execute();
        $stock = $stmtCheck->fetch(PDO::FETCH_ASSOC);
        
        if ($stock) {
            // Update existing stock
            $newQuantity = $stock['quantity'] + $quantity;
            $sqlUpdate = "UPDATE warehouse_stock SET quantity = :quantity, unit_price = :unitPrice
                         WHERE warehouse_id = :warehouseId AND product_id = :productId";
            $stmtUpdate = $conn->prepare($sqlUpdate);
            $stmtUpdate->bindParam(":quantity", $newQuantity);
            $stmtUpdate->bindParam(":unitPrice", $unitPrice);
            $stmtUpdate->bindParam(":warehouseId", $warehouseId);
            $stmtUpdate->bindParam(":productId", $productId);
            $stmtUpdate->execute();
        } else {
            // Insert new stock record (only if quantity is positive)
            if ($quantity > 0) {
                $sqlInsert = "INSERT INTO warehouse_stock (stock_id, warehouse_id, product_id, quantity, unit_price)
                             VALUES (:stockId, :warehouseId, :productId, :quantity, :unitPrice)";
                $stmtInsert = $conn->prepare($sqlInsert);
                $stockId = $this->generateUuid();
                $stmtInsert->bindParam(":stockId", $stockId);
                $stmtInsert->bindParam(":warehouseId", $warehouseId);
                $stmtInsert->bindParam(":productId", $productId);
                $stmtInsert->bindParam(":quantity", $quantity);
                $stmtInsert->bindParam(":unitPrice", $unitPrice);
                $stmtInsert->execute();
            }
        }
    }

    // Check if a return already exists for a transfer
    function checkReturnExists($json) {
        include "connection-pdo.php";

        try {
            $json = json_decode($json, true);
            if (empty($json['warehouse_transfer_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: warehouse_transfer_id'
                ]);
                return;
            }

            $transferId = $json['warehouse_transfer_id'];

            // Check if return exists for this transfer
            $sql = "SELECT warehouse_transfer_return_id, reason, created_at 
                    FROM warehouse_transfer_returns 
                    WHERE warehouse_transfer_id = :transferId";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":transferId", $transferId);
            $stmt->execute();
            $returnRecord = $stmt->fetch(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Return check completed successfully',
                'data' => [
                    'has_return' => (bool)$returnRecord,
                    'return_details' => $returnRecord ? $returnRecord : null
                ]
            ]);
        } catch (Exception $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Failed to check return exists: ' . $e->getMessage()
            ]);
        }
    }
}

// Handle request method and get parameters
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

$warehouseTransfer = new WarehouseTransfer();

switch($operation){
    case "createTransfer":
        echo $warehouseTransfer->createTransfer($data);
        break;
    case "updateStatus":
        echo $warehouseTransfer->updateStatus($data);
        break;
    case "cancelTransfer":
        echo $warehouseTransfer->cancelTransfer($data);
        break;
    case "receiveTransfer":
        echo $warehouseTransfer->receiveTransfer($data);
        break;
    case "createReturnTransfer":
        echo $warehouseTransfer->createReturnTransfer($data);
        break;
    case "checkReturnExists":
        echo $warehouseTransfer->checkReturnExists($json);
        break;
    case "getTransferDetails":
        echo $warehouseTransfer->getTransferDetails($json);
        break;
    case "getSourceTransfers":
        echo $warehouseTransfer->getSourceTransferRequests($json);
        break;
    case "getDestinationTransfers":
        echo $warehouseTransfer->getDestinationTransferRequests($json);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation'
        ]);
}
?>