<?php
header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

class PurchaseReturns {
    private function generateUuid() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }

    // Search for supplier receipts to base returns on
    function searchSupplierReceipts($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            if (empty($data['search_term'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: search_term'
                ]);
                return;
            }
            
            $searchTerm = $data['search_term'];
            $page = isset($data['page']) ? max(1, (int)$data['page']) : 1;
            $limit = isset($data['limit']) ? max(1, (int)$data['limit']) : 20;
            $offset = ($page - 1) * $limit;
            
            // Build search conditions
            $whereConditions = [];
            $params = [];
            
            // Search in supplier receipt number
            $whereConditions[] = "sr.supplier_receipt LIKE :search_term";
            $params[':search_term'] = '%' . $searchTerm . '%';
            
            // Add additional filters if provided
            if (!empty($data['supplier_id'])) {
                $whereConditions[] = "sr.supplier_id = :supplier_id";
                $params[':supplier_id'] = $data['supplier_id'];
            }
            
            if (!empty($data['location_id'])) {
                $whereConditions[] = "sr.location_id = :location_id";
                $params[':location_id'] = $data['location_id'];
            }
            
            if (!empty($data['date_from'])) {
                $whereConditions[] = "sr.receive_date >= :date_from";
                $params[':date_from'] = $data['date_from'];
            }
            
            if (!empty($data['date_to'])) {
                $whereConditions[] = "sr.receive_date <= :date_to";
                $params[':date_to'] = $data['date_to'];
            }
            
            $whereClause = "WHERE " . implode(" AND ", $whereConditions);
            
            // Get total count
            $countSql = "SELECT COUNT(*) as total FROM stock_receive sr $whereClause";
            $countStmt = $conn->prepare($countSql);
            foreach ($params as $key => $value) {
                $countStmt->bindValue($key, $value);
            }
            $countStmt->execute();
            $totalResult = $countStmt->fetch(PDO::FETCH_ASSOC);
            $totalRecords = $totalResult['total'];
            
            // Get receipt data with items
            $sql = "SELECT 
                    sr.receive_id,
                    sr.supplier_receipt,
                    sr.receive_date,
                    sr.supplier_id,
                    s.supplier_name,
                    sr.location_id,
                    l.location_name,
                    sr.received_by,
                    u.full_name as received_by_name,
                    sr.total_amount,
                    sr.created_at,
                    -- Check if there are any existing returns for this receipt
                    COALESCE(pr_summary.total_returned_amount, 0) as total_returned_amount,
                    (sr.total_amount - COALESCE(pr_summary.total_returned_amount, 0)) as available_for_return
                FROM stock_receive sr
                LEFT JOIN suppliers s ON sr.supplier_id = s.supplier_id
                LEFT JOIN locations l ON sr.location_id = l.location_id
                LEFT JOIN users u ON sr.received_by = u.user_id
                LEFT JOIN (
                    SELECT 
                        pr.receive_id,
                        SUM(pr.total_amount) as total_returned_amount
                    FROM purchase_returns pr
                    WHERE pr.receive_id IS NOT NULL
                    GROUP BY pr.receive_id
                ) pr_summary ON sr.receive_id = pr_summary.receive_id
                $whereClause
                ORDER BY sr.receive_date DESC, sr.created_at DESC
                LIMIT :limit OFFSET :offset";
            
            $stmt = $conn->prepare($sql);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
            $stmt->execute();
            $receipts = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Supplier receipts found successfully',
                'data' => $receipts,
                'pagination' => [
                    'page' => $page,
                    'limit' => $limit,
                    'total_records' => $totalRecords,
                    'total_pages' => ceil($totalRecords / $limit)
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get receipt details with items for creating return
    function getReceiptForReturn($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            if (empty($data['receive_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: receive_id'
                ]);
                return;
            }
            
            $receiveId = $data['receive_id'];
            
            // Get receipt header information
            $receiptSql = "SELECT 
                    sr.receive_id,
                    sr.supplier_receipt,
                    sr.receive_date,
                    sr.supplier_id,
                    s.supplier_name,
                    s.contact_person,
                    s.phone as supplier_phone,
                    s.email as supplier_email,
                    sr.location_id,
                    l.location_name,
                    sr.received_by,
                    u.full_name as received_by_name,
                    sr.total_amount,
                    sr.created_at
                FROM stock_receive sr
                LEFT JOIN suppliers s ON sr.supplier_id = s.supplier_id
                LEFT JOIN locations l ON sr.location_id = l.location_id
                LEFT JOIN users u ON sr.received_by = u.user_id
                WHERE sr.receive_id = :receive_id";
            
            $receiptStmt = $conn->prepare($receiptSql);
            $receiptStmt->bindValue(':receive_id', $receiveId);
            $receiptStmt->execute();
            $receipt = $receiptStmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$receipt) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Receipt not found'
                ]);
                return;
            }
            
            // Get receipt items with return history
            $itemsSql = "SELECT 
                    sri.receive_item_id,
                    sri.product_id,
                    p.product_name,
                    p.barcode,
                    b.brand_name,
                    u.unit_name,
                    sri.quantity_receive,
                    sri.unit_cost,
                    (sri.quantity_receive * sri.unit_cost) as total_cost,
                    -- Calculate total returned quantity for this item
                    COALESCE(return_summary.total_returned_qty, 0) as total_returned_qty,
                    (sri.quantity_receive - COALESCE(return_summary.total_returned_qty, 0)) as available_qty,
                    sri.created_at
                FROM stock_receive_items sri
                LEFT JOIN products p ON sri.product_id = p.product_id
                LEFT JOIN brands b ON p.brand_id = b.brand_id
                LEFT JOIN units u ON p.unit_id = u.unit_id
                LEFT JOIN (
                    SELECT 
                        sri_sub.product_id,
                        SUM(pri.quantity_return) as total_returned_qty
                    FROM purchase_return_items pri
                    JOIN purchase_returns pr ON pri.purchase_return_id = pr.purchase_return_id
                    JOIN stock_receive_items sri_sub ON sri_sub.product_id = pri.product_id
                    WHERE pr.receive_id = :receive_id
                    GROUP BY sri_sub.product_id
                ) return_summary ON sri.product_id = return_summary.product_id
                WHERE sri.receive_id = :receive_id
                ORDER BY p.product_name";
            
            $itemsStmt = $conn->prepare($itemsSql);
            $itemsStmt->bindValue(':receive_id', $receiveId);
            $itemsStmt->execute();
            $items = $itemsStmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Get existing return history for this receipt
            $returnsSql = "SELECT 
                    pr.purchase_return_id,
                    pr.return_date,
                    pr.total_amount,
                    pr.reason,
                    u.full_name as returned_by_name
                FROM purchase_returns pr
                LEFT JOIN users u ON pr.returned_by = u.user_id
                WHERE pr.receive_id = :receive_id
                ORDER BY pr.return_date DESC";
            
            $returnsStmt = $conn->prepare($returnsSql);
            $returnsStmt->bindValue(':receive_id', $receiveId);
            $returnsStmt->execute();
            $existingReturns = $returnsStmt->fetchAll(PDO::FETCH_ASSOC);
            
            $receipt['items'] = $items;
            $receipt['existing_returns'] = $existingReturns;
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Receipt details retrieved successfully',
                'data' => $receipt
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Create new purchase return
    function createPurchaseReturn($json) {
        include "connection-pdo.php";
        
        try {
            $conn->beginTransaction();
            $data = json_decode($json, true);
            
            // Validate required fields
            $requiredFields = ['receive_id', 'supplier_id', 'location_id', 'returned_by', 'return_items'];
            foreach ($requiredFields as $field) {
                if (empty($data[$field])) {
                    throw new Exception("Missing required field: $field");
                }
            }
            
            if (empty($data['return_items']) || !is_array($data['return_items'])) {
                throw new Exception("Return items must be a non-empty array");
            }
            
            $returnId = $this->generateUuid();
            $receiveId = $data['receive_id'];
            $supplierId = $data['supplier_id'];
            $locationId = $data['location_id'];
            $returnedBy = $data['returned_by'];
            $returnDate = isset($data['return_date']) ? $data['return_date'] : date('Y-m-d');
            $reason = isset($data['reason']) ? $data['reason'] : '';
            
            // Validate that receive_id exists
            $receiveCheck = $conn->prepare("SELECT receive_id FROM stock_receive WHERE receive_id = ?");
            $receiveCheck->execute([$receiveId]);
            if (!$receiveCheck->fetch()) {
                throw new Exception("Invalid receive_id");
            }
            
            $totalAmount = 0;
            $validItems = [];
            
            // Validate items and calculate total
            foreach ($data['return_items'] as $item) {
                if (empty($item['product_id']) || empty($item['quantity_return']) || empty($item['unit_cost'])) {
                    throw new Exception("Each return item must have product_id, quantity_return, and unit_cost");
                }
                
                $productId = $item['product_id'];
                $quantityReturn = (int)$item['quantity_return'];
                $unitCost = (float)$item['unit_cost'];
                
                if ($quantityReturn <= 0) {
                    throw new Exception("Return quantity must be greater than 0");
                }
                
                if ($unitCost < 0) {
                    throw new Exception("Unit cost cannot be negative");
                }
                
                // Check if product was in the original receipt
                $productCheck = $conn->prepare("
                    SELECT sri.quantity_receive, sri.unit_cost
                    FROM stock_receive_items sri
                    WHERE sri.receive_id = ? AND sri.product_id = ?
                ");
                $productCheck->execute([$receiveId, $productId]);
                $originalItem = $productCheck->fetch(PDO::FETCH_ASSOC);
                
                if (!$originalItem) {
                    throw new Exception("Product not found in original receipt");
                }
                
                // Check available quantity (original - already returned)
                $returnedCheck = $conn->prepare("
                    SELECT COALESCE(SUM(pri.quantity_return), 0) as total_returned
                    FROM purchase_return_items pri
                    JOIN purchase_returns pr ON pri.purchase_return_id = pr.purchase_return_id
                    WHERE pr.receive_id = ? AND pri.product_id = ?
                ");
                $returnedCheck->execute([$receiveId, $productId]);
                $returnedResult = $returnedCheck->fetch(PDO::FETCH_ASSOC);
                $totalReturned = $returnedResult['total_returned'];
                
                $availableQty = $originalItem['quantity_receive'] - $totalReturned;
                
                if ($quantityReturn > $availableQty) {
                    throw new Exception("Return quantity exceeds available quantity for product");
                }
                
                $totalCost = $quantityReturn * $unitCost;
                $totalAmount += $totalCost;
                
                $validItems[] = [
                    'product_id' => $productId,
                    'quantity_return' => $quantityReturn,
                    'unit_cost' => $unitCost,
                    'total_cost' => $totalCost
                ];
            }
            
            // Insert purchase return header
            $insertReturnSql = "INSERT INTO purchase_returns 
                (purchase_return_id, supplier_id, receive_id, return_date, location_id, reason, returned_by, total_amount, created_at) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())";
            
            $insertReturnStmt = $conn->prepare($insertReturnSql);
            $insertReturnStmt->execute([
                $returnId, $supplierId, $receiveId, $returnDate, $locationId, $reason, $returnedBy, $totalAmount
            ]);
            
            // Insert return items
            $insertItemSql = "INSERT INTO purchase_return_items 
                (purchase_return_item_id, purchase_return_id, product_id, quantity_return, unit_cost, total_cost) 
                VALUES (?, ?, ?, ?, ?, ?)";
            
            $insertItemStmt = $conn->prepare($insertItemSql);
            
            foreach ($validItems as $item) {
                $itemId = $this->generateUuid();
                $insertItemStmt->execute([
                    $itemId,
                    $returnId,
                    $item['product_id'],
                    $item['quantity_return'],
                    $item['unit_cost'],
                    $item['total_cost']
                ]);
                
                // Update location stock (subtract returned quantity)
                $updateStockSql = "UPDATE location_stock 
                    SET stock_quantity = stock_quantity - ?, 
                        last_updated = NOW() 
                    WHERE location_id = ? AND product_id = ?";
                
                $updateStockStmt = $conn->prepare($updateStockSql);
                $updateStockStmt->execute([
                    $item['quantity_return'],
                    $locationId,
                    $item['product_id']
                ]);
            }
            
            $conn->commit();
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Purchase return created successfully',
                'data' => [
                    'purchase_return_id' => $returnId,
                    'total_amount' => $totalAmount,
                    'total_items' => count($validItems)
                ]
            ]);
            
        } catch (Exception $e) {
            $conn->rollBack();
            echo json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        } catch (PDOException $e) {
            $conn->rollBack();
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get all purchase returns with filters
    function getAllPurchaseReturns($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            $page = isset($data['page']) ? max(1, (int)$data['page']) : 1;
            $limit = isset($data['limit']) ? max(1, (int)$data['limit']) : 50;
            $offset = ($page - 1) * $limit;
            
            $whereConditions = [];
            $params = [];
            
            // Add filters
            if (!empty($data['supplier_id'])) {
                $whereConditions[] = "pr.supplier_id = :supplier_id";
                $params[':supplier_id'] = $data['supplier_id'];
            }
            
            if (!empty($data['location_id'])) {
                $whereConditions[] = "pr.location_id = :location_id";
                $params[':location_id'] = $data['location_id'];
            }
            
            if (!empty($data['start_date'])) {
                $whereConditions[] = "pr.return_date >= :start_date";
                $params[':start_date'] = $data['start_date'];
            }
            
            if (!empty($data['end_date'])) {
                $whereConditions[] = "pr.return_date <= :end_date";
                $params[':end_date'] = $data['end_date'];
            }
            
            if (!empty($data['supplier_receipt'])) {
                $whereConditions[] = "sr.supplier_receipt LIKE :supplier_receipt";
                $params[':supplier_receipt'] = '%' . $data['supplier_receipt'] . '%';
            }
            
            $whereClause = "";
            if (!empty($whereConditions)) {
                $whereClause = "WHERE " . implode(" AND ", $whereConditions);
            }
            
            // Get total count
            $countSql = "SELECT COUNT(*) as total 
                FROM purchase_returns pr 
                LEFT JOIN stock_receive sr ON pr.receive_id = sr.receive_id
                $whereClause";
            $countStmt = $conn->prepare($countSql);
            foreach ($params as $key => $value) {
                $countStmt->bindValue($key, $value);
            }
            $countStmt->execute();
            $totalResult = $countStmt->fetch(PDO::FETCH_ASSOC);
            $totalRecords = $totalResult['total'];
            
            // Get returns data
            $sql = "SELECT 
                    pr.purchase_return_id,
                    pr.return_date,
                    pr.supplier_id,
                    s.supplier_name,
                    pr.location_id,
                    l.location_name,
                    pr.receive_id,
                    sr.supplier_receipt,
                    pr.reason,
                    pr.returned_by,
                    u.full_name as returned_by_name,
                    pr.total_amount,
                    pr.created_at,
                    (SELECT COUNT(*) FROM purchase_return_items pri WHERE pri.purchase_return_id = pr.purchase_return_id) as item_count
                FROM purchase_returns pr
                LEFT JOIN suppliers s ON pr.supplier_id = s.supplier_id
                LEFT JOIN locations l ON pr.location_id = l.location_id
                LEFT JOIN stock_receive sr ON pr.receive_id = sr.receive_id
                LEFT JOIN users u ON pr.returned_by = u.user_id
                $whereClause
                ORDER BY pr.return_date DESC, pr.created_at DESC
                LIMIT :limit OFFSET :offset";
            
            $stmt = $conn->prepare($sql);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
            $stmt->execute();
            $returns = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Purchase returns retrieved successfully',
                'data' => $returns,
                'pagination' => [
                    'page' => $page,
                    'limit' => $limit,
                    'total_records' => $totalRecords,
                    'total_pages' => ceil($totalRecords / $limit)
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get purchase return details
    function getPurchaseReturnDetails($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            if (empty($data['purchase_return_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: purchase_return_id'
                ]);
                return;
            }
            
            $returnId = $data['purchase_return_id'];
            
            // Get return header
            $returnSql = "SELECT 
                    pr.purchase_return_id,
                    pr.return_date,
                    pr.supplier_id,
                    s.supplier_name,
                    s.contact_person,
                    s.phone as supplier_phone,
                    s.email as supplier_email,
                    pr.location_id,
                    l.location_name,
                    pr.receive_id,
                    sr.supplier_receipt,
                    sr.receive_date,
                    pr.reason,
                    pr.returned_by,
                    u.full_name as returned_by_name,
                    pr.total_amount,
                    pr.created_at
                FROM purchase_returns pr
                LEFT JOIN suppliers s ON pr.supplier_id = s.supplier_id
                LEFT JOIN locations l ON pr.location_id = l.location_id
                LEFT JOIN stock_receive sr ON pr.receive_id = sr.receive_id
                LEFT JOIN users u ON pr.returned_by = u.user_id
                WHERE pr.purchase_return_id = :purchase_return_id";
            
            $returnStmt = $conn->prepare($returnSql);
            $returnStmt->bindValue(':purchase_return_id', $returnId);
            $returnStmt->execute();
            $returnData = $returnStmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$returnData) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Purchase return not found'
                ]);
                return;
            }
            
            // Get return items
            $itemsSql = "SELECT 
                    pri.purchase_return_item_id,
                    pri.product_id,
                    p.product_name,
                    p.barcode,
                    b.brand_name,
                    u.unit_name,
                    pri.quantity_return,
                    pri.unit_cost,
                    pri.total_cost
                FROM purchase_return_items pri
                LEFT JOIN products p ON pri.product_id = p.product_id
                LEFT JOIN brands b ON p.brand_id = b.brand_id
                LEFT JOIN units u ON p.unit_id = u.unit_id
                WHERE pri.purchase_return_id = :purchase_return_id
                ORDER BY p.product_name";
            
            $itemsStmt = $conn->prepare($itemsSql);
            $itemsStmt->bindValue(':purchase_return_id', $returnId);
            $itemsStmt->execute();
            $items = $itemsStmt->fetchAll(PDO::FETCH_ASSOC);
            
            $returnData['items'] = $items;
            $returnData['item_count'] = count($items);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Purchase return details retrieved successfully',
                'data' => $returnData
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Delete purchase return
    function deletePurchaseReturn($json) {
        include "connection-pdo.php";
        
        try {
            $conn->beginTransaction();
            $data = json_decode($json, true);
            
            if (empty($data['purchase_return_id'])) {
                throw new Exception("Missing required field: purchase_return_id");
            }
            
            $returnId = $data['purchase_return_id'];
            
            // Check if return exists and get details
            $checkSql = "SELECT pr.purchase_return_id, pr.location_id, pr.created_at,
                               pri.product_id, pri.quantity_return
                        FROM purchase_returns pr
                        JOIN purchase_return_items pri ON pr.purchase_return_id = pri.purchase_return_id
                        WHERE pr.purchase_return_id = ?";
            $checkStmt = $conn->prepare($checkSql);
            $checkStmt->execute([$returnId]);
            $returnItems = $checkStmt->fetchAll(PDO::FETCH_ASSOC);
            
            if (empty($returnItems)) {
                throw new Exception("Purchase return not found");
            }
            
            $locationId = $returnItems[0]['location_id'];
            
            // Revert stock changes (add back the returned quantities)
            $revertStockSql = "UPDATE location_stock 
                SET stock_quantity = stock_quantity + ?, 
                    last_updated = NOW() 
                WHERE location_id = ? AND product_id = ?";
            $revertStockStmt = $conn->prepare($revertStockSql);
            
            foreach ($returnItems as $item) {
                $revertStockStmt->execute([
                    $item['quantity_return'],
                    $locationId,
                    $item['product_id']
                ]);
            }
            
            // Delete return items first (due to foreign key constraint)
            $deleteItemsSql = "DELETE FROM purchase_return_items WHERE purchase_return_id = ?";
            $deleteItemsStmt = $conn->prepare($deleteItemsSql);
            $deleteItemsStmt->execute([$returnId]);
            
            // Delete return header
            $deleteReturnSql = "DELETE FROM purchase_returns WHERE purchase_return_id = ?";
            $deleteReturnStmt = $conn->prepare($deleteReturnSql);
            $deleteReturnStmt->execute([$returnId]);
            
            $conn->commit();
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Purchase return deleted successfully'
            ]);
            
        } catch (Exception $e) {
            $conn->rollBack();
            echo json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        } catch (PDOException $e) {
            $conn->rollBack();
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
    
    $json = json_encode($data);
}

$purchaseReturns = new PurchaseReturns();

switch($operation) {
    case "searchSupplierReceipts":
        $purchaseReturns->searchSupplierReceipts($json);
        break;
    case "getReceiptForReturn":
        $purchaseReturns->getReceiptForReturn($json);
        break;
    case "createPurchaseReturn":
        $purchaseReturns->createPurchaseReturn($json);
        break;
    case "getAllPurchaseReturns":
        $purchaseReturns->getAllPurchaseReturns($json);
        break;
    case "getPurchaseReturnDetails":
        $purchaseReturns->getPurchaseReturnDetails($json);
        break;
    case "deletePurchaseReturn":
        $purchaseReturns->deletePurchaseReturn($json);
        break;
    default:
         echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation'
        ]);
}
?>