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

class POTransaction {
    
    // Create Purchase Order with Auto-Transfer Logic
    function createPOWithAutoTransfer($json) {
        include "connection-pdo.php";
        
        try {
            $conn->beginTransaction();
            
            // Validate required fields
            if (empty($json['supplier_id']) || empty($json['items']) || empty($json['created_by']) || empty($json['target_location_id'])) {
                throw new Exception('Missing required fields: supplier_id, items, created_by, target_location_id');
            }
            
            $order_id = $this->generateUUID();
            
            // Step 1: Create Purchase Order
            $total_amount = 0;
            foreach ($json['items'] as $item) {
                $total_amount += $item['quantity'] * $item['unit_cost'];
            }
            
            $sql = "INSERT INTO purchase_orders (order_id, supplier_id, order_date, total_amount, created_by) 
                    VALUES (:order_id, :supplier_id, :order_date, :total_amount, :created_by)";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute([
                ':order_id' => $order_id,
                ':supplier_id' => $json['supplier_id'],
                ':order_date' => date('Y-m-d'),
                ':total_amount' => $total_amount,
                ':created_by' => $json['created_by']
            ]);
            
            $po_items = [];
            
            foreach ($json['items'] as $item) {
                // Add to PO items
                $order_item_id = $this->generateUUID();
                $total_cost = $item['quantity'] * $item['unit_cost'];
                
                $sql = "INSERT INTO purchase_order_items (order_item_id, order_id, product_id, quantity, unit_cost, total_cost) 
                        VALUES (:order_item_id, :order_id, :product_id, :quantity, :unit_cost, :total_cost)";
                
                $stmt = $conn->prepare($sql);
                $stmt->execute([
                    ':order_item_id' => $order_item_id,
                    ':order_id' => $order_id,
                    ':product_id' => $item['product_id'],
                    ':quantity' => $item['quantity'],
                    ':unit_cost' => $item['unit_cost'],
                    ':total_cost' => $total_cost
                ]);
                
                $po_items[] = [
                    'order_item_id' => $order_item_id,
                    'product_id' => $item['product_id'],
                    'quantity' => $item['quantity'],
                    'unit_cost' => $item['unit_cost']
                ];
                
            }

            $conn->commit();
            
            // Get created PO details
            $po_details = $this->getPODetails($conn, $order_id);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Purchase Order created successfully',
                'data' => [
                    'purchase_order' => $po_details,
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
    
    // Get PO details
    private function getPODetails($conn, $order_id) {
        $sql = "SELECT 
                    po.order_id,
                    po.supplier_id,
                    po.order_date,
                    po.total_amount,
                    po.created_by,
                    s.supplier_name,
                    s.contact_person,
                    s.phone,
                    s.email,
                    s.address,
                    u.full_name as created_by_name
                FROM purchase_orders po
                INNER JOIN suppliers s ON po.supplier_id = s.supplier_id
                INNER JOIN users u ON po.created_by = u.user_id
                WHERE po.order_id = :order_id";
        
        $stmt = $conn->prepare($sql);
        $stmt->execute([':order_id' => $order_id]);
        $po = $stmt->fetch(PDO::FETCH_ASSOC);
        
        // Get PO items
        $sql = "SELECT 
                    poi.order_item_id,
                    poi.product_id,
                    poi.quantity,
                    poi.unit_cost,
                    poi.total_cost,
                    p.product_name,
                    p.barcode
                FROM purchase_order_items poi
                INNER JOIN products p ON poi.product_id = p.product_id
                WHERE poi.order_id = :order_id";
        
        $stmt = $conn->prepare($sql);
        $stmt->execute([':order_id' => $order_id]);
        $po['items'] = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        return $po;
    }
    
    // Add this function to your POTransaction class
    private function updateSupplierProductCost($conn, $supplier_id, $product_id, $new_unit_cost) {
        try {
            // Get or create supplier_product mapping
            $sql = "SELECT supplier_product_id FROM supplier_products 
                    WHERE supplier_id = :supplier_id AND product_id = :product_id";
            $stmt = $conn->prepare($sql);
            $stmt->execute([
                ':supplier_id' => $supplier_id,
                ':product_id' => $product_id
            ]);
            $supplier_product = $stmt->fetch(PDO::FETCH_ASSOC);
            
            $supplier_product_id = null;
            
            if (!$supplier_product) {
                // Create new supplier_product mapping if it doesn't exist
                $supplier_product_id = $this->generateUUID();
                $insert_sql = "INSERT INTO supplier_products (supplier_product_id, supplier_id, product_id) 
                            VALUES (:supplier_product_id, :supplier_id, :product_id)";
                $insert_stmt = $conn->prepare($insert_sql);
                $insert_stmt->execute([
                    ':supplier_product_id' => $supplier_product_id,
                    ':supplier_id' => $supplier_id,
                    ':product_id' => $product_id
                ]);
            } else {
                $supplier_product_id = $supplier_product['supplier_product_id'];
            }
            
            // Get the latest price for this supplier-product combination
            $price_sql = "SELECT supplier_price_id, unit_cost FROM supplier_product_prices 
                        WHERE supplier_product_id = :supplier_product_id 
                        ORDER BY created_at DESC LIMIT 1";
            $price_stmt = $conn->prepare($price_sql);
            $price_stmt->execute([':supplier_product_id' => $supplier_product_id]);
            $latest_price = $price_stmt->fetch(PDO::FETCH_ASSOC);
            
            $new_unit_cost_float = floatval($new_unit_cost);
            $current_unit_cost = $latest_price ? floatval($latest_price['unit_cost']) : 0;
            
            // Only add new price record if there's a significant difference
            if (abs($current_unit_cost - $new_unit_cost_float) > 0.01 || !$latest_price) {
                $new_supplier_price_id = $this->generateUUID();
                $price_insert_sql = "INSERT INTO supplier_product_prices (supplier_price_id, supplier_product_id, unit_cost) 
                                    VALUES (:supplier_price_id, :supplier_product_id, :unit_cost)";
                $price_insert_stmt = $conn->prepare($price_insert_sql);
                $price_insert_stmt->execute([
                    ':supplier_price_id' => $new_supplier_price_id,
                    ':supplier_product_id' => $supplier_product_id,
                    ':unit_cost' => $new_unit_cost_float
                ]);
                
                return [
                    'updated' => true,
                    'supplier_price_id' => $new_supplier_price_id, // Use the generated UUID
                    'old_cost' => $current_unit_cost,
                    'new_cost' => $new_unit_cost_float
                ];
            }
            
            return [
                'updated' => false,
                'supplier_price_id' => $latest_price ? $latest_price['supplier_price_id'] : null,
                'current_cost' => $current_unit_cost
            ];
            
        } catch (Exception $e) {
            error_log("Failed to update supplier product cost: " . $e->getMessage());
            return [
                'updated' => false,
                'error' => $e->getMessage(),
                'supplier_price_id' => null
            ];
        }
    }

    // Fixed receivePOItems function with proper debugging and validation
    function receivePOItems($json) {
        include "connection-pdo.php";
        
        try {
            $conn->beginTransaction();
            
            // Validate required fields
            if (empty($json['order_id']) || empty($json['received_by']) || empty($json['location_id']) || empty($json['items'])) {
                throw new Exception('Missing required fields: order_id, received_by, location_id, items');
            }
            
            // Validate items array
            if (!is_array($json['items']) || count($json['items']) === 0) {
                throw new Exception('Items must be a non-empty array');
            }
            
            $receive_id = $this->generateUUID();
            $supplier_receipt = $this->generateSupplierReceipt($conn);
            $total_amount = 0;
            $price_updates = [];
            
            // Get supplier_id from purchase order
            $supplier_id = $this->getSupplierIdFromPO($conn, $json['order_id']);
            
            if (!$supplier_id) {
                throw new Exception('Could not determine supplier for this purchase order');
            }
            
            // Process each item and validate
            $validated_items = [];
            foreach ($json['items'] as $item) {
                // Validate item structure
                if (empty($item['product_id']) || !isset($item['quantity_receive']) || !isset($item['unit_cost'])) {
                    error_log("Invalid item structure: " . json_encode($item));
                    throw new Exception('Invalid item structure: missing product_id, quantity_receive, or unit_cost');
                }
                
                $product_id = $item['product_id'];
                $quantity_receive = intval($item['quantity_receive']);
                $unit_cost = floatval($item['unit_cost']);
                
                // Skip items with zero quantity
                if ($quantity_receive <= 0) {
                    continue;
                }
                
                // Verify product exists
                $check_sql = "SELECT product_id, product_name FROM products WHERE product_id = :product_id";
                $check_stmt = $conn->prepare($check_sql);
                $check_stmt->execute([':product_id' => $product_id]);
                $product = $check_stmt->fetch(PDO::FETCH_ASSOC);
                
                if (!$product) {
                    throw new Exception("Product not found: {$product_id}");
                }
                
                // Get current supplier cost for comparison
                $current_cost = $this->getCurrentSupplierCost($conn, $supplier_id, $product_id);
                
                // Determine if we need to update the price
                $should_update_price = false;
                $final_unit_cost = $unit_cost;
                
                // Check if there's an updated cost provided
                if (isset($item['updated_unit_cost'])) {
                    $updated_cost = floatval($item['updated_unit_cost']);
                    
                    // If updated cost is different from original, use it
                    if (abs($updated_cost - $unit_cost) > 0.01) {
                        $final_unit_cost = $updated_cost;
                        $should_update_price = true;
                    }
                }
                
                // If no current cost exists OR if final cost differs from current cost
                if ($current_cost === null || abs(floatval($current_cost) - $final_unit_cost) > 0.01) {
                    $should_update_price = true;
                    
                    // Update supplier product cost
                    $price_result = $this->updateSupplierProductCost(
                        $conn,
                        $supplier_id,
                        $product_id,
                        $final_unit_cost
                    );
                    
                    if ($price_result['updated']) {
                        $price_updates[] = [
                            'product_id' => $product_id,
                            'product_name' => $product['product_name'],
                            'old_cost' => $price_result['old_cost'],
                            'new_cost' => $price_result['new_cost']
                        ];
                    }
                }
                
                // Add validated item
                $validated_items[] = [
                    'product_id' => $product_id,
                    'quantity_receive' => $quantity_receive,
                    'unit_cost' => $final_unit_cost
                ];
                
                $total_amount += $quantity_receive * $final_unit_cost;
            }
            
            if (empty($validated_items)) {
                throw new Exception('No valid items to receive');
            }
            
            // Create receive record
            $sql = "INSERT INTO stock_receive (receive_id, supplier_receipt, order_id, receive_date, supplier_id, location_id, received_by, total_amount) 
                    VALUES (:receive_id, :supplier_receipt, :order_id, :receive_date, :supplier_id, :location_id, :received_by, :total_amount)";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute([
                ':receive_id' => $receive_id,
                ':supplier_receipt' => $supplier_receipt,
                ':order_id' => $json['order_id'],
                ':receive_date' => date('Y-m-d'),
                ':supplier_id' => $supplier_id,
                ':location_id' => $json['location_id'],
                ':received_by' => $json['received_by'],
                ':total_amount' => $total_amount
            ]);

            // Add received items and update stock
            foreach ($validated_items as $item) {
                $receive_item_id = $this->generateUUID();
                
                // Insert receive item
                $sql = "INSERT INTO stock_receive_items (receive_item_id, receive_id, product_id, quantity_receive, unit_cost) 
                        VALUES (:receive_item_id, :receive_id, :product_id, :quantity_receive, :unit_cost)";
                
                $stmt = $conn->prepare($sql);
                $stmt->execute([
                    ':receive_item_id' => $receive_item_id,
                    ':receive_id' => $receive_id,
                    ':product_id' => $item['product_id'],
                    ':quantity_receive' => $item['quantity_receive'],
                    ':unit_cost' => $item['unit_cost']
                ]);
                
                // Update location stock
                $sql = "INSERT INTO location_stock (stock_id, location_id, product_id, stock_quantity, unit_price) 
                        VALUES (:stock_id, :location_id, :product_id, :quantity, :unit_price)
                        ON DUPLICATE KEY UPDATE 
                        stock_quantity = stock_quantity + VALUES(stock_quantity),
                        unit_price = VALUES(unit_price)";
                
                $stmt = $conn->prepare($sql);
                $stmt->execute([
                    ':stock_id' => $this->generateUUID(),
                    ':location_id' => $json['location_id'],
                    ':product_id' => $item['product_id'],
                    ':quantity' => $item['quantity_receive'],
                    ':unit_price' => $item['unit_cost']
                ]);
            }
                        
            $conn->commit();
            
            echo json_encode([
                'status' => 'success',
                'message' => 'PO items received and stock updated successfully',
                'data' => [
                    'receive_id' => $receive_id,
                    'supplier_receipt' => $supplier_receipt,
                    'auto_generated_receipt' => true,
                    'items_received' => count($validated_items),
                    'price_updates_count' => count($price_updates),
                    'price_updates' => $price_updates
                ]
            ]);
            
        } catch (Exception $e) {
            $conn->rollback();
            error_log("Error in receivePOItems: " . $e->getMessage());
            error_log("JSON data: " . json_encode($json));
            echo json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }

    // Get current supplier cost for a product
    private function getCurrentSupplierCost($conn, $supplier_id, $product_id) {
        $sql = "SELECT spp.unit_cost 
                FROM supplier_product_prices spp
                INNER JOIN supplier_products sp ON spp.supplier_product_id = sp.supplier_product_id
                WHERE sp.supplier_id = :supplier_id 
                AND sp.product_id = :product_id
                AND sp.is_active = 1
                ORDER BY spp.created_at DESC 
                LIMIT 1";
        
        $stmt = $conn->prepare($sql);
        $stmt->execute([
            ':supplier_id' => $supplier_id,
            ':product_id' => $product_id
        ]);
        
        $result = $stmt->fetch(PDO::FETCH_ASSOC);
        return $result ? $result['unit_cost'] : null;
    }


    // Generate unique supplier receipt number
    private function generateSupplierReceipt($conn) {
        $prefix = "SR"; // Supplier Receipt prefix
        $year = date('Y');
        
        // Get the latest receipt number for this year
        $sql = "SELECT supplier_receipt FROM stock_receive 
                WHERE supplier_receipt LIKE :pattern 
                ORDER BY supplier_receipt DESC LIMIT 1";
        
        $stmt = $conn->prepare($sql);
        $pattern = $prefix . $year . '%';
        $stmt->execute([':pattern' => $pattern]);
        $result = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if ($result) {
            // Extract the numeric part and increment
            $last_number = (int) substr($result['supplier_receipt'], strlen($prefix . $year));
            $new_number = $last_number + 1;
        } else {
            // First receipt of the year
            $new_number = 1;
        }
        
        // Format with leading zeros (e.g., SR20240001)
        return $prefix . $year . str_pad($new_number, 4, '0', STR_PAD_LEFT);
    }

    // Get supplier ID from purchase order
    private function getSupplierIdFromPO($conn, $order_id) {
        $sql = "SELECT supplier_id FROM purchase_orders WHERE order_id = :order_id";
        $stmt = $conn->prepare($sql);
        $stmt->execute([':order_id' => $order_id]);
        $result = $stmt->fetch(PDO::FETCH_ASSOC);
        
        return $result ? $result['supplier_id'] : null;
    }
    
    // Get PO list
    function getPOList($json) {
        include "connection-pdo.php";
        
        try {
            $filters = [];
            $params = [];
            
            if (!empty($json['supplier_id'])) {
                $filters[] = "po.supplier_id = :supplier_id";
                $params[':supplier_id'] = $json['supplier_id'];
            }
            
            if (!empty($json['date_from'])) {
                $filters[] = "po.order_date >= :date_from";
                $params[':date_from'] = $json['date_from'];
            }
            
            if (!empty($json['date_to'])) {
                $filters[] = "po.order_date <= :date_to";
                $params[':date_to'] = $json['date_to'];
            }
            
            $whereClause = !empty($filters) ? "WHERE " . implode(" AND ", $filters) : "";
            
            $sql = "SELECT 
                        po.order_id,
                        po.supplier_id,
                        po.order_date,
                        po.total_amount,
                        po.created_at,
                        s.supplier_name,
                        u.full_name as created_by_name,
                        COUNT(poi.order_item_id) as items_count,
                        COALESCE(received_count.received_items, 0) as received_items
                    FROM purchase_orders po
                    INNER JOIN suppliers s ON po.supplier_id = s.supplier_id
                    INNER JOIN users u ON po.created_by = u.user_id
                    LEFT JOIN purchase_order_items poi ON po.order_id = poi.order_id
                    LEFT JOIN (
                        SELECT sr.order_id, COUNT(sri.receive_item_id) as received_items
                        FROM stock_receive sr
                        INNER JOIN stock_receive_items sri ON sr.receive_id = sri.receive_id
                        GROUP BY sr.order_id
                    ) received_count ON po.order_id = received_count.order_id
                    $whereClause
                    GROUP BY po.order_id
                    ORDER BY po.created_at DESC";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $pos = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Purchase orders retrieved successfully',
                'data' => $pos
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
    
    // Get PO details by ID
    function getPOById($json) {
        include "connection-pdo.php";
        
        try {
            if (empty($json['order_id'])) {
                throw new Exception('Missing required field: order_id');
            }
            
            $po_details = $this->getPODetails($conn, $json['order_id']);
            
            if (!$po_details) {
                throw new Exception('Purchase order not found');
            }
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Purchase order details retrieved successfully',
                'data' => $po_details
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

$po = new POTransaction();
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
    case "createPOWithAutoTransfer":
        echo $po->createPOWithAutoTransfer($data);
        break;
    case "receivePOItems":
        echo $po->receivePOItems($data);
        break;
    case "getPOList":
        echo $po->getPOList($data);
        break;
    case "getPOById":
        echo $po->getPOById($data);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation',
            'available_operations' => [
                'createPOWithAutoTransfer',
                'receivePOItems',
                'getPOList',
                'getPOById'
            ]
        ]);
}