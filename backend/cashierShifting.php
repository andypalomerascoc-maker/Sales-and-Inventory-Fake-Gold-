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

class CashierShift {

    // Get all shifts with filters
function getAllShifts($json) {
    include "connection-pdo.php";

    try {
        $filters = ["1=1"];
        $params = [];
        
        // Filter by user_id (cashier)
        if (!empty($json['user_id'])) {
            $filters[] = "cs.user_id = :user_id";
            $params[':user_id'] = $json['user_id'];
        }
        
        // Filter by location_id
        if (!empty($json['location_id'])) {
            $filters[] = "cs.location_id = :location_id";
            $params[':location_id'] = $json['location_id'];
        }
        
        // Filter by counter_id
        if (!empty($json['counter_id'])) {
            $filters[] = "cs.counter_id = :counter_id";
            $params[':counter_id'] = $json['counter_id'];
        }
        
        // Filter by date range
        if (!empty($json['start_date'])) {
            $filters[] = "DATE(cs.shift_start) >= :start_date";
            $params[':start_date'] = $json['start_date'];
        }
        
        if (!empty($json['end_date'])) {
            $filters[] = "DATE(cs.shift_start) <= :end_date";
            $params[':end_date'] = $json['end_date'];
        }
        
        // Filter by shift status (active/closed)
        if (isset($json['is_active'])) {
            if ($json['is_active'] === true || $json['is_active'] === 'true' || $json['is_active'] === 1) {
                $filters[] = "cs.shift_end IS NULL";
            } else {
                $filters[] = "cs.shift_end IS NOT NULL";
            }
        }
        
        $whereClause = "WHERE " . implode(" AND ", $filters);
        
        $sql = "SELECT 
                    cs.shift_id,
                    cs.user_id,
                    cs.location_id,
                    cs.counter_id,
                    cs.shift_start,
                    cs.shift_end,
                    cs.created_at,
                    cs.updated_at,
                    u.full_name as cashier_name,
                    u.email as cashier_email,
                    l.location_name,
                    l.location_type,
                    c.counter_name,
                    CASE 
                        WHEN cs.shift_end IS NULL THEN 'Active'
                        ELSE 'Closed'
                    END as shift_status,
                    TIMESTAMPDIFF(MINUTE, cs.shift_start, COALESCE(cs.shift_end, NOW())) as duration_minutes,
                    COALESCE(sales_stats.total_transactions, 0) as total_transactions,
                    COALESCE(sales_stats.total_sales_amount, 0) as total_sales_amount,
                    COALESCE(sales_stats.total_items_sold, 0) as total_items_sold
                FROM cashier_shifts cs
                INNER JOIN users u ON cs.user_id = u.user_id
                INNER JOIN locations l ON cs.location_id = l.location_id
                INNER JOIN counters c ON cs.counter_id = c.counter_id
                LEFT JOIN (
                    SELECT 
                        s.user_id,
                        s.counter_id,
                        COUNT(DISTINCT s.sale_id) as total_transactions,
                        SUM(s.total_amount) as total_sales_amount,
                        SUM(s.total_items) as total_items_sold
                    FROM sales s
                    GROUP BY s.user_id, s.counter_id
                ) sales_stats ON cs.user_id = sales_stats.user_id AND cs.counter_id = sales_stats.counter_id
                $whereClause
                GROUP BY cs.shift_id, cs.user_id, cs.location_id, cs.counter_id, 
                         cs.shift_start, cs.shift_end, cs.created_at, cs.updated_at,
                         u.full_name, u.email, l.location_name, l.location_type, c.counter_name,
                         sales_stats.total_transactions, sales_stats.total_sales_amount, sales_stats.total_items_sold
                ORDER BY cs.shift_start DESC";
        
        $stmt = $conn->prepare($sql);
        $stmt->execute($params);
        $shifts = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($shifts as &$shift) {
            $shift['total_sales_amount'] = number_format($shift['total_sales_amount'], 2);
            $shift['duration_minutes'] = (int)$shift['duration_minutes'];
            $shift['total_transactions'] = (int)$shift['total_transactions'];
            $shift['total_items_sold'] = (int)$shift['total_items_sold'];
            
            // Format duration as hours and minutes
            $hours = floor($shift['duration_minutes'] / 60);
            $minutes = $shift['duration_minutes'] % 60;
            $shift['duration_formatted'] = sprintf("%02d:%02d", $hours, $minutes);
        }

        echo json_encode([
            'status' => 'success',
            'message' => 'Shifts retrieved successfully',
            'data' => $shifts,
            'count' => count($shifts)
        ]);
        
    } catch (PDOException $e) {
        echo json_encode([
            'status' => 'error',
            'message' => 'Database error: ' . $e->getMessage()
        ]);
    }
}

    // Get shift by ID with detailed information
    function getShiftById($json) {
        include "connection-pdo.php";

        try {
            if (empty($json['shift_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: shift_id'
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
                        cs.created_at,
                        cs.updated_at,
                        u.full_name as cashier_name,
                        u.email as cashier_email,
                        u.phone as cashier_phone,
                        l.location_name,
                        l.location_type,
                        l.address as location_address,
                        c.counter_name,
                        CASE 
                            WHEN cs.shift_end IS NULL THEN 'Active'
                            ELSE 'Closed'
                        END as shift_status,
                        TIMESTAMPDIFF(MINUTE, cs.shift_start, COALESCE(cs.shift_end, NOW())) as duration_minutes
                    FROM cashier_shifts cs
                    INNER JOIN users u ON cs.user_id = u.user_id
                    INNER JOIN locations l ON cs.location_id = l.location_id
                    INNER JOIN counters c ON cs.counter_id = c.counter_id
                    WHERE cs.shift_id = :shift_id";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":shift_id", $json['shift_id']);
            $stmt->execute();
            $shift = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$shift) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Shift not found'
                ]);
                return;
            }

            // Get sales summary for this shift
            $salesSql = "SELECT 
                            COUNT(DISTINCT s.sale_id) as total_transactions,
                            COALESCE(SUM(s.total_amount), 0) as total_sales_amount,
                            COALESCE(SUM(s.total_items), 0) as total_items_sold,
                            MIN(s.sale_date) as first_sale_time,
                            MAX(s.sale_date) as last_sale_time
                        FROM sales s
                        WHERE s.user_id = :user_id
                        AND s.counter_id = :counter_id
                        AND s.sale_date >= :shift_start
                        AND ((:shift_end IS NULL) OR s.sale_date <= :shift_end)";
            
            $salesStmt = $conn->prepare($salesSql);
            $salesStmt->bindParam(":user_id", $shift['user_id']);
            $salesStmt->bindParam(":counter_id", $shift['counter_id']);
            $salesStmt->bindParam(":shift_start", $shift['shift_start']);
            $salesStmt->bindParam(":shift_end", $shift['shift_end']);
            $salesStmt->execute();
            $salesSummary = $salesStmt->fetch(PDO::FETCH_ASSOC);

            // Get returns summary for this shift
            $returnsSql = "SELECT 
                            COUNT(DISTINCT sr.return_id) as total_returns,
                            COALESCE(SUM(sr.total_amount), 0) as total_returns_amount,
                            COALESCE(SUM(sr.total_items), 0) as total_items_returned
                        FROM sales_returns sr
                        WHERE sr.user_id = :user_id
                        AND sr.counter_id = :counter_id
                        AND sr.return_date >= :shift_start
                        AND ((:shift_end IS NULL) OR sr.return_date <= :shift_end)";
            
            $returnsStmt = $conn->prepare($returnsSql);
            $returnsStmt->bindParam(":user_id", $shift['user_id']);
            $returnsStmt->bindParam(":counter_id", $shift['counter_id']);
            $returnsStmt->bindParam(":shift_start", $shift['shift_start']);
            $returnsStmt->bindParam(":shift_end", $shift['shift_end']);
            $returnsStmt->execute();
            $returnsSummary = $returnsStmt->fetch(PDO::FETCH_ASSOC);

            // Format the response
            $shift['duration_minutes'] = (int)$shift['duration_minutes'];
            $hours = floor($shift['duration_minutes'] / 60);
            $minutes = $shift['duration_minutes'] % 60;
            $shift['duration_formatted'] = sprintf("%02d:%02d", $hours, $minutes);

            $shift['sales_summary'] = [
                'total_transactions' => (int)$salesSummary['total_transactions'],
                'total_sales_amount' => number_format($salesSummary['total_sales_amount'], 2),
                'total_items_sold' => (int)$salesSummary['total_items_sold'],
                'first_sale_time' => $salesSummary['first_sale_time'],
                'last_sale_time' => $salesSummary['last_sale_time']
            ];

            $shift['returns_summary'] = [
                'total_returns' => (int)$returnsSummary['total_returns'],
                'total_returns_amount' => number_format($returnsSummary['total_returns_amount'], 2),
                'total_items_returned' => (int)$returnsSummary['total_items_returned']
            ];

            $netAmount = $salesSummary['total_sales_amount'] - $returnsSummary['total_returns_amount'];
            $shift['net_amount'] = number_format($netAmount, 2);

            echo json_encode([
                'status' => 'success',
                'message' => 'Shift details retrieved successfully',
                'data' => $shift
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get active shift for a specific cashier
    function getActiveShift($json) {
        include "connection-pdo.php";

        try {
            if (empty($json['user_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: user_id'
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
                        cs.created_at,
                        u.full_name as cashier_name,
                        l.location_name,
                        c.counter_name,
                        TIMESTAMPDIFF(MINUTE, cs.shift_start, NOW()) as duration_minutes
                    FROM cashier_shifts cs
                    INNER JOIN users u ON cs.user_id = u.user_id
                    INNER JOIN locations l ON cs.location_id = l.location_id
                    INNER JOIN counters c ON cs.counter_id = c.counter_id
                    WHERE cs.user_id = :user_id
                    AND cs.shift_end IS NULL
                    ORDER BY cs.shift_start DESC
                    LIMIT 1";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":user_id", $json['user_id']);
            $stmt->execute();
            $shift = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$shift) {
                echo json_encode([
                    'status' => 'success',
                    'message' => 'No active shift found',
                    'data' => null
                ]);
                return;
            }

            $shift['duration_minutes'] = (int)$shift['duration_minutes'];
            $hours = floor($shift['duration_minutes'] / 60);
            $minutes = $shift['duration_minutes'] % 60;
            $shift['duration_formatted'] = sprintf("%02d:%02d", $hours, $minutes);
            $shift['shift_status'] = 'Active';

            echo json_encode([
                'status' => 'success',
                'message' => 'Active shift retrieved successfully',
                'data' => $shift
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get shift transactions (sales list)
    function getShiftTransactions($json) {
        include "connection-pdo.php";

        try {
            if (empty($json['shift_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: shift_id'
                ]);
                return;
            }

            // First get shift details
            $shiftSql = "SELECT user_id, counter_id, shift_start, shift_end 
                        FROM cashier_shifts 
                        WHERE shift_id = :shift_id";
            $shiftStmt = $conn->prepare($shiftSql);
            $shiftStmt->bindParam(":shift_id", $json['shift_id']);
            $shiftStmt->execute();
            $shiftDetails = $shiftStmt->fetch(PDO::FETCH_ASSOC);

            if (!$shiftDetails) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Shift not found'
                ]);
                return;
            }

            // Get all sales during this shift
            $sql = "SELECT 
                        s.sale_id,
                        s.sale_code,
                        s.sale_date,
                        s.total_items,
                        s.subtotal,
                        s.total_amount,
                        l.location_name,
                        c.counter_name,
                        u.full_name as cashier_name
                    FROM sales s
                    INNER JOIN locations l ON s.location_id = l.location_id
                    INNER JOIN counters c ON s.counter_id = c.counter_id
                    INNER JOIN users u ON s.user_id = u.user_id
                    WHERE s.user_id = :user_id
                    AND s.counter_id = :counter_id
                    AND s.sale_date >= :shift_start
                    AND ((:shift_end IS NULL) OR s.sale_date <= :shift_end)
                    ORDER BY s.sale_date DESC";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":user_id", $shiftDetails['user_id']);
            $stmt->bindParam(":counter_id", $shiftDetails['counter_id']);
            $stmt->bindParam(":shift_start", $shiftDetails['shift_start']);
            $stmt->bindParam(":shift_end", $shiftDetails['shift_end']);
            $stmt->execute();
            $transactions = $stmt->fetchAll(PDO::FETCH_ASSOC);

            foreach ($transactions as &$transaction) {
                $transaction['subtotal'] = number_format($transaction['subtotal'], 2);
                $transaction['total_amount'] = number_format($transaction['total_amount'], 2);
                $transaction['total_items'] = (int)$transaction['total_items'];
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Shift transactions retrieved successfully',
                'data' => $transactions,
                'count' => count($transactions)
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get shift returns
    function getShiftReturns($json) {
        include "connection-pdo.php";

        try {
            if (empty($json['shift_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: shift_id'
                ]);
                return;
            }

            // First get shift details
            $shiftSql = "SELECT user_id, counter_id, shift_start, shift_end 
                        FROM cashier_shifts 
                        WHERE shift_id = :shift_id";
            $shiftStmt = $conn->prepare($shiftSql);
            $shiftStmt->bindParam(":shift_id", $json['shift_id']);
            $shiftStmt->execute();
            $shiftDetails = $shiftStmt->fetch(PDO::FETCH_ASSOC);

            if (!$shiftDetails) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Shift not found'
                ]);
                return;
            }

            // Get all returns during this shift
            $sql = "SELECT 
                        sr.return_id,
                        sr.original_sale_id,
                        sr.return_date,
                        sr.total_items,
                        sr.total_amount,
                        sr.reason,
                        s.sale_code as original_sale_code,
                        l.location_name,
                        c.counter_name,
                        u.full_name as cashier_name
                    FROM sales_returns sr
                    INNER JOIN sales s ON sr.original_sale_id = s.sale_id
                    INNER JOIN locations l ON sr.location_id = l.location_id
                    INNER JOIN counters c ON sr.counter_id = c.counter_id
                    INNER JOIN users u ON sr.user_id = u.user_id
                    WHERE sr.user_id = :user_id
                    AND sr.counter_id = :counter_id
                    AND sr.return_date >= :shift_start
                    AND ((:shift_end IS NULL) OR sr.return_date <= :shift_end)
                    ORDER BY sr.return_date DESC";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":user_id", $shiftDetails['user_id']);
            $stmt->bindParam(":counter_id", $shiftDetails['counter_id']);
            $stmt->bindParam(":shift_start", $shiftDetails['shift_start']);
            $stmt->bindParam(":shift_end", $shiftDetails['shift_end']);
            $stmt->execute();
            $returns = $stmt->fetchAll(PDO::FETCH_ASSOC);

            foreach ($returns as &$return) {
                $return['total_amount'] = number_format($return['total_amount'], 2);
                $return['total_items'] = (int)$return['total_items'];
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Shift returns retrieved successfully',
                'data' => $returns,
                'count' => count($returns)
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get shift summary report
    function getShiftSummary($json) {
        include "connection-pdo.php";

        try {
            if (empty($json['shift_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: shift_id'
                ]);
                return;
            }

            // Get shift details
            $shiftSql = "SELECT 
                            cs.*,
                            u.full_name as cashier_name,
                            l.location_name,
                            c.counter_name,
                            TIMESTAMPDIFF(MINUTE, cs.shift_start, COALESCE(cs.shift_end, NOW())) as duration_minutes
                        FROM cashier_shifts cs
                        INNER JOIN users u ON cs.user_id = u.user_id
                        INNER JOIN locations l ON cs.location_id = l.location_id
                        INNER JOIN counters c ON cs.counter_id = c.counter_id
                        WHERE cs.shift_id = :shift_id";
            
            $shiftStmt = $conn->prepare($shiftSql);
            $shiftStmt->bindParam(":shift_id", $json['shift_id']);
            $shiftStmt->execute();
            $shift = $shiftStmt->fetch(PDO::FETCH_ASSOC);

            if (!$shift) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Shift not found'
                ]);
                return;
            }

            // Sales summary
            $salesSql = "SELECT 
                            COUNT(*) as transaction_count,
                            SUM(total_items) as items_sold,
                            SUM(total_amount) as sales_amount
                        FROM sales
                        WHERE user_id = :user_id
                        AND counter_id = :counter_id
                        AND sale_date >= :shift_start
                        AND ((:shift_end IS NULL) OR sale_date <= :shift_end)";
            
            $salesStmt = $conn->prepare($salesSql);
            $salesStmt->bindParam(":user_id", $shift['user_id']);
            $salesStmt->bindParam(":counter_id", $shift['counter_id']);
            $salesStmt->bindParam(":shift_start", $shift['shift_start']);
            $salesStmt->bindParam(":shift_end", $shift['shift_end']);
            $salesStmt->execute();
            $salesSummary = $salesStmt->fetch(PDO::FETCH_ASSOC);

            // Returns summary
            $returnsSql = "SELECT 
                            COUNT(*) as return_count,
                            SUM(total_items) as items_returned,
                            SUM(total_amount) as returns_amount
                        FROM sales_returns
                        WHERE user_id = :user_id
                        AND counter_id = :counter_id
                        AND return_date >= :shift_start
                        AND ((:shift_end IS NULL) OR return_date <= :shift_end)";
            
            $returnsStmt = $conn->prepare($returnsSql);
            $returnsStmt->bindParam(":user_id", $shift['user_id']);
            $returnsStmt->bindParam(":counter_id", $shift['counter_id']);
            $returnsStmt->bindParam(":shift_start", $shift['shift_start']);
            $returnsStmt->bindParam(":shift_end", $shift['shift_end']);
            $returnsStmt->execute();
            $returnsSummary = $returnsStmt->fetch(PDO::FETCH_ASSOC);

            $hours = floor($shift['duration_minutes'] / 60);
            $minutes = $shift['duration_minutes'] % 60;

            $summary = [
                'shift_info' => [
                    'shift_id' => $shift['shift_id'],
                    'cashier_name' => $shift['cashier_name'],
                    'location_name' => $shift['location_name'],
                    'counter_name' => $shift['counter_name'],
                    'shift_start' => $shift['shift_start'],
                    'shift_end' => $shift['shift_end'],
                    'status' => $shift['shift_end'] ? 'Closed' : 'Active',
                    'duration_minutes' => (int)$shift['duration_minutes'],
                    'duration_formatted' => sprintf("%02d:%02d", $hours, $minutes)
                ],
                'sales' => [
                    'transaction_count' => (int)($salesSummary['transaction_count'] ?? 0),
                    'items_sold' => (int)($salesSummary['items_sold'] ?? 0),
                    'total_amount' => number_format($salesSummary['sales_amount'] ?? 0, 2)
                ],
                'returns' => [
                    'return_count' => (int)($returnsSummary['return_count'] ?? 0),
                    'items_returned' => (int)($returnsSummary['items_returned'] ?? 0),
                    'total_amount' => number_format($returnsSummary['returns_amount'] ?? 0, 2)
                ],
                'net_sales' => number_format(
                    ($salesSummary['sales_amount'] ?? 0) - ($returnsSummary['returns_amount'] ?? 0), 
                    2
                )
            ];

            echo json_encode([
                'status' => 'success',
                'message' => 'Shift summary retrieved successfully',
                'data' => $summary
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
}

$cashierShift = new CashierShift();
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
    case "getAllShifts":
        echo $cashierShift->getAllShifts($data);
        break;
    case "getShiftById":
        echo $cashierShift->getShiftById($data);
        break;
    case "getActiveShift":
        echo $cashierShift->getActiveShift($data);
        break;
    case "getShiftTransactions":
        echo $cashierShift->getShiftTransactions($data);
        break;
    case "getShiftReturns":
        echo $cashierShift->getShiftReturns($data);
        break;
    case "getShiftSummary":
        echo $cashierShift->getShiftSummary($data);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation',
            'available_operations' => [
                'getAllShifts',
                'getShiftById',
                'getActiveShift',
                'getShiftTransactions',
                'getShiftReturns',
                'getShiftSummary'
            ]
        ]);
}
?>