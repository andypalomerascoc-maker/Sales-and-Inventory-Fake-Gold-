<?php
// cashier_shift.php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

// Handle OPTIONS request for CORS preflight
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
  http_response_code(200);
  exit();
}

class CashierShift {
    private $conn;

    public function __construct() {
        include "connection-pdo.php";
        $this->conn = $conn;
    }

    // Start a new cashier shift
    function startShift($json) {
        try {
            $data = json_decode($json, true);
            
            // Validate required fields
            $requiredFields = ['user_id', 'location_id', 'counter_id'];
            foreach ($requiredFields as $field) {
                if (empty($data[$field])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => "Missing required field: $field"
                    ]);
                    return;
                }
            }

            // Check if user already has an active shift
            $checkSql = "SELECT shift_id FROM cashier_shifts 
                         WHERE user_id = :user_id 
                         AND location_id = :location_id 
                         AND counter_id = :counter_id 
                         AND shift_end IS NULL";
            
            $checkStmt = $this->conn->prepare($checkSql);
            $checkStmt->bindValue(':user_id', $data['user_id']);
            $checkStmt->bindValue(':location_id', $data['location_id']);
            $checkStmt->bindValue(':counter_id', $data['counter_id']);
            $checkStmt->execute();
            
            if ($checkStmt->fetch()) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'User already has an active shift at this counter'
                ]);
                return;
            }

            // Insert shift record
            $shiftId = $this->generateUUID();
            $shiftSql = "INSERT INTO cashier_shifts 
                        (shift_id, user_id, location_id, counter_id, shift_start) 
                        VALUES 
                        (:shift_id, :user_id, :location_id, :counter_id, NOW())";
            
            $shiftStmt = $this->conn->prepare($shiftSql);
            $shiftStmt->bindValue(':shift_id', $shiftId);
            $shiftStmt->bindValue(':user_id', $data['user_id']);
            $shiftStmt->bindValue(':location_id', $data['location_id']);
            $shiftStmt->bindValue(':counter_id', $data['counter_id']);
            $shiftStmt->execute();

            // Get the created shift details
            $shiftDetails = $this->getShiftDetails($shiftId);

            echo json_encode([
                'status' => 'success',
                'message' => 'Cashier shift started successfully',
                'data' => $shiftDetails
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // End a cashier shift
    function endShift($json) {
        try {
            $data = json_decode($json, true);
            
            // Validate required field
            if (empty($data['shift_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => "Missing required field: shift_id"
                ]);
                return;
            }

            // Check if shift exists and is active
            $checkSql = "SELECT shift_id, shift_end FROM cashier_shifts 
                         WHERE shift_id = :shift_id";
            
            $checkStmt = $this->conn->prepare($checkSql);
            $checkStmt->bindValue(':shift_id', $data['shift_id']);
            $checkStmt->execute();
            $shift = $checkStmt->fetch(PDO::FETCH_ASSOC);

            if (!$shift) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Shift not found'
                ]);
                return;
            }

            if ($shift['shift_end']) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Shift is already ended'
                ]);
                return;
            }

            // Update shift end time
            $shiftSql = "UPDATE cashier_shifts 
                        SET shift_end = NOW() 
                        WHERE shift_id = :shift_id";
            
            $shiftStmt = $this->conn->prepare($shiftSql);
            $shiftStmt->bindValue(':shift_id', $data['shift_id']);
            $shiftStmt->execute();

            // Get the updated shift details
            $shiftDetails = $this->getShiftDetails($data['shift_id']);

            echo json_encode([
                'status' => 'success',
                'message' => 'Cashier shift ended successfully',
                'data' => $shiftDetails
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get active shifts
    function getActiveShifts($json = '{}') {
        try {
            $data = json_decode($json, true);
            $locationId = $data['location_id'] ?? null;

            $sql = "SELECT 
                        cs.shift_id,
                        cs.user_id,
                        cs.location_id,
                        cs.counter_id,
                        cs.shift_start,
                        cs.shift_end,
                        cs.created_at,
                        cs.updated_at,
                        
                        -- Calculate shift duration in minutes
                        TIMESTAMPDIFF(MINUTE, cs.shift_start, COALESCE(cs.shift_end, NOW())) as duration_minutes,
                        
                        -- User information
                        u.full_name as cashier_name,
                        u.email as cashier_email,
                        
                        -- Location information
                        l.location_name,
                        l.address,
                        l.location_type,
                        
                        -- Counter information
                        c.counter_name,
                        
                        -- Sales summary for the shift
                        (SELECT COUNT(*) FROM sales s 
                         WHERE s.user_id = cs.user_id 
                         AND s.counter_id = cs.counter_id 
                         AND s.sale_date BETWEEN cs.shift_start AND COALESCE(cs.shift_end, NOW())
                        ) as total_transactions,
                        
                        (SELECT COALESCE(SUM(total_amount), 0) FROM sales s 
                         WHERE s.user_id = cs.user_id 
                         AND s.counter_id = cs.counter_id 
                         AND s.sale_date BETWEEN cs.shift_start AND COALESCE(cs.shift_end, NOW())
                        ) as total_sales_amount,
                        
                        (SELECT COALESCE(SUM(total_items), 0) FROM sales s 
                         WHERE s.user_id = cs.user_id 
                         AND s.counter_id = cs.counter_id 
                         AND s.sale_date BETWEEN cs.shift_start AND COALESCE(cs.shift_end, NOW())
                        ) as total_items_sold
                        
                    FROM cashier_shifts cs
                    INNER JOIN users u ON cs.user_id = u.user_id
                    INNER JOIN locations l ON cs.location_id = l.location_id
                    INNER JOIN counters c ON cs.counter_id = c.counter_id
                    WHERE cs.shift_end IS NULL";

            $params = [];
            if ($locationId) {
                $sql .= " AND cs.location_id = :location_id";
                $params[':location_id'] = $locationId;
            }

            $sql .= " ORDER BY cs.shift_start DESC";

            $stmt = $this->conn->prepare($sql);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->execute();
            $shifts = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Active shifts retrieved successfully',
                'data' => [
                    'active_shifts' => $shifts,
                    'total_active' => count($shifts)
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get shift history with filters
    function getShiftHistory($json = '{}') {
        try {
            $data = json_decode($json, true);
            
            $userId = $data['user_id'] ?? null;
            $locationId = $data['location_id'] ?? null;
            $counterId = $data['counter_id'] ?? null;
            $dateFrom = $data['date_from'] ?? null;
            $dateTo = $data['date_to'] ?? null;
            $limit = $data['limit'] ?? 50;
            $offset = $data['offset'] ?? 0;

            $sql = "SELECT 
                        cs.shift_id,
                        cs.user_id,
                        cs.location_id,
                        cs.counter_id,
                        cs.shift_start,
                        cs.shift_end,
                        cs.created_at,
                        cs.updated_at,
                        
                        -- Calculate shift duration in minutes
                        TIMESTAMPDIFF(MINUTE, cs.shift_start, COALESCE(cs.shift_end, NOW())) as duration_minutes,
                        
                        -- User information
                        u.full_name as cashier_name,
                        u.email as cashier_email,
                        
                        -- Location information
                        l.location_name,
                        l.address,
                        l.location_type,
                        
                        -- Counter information
                        c.counter_name,
                        
                        -- Sales summary for the shift
                        (SELECT COUNT(*) FROM sales s 
                         WHERE s.user_id = cs.user_id 
                         AND s.counter_id = cs.counter_id 
                         AND s.sale_date BETWEEN cs.shift_start AND COALESCE(cs.shift_end, NOW())
                        ) as total_transactions,
                        
                        (SELECT COALESCE(SUM(total_amount), 0) FROM sales s 
                         WHERE s.user_id = cs.user_id 
                         AND s.counter_id = cs.counter_id 
                         AND s.sale_date BETWEEN cs.shift_start AND COALESCE(cs.shift_end, NOW())
                        ) as total_sales_amount,
                        
                        (SELECT COALESCE(SUM(total_items), 0) FROM sales s 
                         WHERE s.user_id = cs.user_id 
                         AND s.counter_id = cs.counter_id 
                         AND s.sale_date BETWEEN cs.shift_start AND COALESCE(cs.shift_end, NOW())
                        ) as total_items_sold,
                        
                        -- Shift status
                        CASE 
                            WHEN cs.shift_end IS NULL THEN 'active'
                            ELSE 'completed'
                        END as shift_status
                        
                    FROM cashier_shifts cs
                    INNER JOIN users u ON cs.user_id = u.user_id
                    INNER JOIN locations l ON cs.location_id = l.location_id
                    INNER JOIN counters c ON cs.counter_id = c.counter_id
                    WHERE 1=1";

            $params = [];
            $whereConditions = [];

            if ($userId) {
                $whereConditions[] = "cs.user_id = :user_id";
                $params[':user_id'] = $userId;
            }

            if ($locationId) {
                $whereConditions[] = "cs.location_id = :location_id";
                $params[':location_id'] = $locationId;
            }

            if ($counterId) {
                $whereConditions[] = "cs.counter_id = :counter_id";
                $params[':counter_id'] = $counterId;
            }

            if (!empty($whereConditions)) {
                $sql .= " AND " . implode(" AND ", $whereConditions);
            }

            $sql .= " ORDER BY cs.shift_start DESC 
                     LIMIT :limit OFFSET :offset";

            $stmt = $this->conn->prepare($sql);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
            $stmt->execute();
            $shifts = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Get total count for pagination
            $countSql = "SELECT COUNT(*) as total FROM cashier_shifts cs WHERE 1=1";
            if (!empty($whereConditions)) {
                $countSql .= " AND " . implode(" AND ", $whereConditions);
            }

            $countStmt = $this->conn->prepare($countSql);
            foreach ($params as $key => $value) {
                $countStmt->bindValue($key, $value);
            }
            $countStmt->execute();
            $totalCount = $countStmt->fetch(PDO::FETCH_ASSOC)['total'];

            echo json_encode([
                'status' => 'success',
                'message' => 'Shift history retrieved successfully',
                'data' => [
                    'shifts' => $shifts,
                    'pagination' => [
                        'current_page' => floor($offset / $limit) + 1,
                        'per_page' => $limit,
                        'total_records' => $totalCount,
                        'total_pages' => ceil($totalCount / $limit)
                    ]
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get shift details by ID
    function getShiftDetailsById($json) {
        try {
            $data = json_decode($json, true);
            $shiftId = $data['shift_id'] ?? null;
            
            if (!$shiftId) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: shift_id'
                ]);
                return;
            }

            $shiftDetails = $this->getShiftDetails($shiftId);

            if (!$shiftDetails) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Shift not found'
                ]);
                return;
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Shift details retrieved successfully',
                'data' => $shiftDetails
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get today's shifts summary
    function getTodayShiftsSummary($json = '{}') {
        try {
            $data = json_decode($json, true);
            $locationId = $data['location_id'] ?? null;
            $today = date('Y-m-d');

            $sql = "SELECT 
                        cs.location_id,
                        l.location_name,
                        COUNT(cs.shift_id) as total_shifts,
                        SUM(CASE WHEN cs.shift_end IS NULL THEN 1 ELSE 0 END) as active_shifts,
                        SUM(CASE WHEN cs.shift_end IS NOT NULL THEN 1 ELSE 0 END) as completed_shifts,
                        AVG(TIMESTAMPDIFF(MINUTE, cs.shift_start, COALESCE(cs.shift_end, NOW()))) as avg_shift_duration
                    FROM cashier_shifts cs
                    INNER JOIN locations l ON cs.location_id = l.location_id
                    WHERE cs.created_at = :today";

            $params = [':today' => $today];

            if ($locationId) {
                $sql .= " AND cs.location_id = :location_id";
                $params[':location_id'] = $locationId;
            }

            $sql .= " GROUP BY cs.location_id, l.location_name";

            $stmt = $this->conn->prepare($sql);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->execute();
            $summary = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => "Today's shifts summary retrieved successfully",
                'data' => [
                    'date' => $today,
                    'summary' => $summary
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get sales by counter shift
    function getSalesByCounterShift($json) {
        try {
            $data = json_decode($json, true);
            
            $shiftId = $data['shift_id'] ?? null;
            $userId = $data['user_id'] ?? null;
            $counterId = $data['counter_id'] ?? null;
            $locationId = $data['location_id'] ?? null;
            $date = $data['date'] ?? null;

            // Build WHERE conditions
            $whereConditions = [];
            $params = [];

            if ($shiftId) {
                $whereConditions[] = "cs.shift_id = :shift_id";
                $params[':shift_id'] = $shiftId;
            } else {
                if ($userId) {
                    $whereConditions[] = "cs.user_id = :user_id";
                    $params[':user_id'] = $userId;
                }
                
                if ($counterId) {
                    $whereConditions[] = "cs.counter_id = :counter_id";
                    $params[':counter_id'] = $counterId;
                }
                
                if ($locationId) {
                    $whereConditions[] = "cs.location_id = :location_id";
                    $params[':location_id'] = $locationId;
                }
            
            }

            if (empty($whereConditions)) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Please provide at least one filter: shift_id, user_id, counter_id, location_id, or date'
                ]);
                return;
            }

            $sql = "SELECT 
                        cs.shift_id,
                        cs.user_id,
                        cs.location_id,
                        cs.counter_id,
                        cs.shift_start,
                        cs.shift_end,
                        
                        -- Cashier information
                        u.full_name as cashier_name,
                        
                        -- Location information
                        l.location_name,
                        
                        -- Counter information
                        c.counter_name,
                        
                        -- Sales Summary
                        COUNT(s.sale_id) as total_transactions,
                        COALESCE(SUM(s.total_items), 0) as total_items_sold,
                        COALESCE(SUM(s.total_amount), 0) as total_sales_amount,
                        
                        -- Shift status
                        CASE 
                            WHEN cs.shift_end IS NULL THEN 'active'
                            ELSE 'completed'
                        END as shift_status

                    FROM cashier_shifts cs
                    INNER JOIN users u ON cs.user_id = u.user_id
                    INNER JOIN locations l ON cs.location_id = l.location_id
                    INNER JOIN counters c ON cs.counter_id = c.counter_id
                    LEFT JOIN sales s ON cs.user_id = s.user_id 
                        AND cs.counter_id = s.counter_id 
                        AND s.sale_date BETWEEN cs.shift_start AND COALESCE(cs.shift_end, NOW())
                    WHERE " . implode(" AND ", $whereConditions) . "
                    GROUP BY 
                        cs.shift_id, cs.user_id, cs.location_id, cs.counter_id, 
                        cs.shift_start, cs.shift_end,
                        u.full_name, l.location_name, c.counter_name
                    ORDER BY cs.shift_start DESC";

            $stmt = $this->conn->prepare($sql);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->execute();
            $shiftSales = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Counter shift sales totals retrieved successfully',
                'data' => [
                    'shift_sales' => $shiftSales,
                    'total_shifts' => count($shiftSales)
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Helper function to get shift details
    private function getShiftDetails($shiftId) {
        $sql = "SELECT 
                    cs.shift_id,
                    cs.user_id,
                    cs.location_id,
                    cs.counter_id,
                    cs.shift_start,
                    cs.shift_end,
                    cs.created_at,
                    cs.updated_at,
                    
                    -- Calculate shift duration
                    TIMESTAMPDIFF(MINUTE, cs.shift_start, COALESCE(cs.shift_end, NOW())) as duration_minutes,
                    
                    -- User information
                    u.full_name as cashier_name,
                    u.email as cashier_email,
                    
                    -- Location information
                    l.location_name,
                    l.address,
                    l.location_type,
                    
                    -- Counter information
                    c.counter_name,
                    
                    -- Sales summary
                    (SELECT COUNT(*) FROM sales s 
                     WHERE s.user_id = cs.user_id 
                     AND s.counter_id = cs.counter_id 
                     AND s.sale_date BETWEEN cs.shift_start AND COALESCE(cs.shift_end, NOW())
                    ) as total_transactions,
                    
                    (SELECT COALESCE(SUM(total_amount), 0) FROM sales s 
                     WHERE s.user_id = cs.user_id 
                     AND s.counter_id = cs.counter_id 
                     AND s.sale_date BETWEEN cs.shift_start AND COALESCE(cs.shift_end, NOW())
                    ) as total_sales_amount,
                    
                    (SELECT COALESCE(SUM(total_items), 0) FROM sales s 
                     WHERE s.user_id = cs.user_id 
                     AND s.counter_id = cs.counter_id 
                     AND s.sale_date BETWEEN cs.shift_start AND COALESCE(cs.shift_end, NOW())
                    ) as total_items_sold,
                    
                    -- Shift status
                    CASE 
                        WHEN cs.shift_end IS NULL THEN 'active'
                        ELSE 'completed'
                    END as shift_status
                    
                FROM cashier_shifts cs
                INNER JOIN users u ON cs.user_id = u.user_id
                INNER JOIN locations l ON cs.location_id = l.location_id
                INNER JOIN counters c ON cs.counter_id = c.counter_id
                WHERE cs.shift_id = :shift_id";

        $stmt = $this->conn->prepare($sql);
        $stmt->bindValue(':shift_id', $shiftId);
        $stmt->execute();
        
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

    // Helper function to generate UUID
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

$cashierShift = new CashierShift();

// Handle operations
switch($operation) {
    case "startShift":
        $cashierShift->startShift($json);
        break;
        
    case "endShift":
        $cashierShift->endShift($json);
        break;
        
    case "getActiveShifts":
        $cashierShift->getActiveShifts($json);
        break;
        
    case "getShiftHistory":
        $cashierShift->getShiftHistory($json);
        break;
        
    case "getShiftDetails":
        $cashierShift->getShiftDetailsById($json);
        break;
        
    case "getTodayShiftsSummary":
        $cashierShift->getTodayShiftsSummary($json);
        break;
        
    case "getSalesByCounterShift":
        $cashierShift->getSalesByCounterShift($json);
        break;
        
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation. Available operations: startShift, endShift, getActiveShifts, getShiftHistory, getShiftDetails, getTodayShiftsSummary, getSalesByCounterShift'
        ]);
}
?>