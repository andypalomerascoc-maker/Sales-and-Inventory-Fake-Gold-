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

class Location {
    private function generateUuid() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }

    // Get all locations with filtering
    function getAllLocations($json) {
        include "connection-pdo.php";

        try {
            $filters = [];
            $params = [];
            
            // Build filter conditions
            if (!empty($json['location_type'])) {
                $filters[] = "l.location_type = :location_type";
                $params[':location_type'] = $json['location_type'];
            }
            
            if (isset($json['is_active'])) {
                $filters[] = "l.is_active = :is_active";
                $params[':is_active'] = $json['is_active'];
            }
            
            $whereClause = !empty($filters) ? "WHERE " . implode(" AND ", $filters) : "";
            
            // Updated query without the join to location_type table
            $sql = "SELECT 
                        l.*,
                        l.location_type as type_name, -- Use the enum value directly
                        CASE 
                            WHEN l.location_type = 'Warehouse' THEN 'Storage facility for inventory'
                            WHEN l.location_type = 'Store' THEN 'Retail location for customer sales'
                            ELSE 'Unknown location type'
                        END as location_type_description
                    FROM locations l
                    $whereClause
                    ORDER BY l.location_type, l.location_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $locations = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Locations retrieved successfully',
                'data' => $locations
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get a specific location
    function getLocation($json) {
        include "connection-pdo.php";
        
        try {
            if (empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            // Updated query without the join to location_type table
            $sql = "SELECT 
                        l.*,
                        l.location_type as type_name, -- Use the enum value directly
                        CASE 
                            WHEN l.location_type = 'Warehouse' THEN 'Storage facility for inventory'
                            WHEN l.location_type = 'Store' THEN 'Retail location for customer sales'
                            ELSE 'Unknown location type'
                        END as location_type_description
                    FROM locations l
                    WHERE l.location_id = :location_id";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":location_id", $json['location_id']);
            $stmt->execute();
            $location = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($location) {
                echo json_encode([
                    'status' => 'success',
                    'message' => 'Location retrieved successfully',
                    'data' => $location
                ]);
            } else {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Location not found'
                ]);
            }
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Create a warehouse (only warehouses can be created/updated)
    function createWarehouse($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            $required = ['location_name', 'address'];
            foreach ($required as $field) {
                if (empty($json[$field])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => "Missing required field: $field"
                    ]);
                    return;
                }
            }

            // Check if this is trying to be set as main warehouse
            $isMain = isset($json['is_main_location']) ? (bool)$json['is_main_location'] : false;
            
            // If trying to set as main, check if another main warehouse exists
            if ($isMain) {
                $checkMainSql = "SELECT COUNT(*) as count FROM locations 
                                WHERE location_type = 'Warehouse' AND is_main_location = 1 AND is_active = 1";
                $checkStmt = $conn->prepare($checkMainSql);
                $checkStmt->execute();
                $mainCount = $checkStmt->fetch(PDO::FETCH_ASSOC)['count'];
                
                if ($mainCount > 0) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'A main warehouse already exists. Only one main warehouse is allowed.'
                    ]);
                    return;
                }
            }

            $locationId = $this->generateUuid();
            $isActive = isset($json['is_active']) ? (bool)$json['is_active'] : true;

            $sql = "INSERT INTO locations (location_id, location_name, location_type, address, is_active, is_main_location) 
                    VALUES (:location_id, :location_name, 'Warehouse', :address, :is_active, :is_main_location)";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":location_id", $locationId);
            $stmt->bindParam(":location_name", $json['location_name']);
            $stmt->bindParam(":address", $json['address']);
            $stmt->bindParam(":is_active", $isActive, PDO::PARAM_BOOL);
            $stmt->bindParam(":is_main_location", $isMain, PDO::PARAM_BOOL);
            $stmt->execute();

            $conn->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Warehouse created successfully',
                'data' => [
                    'location_id' => $locationId,
                    'location_name' => $json['location_name'],
                    'location_type' => 'Warehouse',
                    'address' => $json['address'],
                    'is_active' => $isActive,
                    'is_main_location' => $isMain
                ]
            ]);
        } catch (PDOException $e) {
            $conn->rollback();
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Update a warehouse (only warehouses can be updated)
    function updateWarehouse($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            if (empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            // First check if this is a warehouse
            $checkSql = "SELECT location_type FROM locations WHERE location_id = :location_id";
            $checkStmt = $conn->prepare($checkSql);
            $checkStmt->bindParam(":location_id", $json['location_id']);
            $checkStmt->execute();
            $location = $checkStmt->fetch(PDO::FETCH_ASSOC);

            if (!$location) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Location not found'
                ]);
                return;
            }

            if ($location['location_type'] !== 'Warehouse') {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Only warehouses can be updated. Stores are read-only.'
                ]);
                return;
            }

            // Check if trying to change main warehouse status
            $isMain = isset($json['is_main_location']) ? (bool)$json['is_main_location'] : null;
            
            if ($isMain !== null) {
                // If trying to set as main, check if another main warehouse exists (excluding current one)
                if ($isMain) {
                    $checkMainSql = "SELECT COUNT(*) as count FROM locations 
                                    WHERE location_type = 'Warehouse' 
                                    AND is_main_location = 1 
                                    AND is_active = 1
                                    AND location_id != :location_id";
                    $checkStmt = $conn->prepare($checkMainSql);
                    $checkStmt->bindParam(":location_id", $json['location_id']);
                    $checkStmt->execute();
                    $mainCount = $checkStmt->fetch(PDO::FETCH_ASSOC)['count'];
                    
                    if ($mainCount > 0) {
                        echo json_encode([
                            'status' => 'error',
                            'message' => 'Another main warehouse already exists. Only one main warehouse is allowed.'
                        ]);
                        return;
                    }
                }
            }

            // Build update query dynamically based on provided fields
            $updates = [];
            $params = [':location_id' => $json['location_id']];
            
            if (!empty($json['location_name'])) {
                $updates[] = "location_name = :location_name";
                $params[':location_name'] = $json['location_name'];
            }
            
            if (!empty($json['address'])) {
                $updates[] = "address = :address";
                $params[':address'] = $json['address'];
            }
            
            if (isset($json['is_active'])) {
                $updates[] = "is_active = :is_active";
                $params[':is_active'] = (bool)$json['is_active'];
            }
            
            if ($isMain !== null) {
                $updates[] = "is_main_location = :is_main_location";
                $params[':is_main_location'] = $isMain;
            }

            if (empty($updates)) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'No fields to update'
                ]);
                return;
            }

            $sql = "UPDATE locations SET " . implode(", ", $updates) . ", updated_at = CURRENT_TIMESTAMP 
                    WHERE location_id = :location_id AND location_type = 'Warehouse'";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);

            $conn->commit();

            if ($stmt->rowCount() > 0) {
                echo json_encode([
                    'status' => 'success',
                    'message' => 'Warehouse updated successfully'
                ]);
            } else {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'No changes made or warehouse not found'
                ]);
            }
        } catch (PDOException $e) {
            $conn->rollback();
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get all warehouses
    function getWarehouses($json) {
        include "connection-pdo.php";

        try {
            $isActive = isset($json['is_active']) ? (bool)$json['is_active'] : null;
            
            $sql = "SELECT * FROM locations WHERE location_type = 'Warehouse'";
            
            if ($isActive !== null) {
                $sql .= " AND is_active = :is_active";
            }
            
            $sql .= " ORDER BY is_main_location DESC, location_name";
            
            $stmt = $conn->prepare($sql);
            
            if ($isActive !== null) {
                $stmt->bindParam(":is_active", $isActive, PDO::PARAM_BOOL);
            }
            
            $stmt->execute();
            $warehouses = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Warehouses retrieved successfully',
                'data' => $warehouses
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get all stores
    function getStores($json) {
        include "connection-pdo.php";

        try {
            $isActive = isset($json['is_active']) ? (bool)$json['is_active'] : null;
            
            $sql = "SELECT * FROM locations WHERE location_type = 'Store'";
            
            if ($isActive !== null) {
                $sql .= " AND is_active = :is_active";
            }
            
            $sql .= " ORDER BY location_name";
            
            $stmt = $conn->prepare($sql);
            
            if ($isActive !== null) {
                $stmt->bindParam(":is_active", $isActive, PDO::PARAM_BOOL);
            }
            
            $stmt->execute();
            $stores = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Stores retrieved successfully',
                'data' => $stores
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get main warehouse
    function getMainWarehouse() {
        include "connection-pdo.php";

        try {
            $sql = "SELECT * FROM locations 
                    WHERE location_type = 'Warehouse' 
                    AND is_main_location = 1 
                    AND is_active = 1
                    LIMIT 1";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute();
            $warehouse = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($warehouse) {
                echo json_encode([
                    'status' => 'success',
                    'message' => 'Main warehouse retrieved successfully',
                    'data' => $warehouse
                ]);
            } else {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'No main warehouse found'
                ]);
            }
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Search locations
    function searchLocations($json) {
        include "connection-pdo.php";
        
        try {
            if (empty($json['search_term'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: search_term'
                ]);
                return;
            }

            $searchTerm = '%' . $json['search_term'] . '%';
            $locationType = isset($json['location_type']) ? $json['location_type'] : null;
            
            // Updated query without the join to location_type table
            $sql = "SELECT 
                        l.*,
                        l.location_type as type_name, -- Use the enum value directly
                        CASE 
                            WHEN l.location_type = 'Warehouse' THEN 'Storage facility for inventory'
                            WHEN l.location_type = 'Store' THEN 'Retail location for customer sales'
                            ELSE 'Unknown location type'
                        END as location_type_description
                    FROM locations l
                    WHERE (l.location_name LIKE :search_term OR l.address LIKE :search_term)";
            
            $params = [':search_term' => $searchTerm];
            
            if ($locationType) {
                $sql .= " AND l.location_type = :location_type";
                $params[':location_type'] = $locationType;
            }
            
            $sql .= " ORDER BY l.location_type, l.location_name
                    LIMIT 20";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $locations = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Locations search completed',
                'data' => $locations
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get active locations
    function getActiveLocations($json) {
        include "connection-pdo.php";

        try {
            $locationType = isset($json['location_type']) ? $json['location_type'] : null;
            
            // Updated query without the join to location_type table
            $sql = "SELECT 
                        l.*,
                        l.location_type as type_name, -- Use the enum value directly
                        CASE 
                            WHEN l.location_type = 'Warehouse' THEN 'Storage facility for inventory'
                            WHEN l.location_type = 'Store' THEN 'Retail location for customer sales'
                            ELSE 'Unknown location type'
                        END as location_type_description
                    FROM locations l
                    WHERE l.is_active = 1";
            
            $params = [];
            
            if ($locationType) {
                $sql .= " AND l.location_type = :location_type";
                $params[':location_type'] = $locationType;
            }
            
            $sql .= " ORDER BY l.location_type, l.location_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $locations = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Active locations retrieved successfully',
                'data' => $locations
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Delete a warehouse (only warehouses can be deleted)
    function deleteWarehouse($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            if (empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            // First check if this is a warehouse
            $checkSql = "SELECT location_type, is_main_location FROM locations WHERE location_id = :location_id";
            $checkStmt = $conn->prepare($checkSql);
            $checkStmt->bindParam(":location_id", $json['location_id']);
            $checkStmt->execute();
            $location = $checkStmt->fetch(PDO::FETCH_ASSOC);

            if (!$location) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Location not found'
                ]);
                return;
            }

            if ($location['location_type'] !== 'Warehouse') {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Only warehouses can be deleted. Stores are read-only.'
                ]);
                return;
            }

            // Check if this is the main warehouse
            if ($location['is_main_location']) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Cannot delete the main warehouse. Please set another warehouse as main first.'
                ]);
                return;
            }

            // Check if warehouse has any stock
            $stockCheckSql = "SELECT COUNT(*) as stock_count FROM location_stock WHERE location_id = :location_id AND stock_quantity > 0";
            $stockCheckStmt = $conn->prepare($stockCheckSql);
            $stockCheckStmt->bindParam(":location_id", $json['location_id']);
            $stockCheckStmt->execute();
            $stockCount = $stockCheckStmt->fetch(PDO::FETCH_ASSOC)['stock_count'];

            if ($stockCount > 0) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Cannot delete warehouse with existing stock. Please transfer or remove all stock first.'
                ]);
                return;
            }

            // Delete the warehouse
            $sql = "DELETE FROM locations WHERE location_id = :location_id AND location_type = 'Warehouse'";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":location_id", $json['location_id']);
            $stmt->execute();

            $conn->commit();

            if ($stmt->rowCount() > 0) {
                echo json_encode([
                    'status' => 'success',
                    'message' => 'Warehouse deleted successfully'
                ]);
            } else {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Warehouse not found or could not be deleted'
                ]);
            }
        } catch (PDOException $e) {
            $conn->rollback();
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

        // Get warehouse locations with no assigned users
    function getWarehousesWithNoAssignments($json) {
        include "connection-pdo.php";

        try {
            $isActive = isset($json['is_active']) ? (bool)$json['is_active'] : true;
            
            $sql = "SELECT l.* 
                    FROM locations l
                    WHERE l.location_type = 'Warehouse'
                    AND l.is_active = :is_active
                    AND l.location_id NOT IN (
                        SELECT DISTINCT al.location_id 
                        FROM assign_location al
                        WHERE al.is_active = TRUE
                    )
                    ORDER BY l.is_main_location DESC, l.location_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":is_active", $isActive, PDO::PARAM_BOOL);
            $stmt->execute();
            $warehouses = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Warehouses with no assigned users retrieved successfully',
                'data' => $warehouses
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
}

$location = new Location();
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
    case "getAllLocations":
        echo $location->getAllLocations($data);
        break;
    case "getLocation":
        echo $location->getLocation($data);
        break;
    case "createWarehouse":
        echo $location->createWarehouse($data);
        break;
    case "updateWarehouse":
        echo $location->updateWarehouse($data);
        break;
    case "deleteWarehouse":
        echo $location->deleteWarehouse($data);
        break;
    case "getWarehouses":
        echo $location->getWarehouses($data);
        break;
    case "getStores":
        echo $location->getStores($data);
        break;
    case "getMainWarehouse":
        echo $location->getMainWarehouse();
        break;
    case "searchLocations":
        echo $location->searchLocations($data);
        break;
    case "getActiveLocations":
        echo $location->getActiveLocations($data);
        break;
    case "getWarehousesWithNoAssignments":
        echo $location->getWarehousesWithNoAssignments($data);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation',
            'available_operations' => [
                'getAllLocations', 
                'getLocation', 
                'createWarehouse', 
                'updateWarehouse', 
                'deleteWarehouse',
                'getWarehouses', 
                'getStores', 
                'getMainWarehouse',
                'searchLocations',
                'getActiveLocations'
            ]
        ]);
}
?>