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

class AssignLocation {
    private function generateUuid() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }

    // Get all assignments with optional filters
    function getAllAssignments($json) {
        include "connection-pdo.php";

        try {
            $filters = [];
            $params = [];
            
            // Build filter conditions
            if (!empty($json['location_id'])) {
                $filters[] = "al.location_id = :location_id";
                $params[':location_id'] = $json['location_id'];
            }
            
            if (!empty($json['user_id'])) {
                $filters[] = "al.user_id = :user_id";
                $params[':user_id'] = $json['user_id'];
            }
            
            if (isset($json['is_active'])) {
                $filters[] = "al.is_active = :is_active";
                $params[':is_active'] = $json['is_active'];
            }
            
            $whereClause = !empty($filters) ? "WHERE " . implode(" AND ", $filters) : "";
            
            $sql = "SELECT 
                        al.*,
                        u.full_name,
                        u.email,
                        u.phone,
                        r.role_name,
                        l.location_name,
                        l.location_type,
                        l.address
                    FROM assign_location al
                    INNER JOIN users u ON al.user_id = u.user_id
                    INNER JOIN roles r ON u.role_id = r.role_id
                    INNER JOIN locations l ON al.location_id = l.location_id
                    $whereClause
                    ORDER BY al.assigned_date DESC, u.full_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $assignments = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Assignments retrieved successfully',
                'data' => $assignments
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get a specific assignment
    function getAssignment($json) {
        include "connection-pdo.php";
        
        try {
            if (empty($json['assign_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: assign_id'
                ]);
                return;
            }

            $sql = "SELECT 
                        al.*,
                        u.full_name,
                        u.email,
                        u.phone,
                        r.role_name,
                        l.location_name,
                        l.location_type
                    FROM assign_location al
                    INNER JOIN users u ON al.user_id = u.user_id
                    INNER JOIN roles r ON u.role_id = r.role_id
                    INNER JOIN locations l ON al.location_id = l.location_id
                    WHERE al.assign_id = :assign_id";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":assign_id", $json['assign_id']);
            $stmt->execute();
            $assignment = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($assignment) {
                echo json_encode([
                    'status' => 'success',
                    'message' => 'Assignment retrieved successfully',
                    'data' => $assignment
                ]);
            } else {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Assignment not found'
                ]);
            }
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Create a new assignment
    function insertAssignment($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            $required = ['user_id', 'location_id', 'assigned_date'];
            foreach ($required as $field) {
                if (empty($json[$field])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => "Missing required field: $field"
                    ]);
                    return;
                }
            }

            // Check if user exists and is a warehouse manager
            $userCheckSql = "SELECT u.*, r.role_name 
                            FROM users u 
                            INNER JOIN roles r ON u.role_id = r.role_id 
                            WHERE u.user_id = :user_id AND r.role_name = 'warehouse_manager'";
            $userCheckStmt = $conn->prepare($userCheckSql);
            $userCheckStmt->bindParam(":user_id", $json['user_id']);
            $userCheckStmt->execute();
            $user = $userCheckStmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$user) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'User not found or is not a Warehouse Manager'
                ]);
                return;
            }

            // Check if location exists and is a warehouse
            $locationCheckSql = "SELECT * FROM locations 
                                WHERE location_id = :location_id 
                                AND location_type = 'Warehouse'";
            $locationCheckStmt = $conn->prepare($locationCheckSql);
            $locationCheckStmt->bindParam(":location_id", $json['location_id']);
            $locationCheckStmt->execute();
            $location = $locationCheckStmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$location) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Location not found or is not a warehouse'
                ]);
                return;
            }

            // Check if assignment already exists
            $existingCheckSql = "SELECT COUNT(*) as count FROM assign_location 
                                WHERE user_id = :user_id 
                                AND location_id = :location_id";
            $existingCheckStmt = $conn->prepare($existingCheckSql);
            $existingCheckStmt->bindParam(":user_id", $json['user_id']);
            $existingCheckStmt->bindParam(":location_id", $json['location_id']);
            $existingCheckStmt->execute();
            $existingCount = $existingCheckStmt->fetch(PDO::FETCH_ASSOC)['count'];
            
            if ($existingCount > 0) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'This user is already assigned to this location'
                ]);
                return;
            }

            $assignId = $this->generateUuid();
            $isActive = isset($json['is_active']) ? (bool)$json['is_active'] : true;

            $sql = "INSERT INTO assign_location (assign_id, user_id, location_id, assigned_date, is_active) 
                    VALUES (:assign_id, :user_id, :location_id, :assigned_date, :is_active)";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":assign_id", $assignId);
            $stmt->bindParam(":user_id", $json['user_id']);
            $stmt->bindParam(":location_id", $json['location_id']);
            $stmt->bindParam(":assigned_date", $json['assigned_date']);
            $stmt->bindParam(":is_active", $isActive, PDO::PARAM_BOOL);
            $stmt->execute();

            $conn->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Assignment created successfully',
                'data' => [
                    'assign_id' => $assignId,
                    'user_id' => $json['user_id'],
                    'location_id' => $json['location_id'],
                    'assigned_date' => $json['assigned_date'],
                    'is_active' => $isActive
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

    // Update an assignment
    function updateAssignment($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            if (empty($json['assign_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: assign_id'
                ]);
                return;
            }

            // Check if assignment exists
            $checkSql = "SELECT * FROM assign_location WHERE assign_id = :assign_id";
            $checkStmt = $conn->prepare($checkSql);
            $checkStmt->bindParam(":assign_id", $json['assign_id']);
            $checkStmt->execute();
            $assignment = $checkStmt->fetch(PDO::FETCH_ASSOC);

            if (!$assignment) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Assignment not found'
                ]);
                return;
            }

            // Build update query dynamically based on provided fields
            $updates = [];
            $params = [':assign_id' => $json['assign_id']];
            
            if (!empty($json['assigned_date'])) {
                $updates[] = "assigned_date = :assigned_date";
                $params[':assigned_date'] = $json['assigned_date'];
            }
            
            if (isset($json['is_active'])) {
                $updates[] = "is_active = :is_active";
                $params[':is_active'] = (bool)$json['is_active'];
            }

            if (empty($updates)) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'No fields to update'
                ]);
                return;
            }

            $sql = "UPDATE assign_location SET " . implode(", ", $updates) . " 
                    WHERE assign_id = :assign_id";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);

            $conn->commit();

            if ($stmt->rowCount() > 0) {
                echo json_encode([
                    'status' => 'success',
                    'message' => 'Assignment updated successfully'
                ]);
            } else {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'No changes made or assignment not found'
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

    // Delete an assignment
    function deleteAssignment($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            if (empty($json['assign_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: assign_id'
                ]);
                return;
            }

            // Check if assignment exists
            $checkSql = "SELECT * FROM assign_location WHERE assign_id = :assign_id";
            $checkStmt = $conn->prepare($checkSql);
            $checkStmt->bindParam(":assign_id", $json['assign_id']);
            $checkStmt->execute();
            $assignment = $checkStmt->fetch(PDO::FETCH_ASSOC);

            if (!$assignment) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Assignment not found'
                ]);
                return;
            }

            $sql = "DELETE FROM assign_location WHERE assign_id = :assign_id";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":assign_id", $json['assign_id']);
            $stmt->execute();

            $conn->commit();

            if ($stmt->rowCount() > 0) {
                echo json_encode([
                    'status' => 'success',
                    'message' => 'Assignment deleted successfully'
                ]);
            } else {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Assignment not found or could not be deleted'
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

    // Get assignments for a specific user
    function getUserAssignments($json) {
        include "connection-pdo.php";

        try {
            if (empty($json['user_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: user_id'
                ]);
                return;
            }

            $isActive = isset($json['is_active']) ? (bool)$json['is_active'] : null;
            
            $sql = "SELECT 
                        al.*,
                        l.location_name,
                        l.location_type,
                        l.address
                    FROM assign_location al
                    INNER JOIN locations l ON al.location_id = l.location_id
                    WHERE al.user_id = :user_id";
            
            if ($isActive !== null) {
                $sql .= " AND al.is_active = :is_active";
            }
            
            $sql .= " ORDER BY al.assigned_date DESC";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":user_id", $json['user_id']);
            
            if ($isActive !== null) {
                $stmt->bindParam(":is_active", $isActive, PDO::PARAM_BOOL);
            }
            
            $stmt->execute();
            $assignments = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'User assignments retrieved successfully',
                'data' => $assignments
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get assignments for a specific location
    function getLocationAssignments($json) {
        include "connection-pdo.php";

        try {
            if (empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            $isActive = isset($json['is_active']) ? (bool)$json['is_active'] : null;
            
            $sql = "SELECT 
                        al.*,
                        u.full_name,
                        u.email,
                        u.phone,
                        r.role_name
                    FROM assign_location al
                    INNER JOIN users u ON al.user_id = u.user_id
                    INNER JOIN roles r ON u.role_id = r.role_id
                    WHERE al.location_id = :location_id";
            
            if ($isActive !== null) {
                $sql .= " AND al.is_active = :is_active";
            }
            
            $sql .= " ORDER BY u.full_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":location_id", $json['location_id']);
            
            if ($isActive !== null) {
                $stmt->bindParam(":is_active", $isActive, PDO::PARAM_BOOL);
            }
            
            $stmt->execute();
            $assignments = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Location assignments retrieved successfully',
                'data' => $assignments
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get active assignments for a user
    function getActiveUserAssignments($json) {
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
                        al.*,
                        l.location_name,
                        l.location_type,
                        l.address
                    FROM assign_location al
                    INNER JOIN locations l ON al.location_id = l.location_id
                    WHERE al.user_id = :user_id AND al.is_active = 1
                    ORDER BY al.assigned_date DESC";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":user_id", $json['user_id']);
            $stmt->execute();
            $assignments = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Active user assignments retrieved successfully',
                'data' => $assignments
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Toggle assignment status
    function toggleAssignmentStatus($json) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            if (empty($json['assign_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: assign_id'
                ]);
                return;
            }

            // Check if assignment exists
            $checkSql = "SELECT * FROM assign_location WHERE assign_id = :assign_id";
            $checkStmt = $conn->prepare($checkSql);
            $checkStmt->bindParam(":assign_id", $json['assign_id']);
            $checkStmt->execute();
            $assignment = $checkStmt->fetch(PDO::FETCH_ASSOC);

            if (!$assignment) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Assignment not found'
                ]);
                return;
            }

            $newStatus = $assignment['is_active'] ? 0 : 1;

            $sql = "UPDATE assign_location SET is_active = :is_active 
                    WHERE assign_id = :assign_id";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":is_active", $newStatus, PDO::PARAM_BOOL);
            $stmt->bindParam(":assign_id", $json['assign_id']);
            $stmt->execute();

            $conn->commit();

            if ($stmt->rowCount() > 0) {
                echo json_encode([
                    'status' => 'success',
                    'message' => 'Assignment status updated successfully',
                    'data' => [
                        'assign_id' => $json['assign_id'],
                        'is_active' => $newStatus
                    ]
                ]);
            } else {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Failed to update assignment status'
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

    // Check if an assignment already exists
    function checkExistingAssignment($json) {
        include "connection-pdo.php";

        try {
            if (empty($json['user_id']) || empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required fields: user_id and location_id'
                ]);
                return;
            }

            $sql = "SELECT 
                        al.*,
                        u.full_name,
                        l.location_name
                    FROM assign_location al
                    INNER JOIN users u ON al.user_id = u.user_id
                    INNER JOIN locations l ON al.location_id = l.location_id
                    WHERE al.user_id = :user_id AND al.location_id = :location_id";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":user_id", $json['user_id']);
            $stmt->bindParam(":location_id", $json['location_id']);
            $stmt->execute();
            $assignment = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($assignment) {
                echo json_encode([
                    'status' => 'exists',
                    'message' => 'Assignment already exists',
                    'data' => $assignment
                ]);
            } else {
                echo json_encode([
                    'status' => 'not_exists',
                    'message' => 'No existing assignment found'
                ]);
            }
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
}

$assignLocation = new AssignLocation();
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
    case "getAllAssignments":
        echo $assignLocation->getAllAssignments($data);
        break;
    case "getAssignment":
        echo $assignLocation->getAssignment($data);
        break;
    case "insertAssignment":
        echo $assignLocation->insertAssignment($data);
        break;
    case "updateAssignment":
        echo $assignLocation->updateAssignment($data);
        break;
    case "deleteAssignment":
        echo $assignLocation->deleteAssignment($data);
        break;
    case "getUserAssignments":
        echo $assignLocation->getUserAssignments($data);
        break;
    case "getLocationAssignments":
        echo $assignLocation->getLocationAssignments($data);
        break;
    case "getActiveUserAssignments":
        echo $assignLocation->getActiveUserAssignments($data);
        break;
    case "toggleAssignmentStatus":
        echo $assignLocation->toggleAssignmentStatus($data);
        break;
    case "checkExistingAssignment":
        echo $assignLocation->checkExistingAssignment($data);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation',
            'available_operations' => [
                'getAllAssignments', 
                'getAssignment', 
                'insertAssignment', 
                'updateAssignment', 
                'deleteAssignment',
                'getUserAssignments', 
                'getLocationAssignments', 
                'getActiveUserAssignments',
                'toggleAssignmentStatus',
                'checkExistingAssignment'
            ]
        ]);
}
?>