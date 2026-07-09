<?php
// cashier_shift.php - Refactored with cash_counts and cash_denominations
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
            $requiredFields = ['user_id', 'location_id', 'counter_id', 'shift_date', 'opening_cash'];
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

            // Start transaction
            $this->conn->beginTransaction();

            // Insert shift record
            $shiftId = $this->generateUUID();
            $shiftSql = "INSERT INTO cashier_shifts 
                        (shift_id, user_id, location_id, counter_id, shift_date, shift_start) 
                        VALUES 
                        (:shift_id, :user_id, :location_id, :counter_id, :shift_date, NOW())";
            
            $shiftStmt = $this->conn->prepare($shiftSql);
            $shiftStmt->bindValue(':shift_id', $shiftId);
            $shiftStmt->bindValue(':user_id', $data['user_id']);
            $shiftStmt->bindValue(':location_id', $data['location_id']);
            $shiftStmt->bindValue(':counter_id', $data['counter_id']);
            $shiftStmt->bindValue(':shift_date', $data['shift_date']);
            $shiftStmt->execute();

            // Insert cash count record for opening cash
            $cashId = $this->generateUUID();
            $cashSql = "INSERT INTO cash_counts 
                       (cash_id, counted_by, shift_id, opening_cash) 
                       VALUES 
                       (:cash_id, :counted_by, :shift_id, :opening_cash)";
            
            $cashStmt = $this->conn->prepare($cashSql);
            $cashStmt->bindValue(':cash_id', $cashId);
            $cashStmt->bindValue(':counted_by', $data['user_id']);
            $cashStmt->bindValue(':shift_id', $shiftId);
            $cashStmt->bindValue(':opening_cash', $data['opening_cash']);
            $cashStmt->execute();

            // Insert opening cash denominations if provided
            if (isset($data['opening_denominations']) && is_array($data['opening_denominations'])) {
                $this->insertCashDenominations($cashId, $data['opening_denominations']);
            }

            $this->conn->commit();

            // Get the created shift details
            $shiftDetails = $this->getShiftDetails($shiftId);

            echo json_encode([
                'status' => 'success',
                'message' => 'Cashier shift started successfully',
                'data' => $shiftDetails
            ]);
            
        } catch (PDOException $e) {
            $this->conn->rollBack();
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
            
            // Validate required fields
            $requiredFields = ['shift_id', 'closing_cash'];
            foreach ($requiredFields as $field) {
                if (empty($data[$field])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => "Missing required field: $field"
                    ]);
                    return;
                }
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

            // Calculate expected cash and variance
            $expectedCash = $this->calculateExpectedCash($data['shift_id'], $data['closing_cash']);

            // Start transaction
            $this->conn->beginTransaction();

            // Update shift end time
            $shiftSql = "UPDATE cashier_shifts 
                        SET shift_end = NOW() 
                        WHERE shift_id = :shift_id";
            
            $shiftStmt = $this->conn->prepare($shiftSql);
            $shiftStmt->bindValue(':shift_id', $data['shift_id']);
            $shiftStmt->execute();

            // Update cash count record with closing information
            $cashSql = "UPDATE cash_counts 
                       SET closing_cash = :closing_cash,
                           expected_cash = :expected_cash,
                           variance = :variance
                       WHERE shift_id = :shift_id";
            
            $cashStmt = $this->conn->prepare($cashSql);
            $cashStmt->bindValue(':closing_cash', $data['closing_cash']);
            $cashStmt->bindValue(':expected_cash', $expectedCash['expected_cash']);
            $cashStmt->bindValue(':variance', $expectedCash['variance']);
            $cashStmt->bindValue(':shift_id', $data['shift_id']);
            $cashStmt->execute();

            // Insert closing cash denominations if provided
            if (isset($data['closing_denominations']) && is_array($data['closing_denominations'])) {
                // Get cash_id for this shift
                $cashIdSql = "SELECT cash_id FROM cash_counts WHERE shift_id = :shift_id";
                $cashIdStmt = $this->conn->prepare($cashIdSql);
                $cashIdStmt->bindValue(':shift_id', $data['shift_id']);
                $cashIdStmt->execute();
                $cashRecord = $cashIdStmt->fetch(PDO::FETCH_ASSOC);
                
                if ($cashRecord) {
                    // Clear existing denominations first
                    $deleteSql = "DELETE FROM cash_denominations WHERE cash_id = :cash_id";
                    $deleteStmt = $this->conn->prepare($deleteSql);
                    $deleteStmt->bindValue(':cash_id', $cashRecord['cash_id']);
                    $deleteStmt->execute();
                    
                    // Insert new denominations
                    $this->insertCashDenominations($cashRecord['cash_id'], $data['closing_denominations']);
                }
            }

            $this->conn->commit();

            // Get the updated shift details
            $shiftDetails = $this->getShiftDetails($data['shift_id']);

            echo json_encode([
                'status' => 'success',
                'message' => 'Cashier shift ended successfully',
                'data' => $shiftDetails
            ]);
            
        } catch (PDOException $e) {
            $this->conn->rollBack();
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
                        cs.shift_date,
                        cs.shift_start,
                        cs.shift_end,
                        cs.created_at,
                        cs.updated_at,
                        
                        -- User information
                        u.full_name as cashier_name,
                        u.email as cashier_email,
                        
                        -- Location information
                        l.location_name,
                        l.address,
                        
                        -- Counter information
                        c.counter_name,
                        
                        -- Cash information
                        cc.cash_id,
                        cc.opening_cash,
                        cc.closing_cash,
                        cc.expected_cash,
                        cc.variance
                        
                    FROM cashier_shifts cs
                    INNER JOIN users u ON cs.user_id = u.user_id
                    INNER JOIN locations l ON cs.location_id = l.location_id
                    INNER JOIN counters c ON cs.counter_id = c.counter_id
                    LEFT JOIN cash_counts cc ON cs.shift_id = cc.shift_id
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
                        cs.shift_date,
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
                        
                        -- Counter information
                        c.counter_name,
                        
                        -- Cash information
                        cc.cash_id,
                        cc.opening_cash,
                        cc.closing_cash,
                        cc.expected_cash,
                        cc.variance,
                        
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
                        ) as total_sales_amount
                        
                    FROM cashier_shifts cs
                    INNER JOIN users u ON cs.user_id = u.user_id
                    INNER JOIN locations l ON cs.location_id = l.location_id
                    INNER JOIN counters c ON cs.counter_id = c.counter_id
                    LEFT JOIN cash_counts cc ON cs.shift_id = cc.shift_id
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

            if ($dateFrom) {
                $whereConditions[] = "cs.shift_date >= :date_from";
                $params[':date_from'] = $dateFrom;
            }

            if ($dateTo) {
                $whereConditions[] = "cs.shift_date <= :date_to";
                $params[':date_to'] = $dateTo;
            }

            if (!empty($whereConditions)) {
                $sql .= " AND " . implode(" AND ", $whereConditions);
            }

            $sql .= " ORDER BY cs.shift_date DESC, cs.shift_start DESC 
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

    // Get shift details by ID with denominations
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

            // Get cash denominations if available
            if ($shiftDetails['cash_id']) {
                $shiftDetails['denominations'] = $this->getCashDenominations($shiftDetails['cash_id']);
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
                        AVG(TIMESTAMPDIFF(MINUTE, cs.shift_start, COALESCE(cs.shift_end, NOW()))) as avg_shift_duration,
                        SUM(cc.opening_cash) as total_opening_cash,
                        SUM(COALESCE(cc.closing_cash, 0)) as total_closing_cash,
                        SUM(COALESCE(cc.expected_cash, 0)) as total_expected_cash,
                        SUM(COALESCE(cc.variance, 0)) as total_variance
                    FROM cashier_shifts cs
                    INNER JOIN locations l ON cs.location_id = l.location_id
                    LEFT JOIN cash_counts cc ON cs.shift_id = cc.shift_id
                    WHERE cs.shift_date = :today";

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

    // Update shift cash (for mid-shift adjustments)
    function updateShiftCash($json) {
        try {
            $data = json_decode($json, true);
            
            $requiredFields = ['shift_id', 'opening_cash'];
            foreach ($requiredFields as $field) {
                if (empty($data[$field])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => "Missing required field: $field"
                    ]);
                    return;
                }
            }

            // Check if shift is active
            $checkSql = "SELECT shift_end FROM cashier_shifts WHERE shift_id = :shift_id";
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
                    'message' => 'Cannot update cash for completed shift'
                ]);
                return;
            }

            $sql = "UPDATE cash_counts 
                   SET opening_cash = :opening_cash 
                   WHERE shift_id = :shift_id";
            
            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(':opening_cash', $data['opening_cash']);
            $stmt->bindValue(':shift_id', $data['shift_id']);
            $stmt->execute();

            $shiftDetails = $this->getShiftDetails($data['shift_id']);

            echo json_encode([
                'status' => 'success',
                'message' => 'Shift cash updated successfully',
                'data' => $shiftDetails
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // New method to get cash denomination breakdown
    function getCashDenominationBreakdown($json) {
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

            // Get cash_id for this shift
            $cashIdSql = "SELECT cash_id FROM cash_counts WHERE shift_id = :shift_id";
            $cashIdStmt = $this->conn->prepare($cashIdSql);
            $cashIdStmt->bindValue(':shift_id', $shiftId);
            $cashIdStmt->execute();
            $cashRecord = $cashIdStmt->fetch(PDO::FETCH_ASSOC);

            if (!$cashRecord) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Cash record not found for this shift'
                ]);
                return;
            }

            $denominations = $this->getCashDenominations($cashRecord['cash_id']);

            echo json_encode([
                'status' => 'success',
                'message' => 'Cash denomination breakdown retrieved successfully',
                'data' => [
                    'shift_id' => $shiftId,
                    'cash_id' => $cashRecord['cash_id'],
                    'denominations' => $denominations
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Update cash denominations
    function updateCashDenominations($json) {
        try {
            $data = json_decode($json, true);
            
            $requiredFields = ['shift_id', 'denominations'];
            foreach ($requiredFields as $field) {
                if (empty($data[$field])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => "Missing required field: $field"
                    ]);
                    return;
                }
            }

            // Get cash_id for this shift
            $cashIdSql = "SELECT cash_id FROM cash_counts WHERE shift_id = :shift_id";
            $cashIdStmt = $this->conn->prepare($cashIdSql);
            $cashIdStmt->bindValue(':shift_id', $data['shift_id']);
            $cashIdStmt->execute();
            $cashRecord = $cashIdStmt->fetch(PDO::FETCH_ASSOC);

            if (!$cashRecord) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Cash record not found for this shift'
                ]);
                return;
            }

            $this->conn->beginTransaction();

            // Clear existing denominations
            $deleteSql = "DELETE FROM cash_denominations WHERE cash_id = :cash_id";
            $deleteStmt = $this->conn->prepare($deleteSql);
            $deleteStmt->bindValue(':cash_id', $cashRecord['cash_id']);
            $deleteStmt->execute();

            // Insert new denominations
            $this->insertCashDenominations($cashRecord['cash_id'], $data['denominations']);

            // Calculate total from denominations and update cash_counts
            $totalSql = "SELECT SUM(total_amount) as total_calculated 
                        FROM cash_denominations 
                        WHERE cash_id = :cash_id";
            $totalStmt = $this->conn->prepare($totalSql);
            $totalStmt->bindValue(':cash_id', $cashRecord['cash_id']);
            $totalStmt->execute();
            $totalResult = $totalStmt->fetch(PDO::FETCH_ASSOC);

            $calculatedTotal = $totalResult['total_calculated'] ?? 0;

            // Update the closing_cash in cash_counts if this is closing
            $updateType = $data['update_type'] ?? 'opening'; // 'opening' or 'closing'
            
            if ($updateType === 'closing') {
                $updateSql = "UPDATE cash_counts SET closing_cash = :closing_cash WHERE cash_id = :cash_id";
            } else {
                $updateSql = "UPDATE cash_counts SET opening_cash = :opening_cash WHERE cash_id = :cash_id";
            }
            
            $updateStmt = $this->conn->prepare($updateSql);
            if ($updateType === 'closing') {
                $updateStmt->bindValue(':closing_cash', $calculatedTotal);
            } else {
                $updateStmt->bindValue(':opening_cash', $calculatedTotal);
            }
            $updateStmt->bindValue(':cash_id', $cashRecord['cash_id']);
            $updateStmt->execute();

            $this->conn->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Cash denominations updated successfully',
                'data' => [
                    'shift_id' => $data['shift_id'],
                    'calculated_total' => $calculatedTotal,
                    'update_type' => $updateType
                ]
            ]);
            
        } catch (PDOException $e) {
            $this->conn->rollBack();
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Helper function to insert cash denominations
    private function insertCashDenominations($cashId, $denominations) {
        $denominationSql = "INSERT INTO cash_denominations 
                           (denomination_id, cash_id, denomination_value, quantity) 
                           VALUES (:denomination_id, :cash_id, :denomination_value, :quantity)";
        
        $denominationStmt = $this->conn->prepare($denominationSql);
        
        foreach ($denominations as $denomination) {
            if (isset($denomination['value']) && isset($denomination['quantity']) && $denomination['quantity'] > 0) {
                $denominationStmt->bindValue(':denomination_id', $this->generateUUID());
                $denominationStmt->bindValue(':cash_id', $cashId);
                $denominationStmt->bindValue(':denomination_value', $denomination['value']);
                $denominationStmt->bindValue(':quantity', $denomination['quantity']);
                $denominationStmt->execute();
            }
        }
    }

    // Helper function to get cash denominations
    private function getCashDenominations($cashId) {
        $sql = "SELECT 
                    denomination_id,
                    denomination_value,
                    quantity,
                    total_amount
                FROM cash_denominations 
                WHERE cash_id = :cash_id 
                ORDER BY denomination_value DESC";
        
        $stmt = $this->conn->prepare($sql);
        $stmt->bindValue(':cash_id', $cashId);
        $stmt->execute();
        
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

            // Helper function to calculate expected cash
    private function calculateExpectedCash($shiftId, $closingCash) {
        // Get shift details
        $shiftSql = "SELECT cs.user_id, cs.counter_id, cs.shift_start 
                    FROM cashier_shifts cs 
                    WHERE cs.shift_id = :shift_id";
        
        $shiftStmt = $this->conn->prepare($shiftSql);
        $shiftStmt->bindValue(':shift_id', $shiftId);
        $shiftStmt->execute();
        $shift = $shiftStmt->fetch(PDO::FETCH_ASSOC);

        if (!$shift) {
            return ['expected_cash' => 0, 'variance' => 0];
        }

        // Get total sales during shift
        $salesSql = "SELECT COALESCE(SUM(total_amount), 0) as total_sales 
                    FROM sales 
                    WHERE user_id = :user_id 
                    AND counter_id = :counter_id 
                    AND sale_date BETWEEN :shift_start AND NOW()";
        
        $salesStmt = $this->conn->prepare($salesSql);
        $salesStmt->bindValue(':user_id', $shift['user_id']);
        $salesStmt->bindValue(':counter_id', $shift['counter_id']);
        $salesStmt->bindValue(':shift_start', $shift['shift_start']);
        $salesStmt->execute();
        $sales = $salesStmt->fetch(PDO::FETCH_ASSOC);

        // Get opening cash
        $cashSql = "SELECT opening_cash FROM cash_counts WHERE shift_id = :shift_id";
        $cashStmt = $this->conn->prepare($cashSql);
        $cashStmt->bindValue(':shift_id', $shiftId);
        $cashStmt->execute();
        $cash = $cashStmt->fetch(PDO::FETCH_ASSOC);

        $openingCash = $cash ? $cash['opening_cash'] : 0;
        $expectedCash = $openingCash + $sales['total_sales'];
        $variance = $closingCash - $expectedCash;

        return [
            'expected_cash' => $expectedCash,
            'variance' => $variance
        ];
    }

    // Helper function to get shift details
    private function getShiftDetails($shiftId) {
        $sql = "SELECT 
                    cs.shift_id,
                    cs.user_id,
                    cs.location_id,
                    cs.counter_id,
                    cs.shift_date,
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
                    
                    -- Cash information
                    cc.cash_id,
                    cc.opening_cash,
                    cc.closing_cash,
                    cc.expected_cash,
                    cc.variance,
                    cc.created_at as cash_created,
                    cc.updated_at as cash_updated,
                    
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
                    ) as total_items_sold
                    
                FROM cashier_shifts cs
                INNER JOIN users u ON cs.user_id = u.user_id
                INNER JOIN locations l ON cs.location_id = l.location_id
                INNER JOIN counters c ON cs.counter_id = c.counter_id
                LEFT JOIN cash_counts cc ON cs.shift_id = cc.shift_id
                WHERE cs.shift_id = :shift_id";

        $stmt = $this->conn->prepare($sql);
        $stmt->bindValue(':shift_id', $shiftId);
        $stmt->execute();
        
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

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
                
                if ($date) {
                    $whereConditions[] = "cs.shift_date = :shift_date";
                    $params[':shift_date'] = $date;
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
                        cs.shift_date,
                        cs.shift_start,
                        cs.shift_end,
                        
                        -- Cashier information
                        u.full_name as cashier_name,
                        
                        -- Location information
                        l.location_name,
                        
                        -- Counter information
                        c.counter_name,
                        
                        -- Sales Summary (Total Sales Only)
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
                        cs.shift_date, cs.shift_start, cs.shift_end,
                        u.full_name, l.location_name, c.counter_name
                    ORDER BY cs.shift_date DESC, cs.shift_start DESC";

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
        
    case "updateShiftCash":
        $cashierShift->updateShiftCash($json);
        break;

    case "getSalesByCounterShift":
        $cashierShift->getSalesByCounterShift($json);
        break;

    case "getCashDenominationBreakdown":
        $cashierShift->getCashDenominationBreakdown($json);
        break;

    case "updateCashDenominations":
        $cashierShift->updateCashDenominations($json);
        break;
        
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation. Available operations: startShift, endShift, getActiveShifts, getShiftHistory, getShiftDetails, getTodayShiftsSummary, updateShiftCash, getSalesByCounterShift, getCashDenominationBreakdown, updateCashDenominations'
        ]);
}
?>