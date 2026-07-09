<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once "connection-pdo.php";

class SecureAuthService {
    // Session timeout: 15 minutes of inactivity (900 seconds)
    private $inactivityTimeout = 900; // seconds
    private $conn;
    private $encryptionKey;
    private $encryptionMethod = 'AES-256-CBC';
    
    public function __construct() {
        global $conn;
        $this->conn = $conn;
        $this->encryptionKey = $this->getEncryptionKey();
    }
    
    private function getEncryptionKey() {
        $key = $_ENV['DB_ENCRYPTION_KEY'] ?? null;
        
        if (!$key) {
            $keyFile = __DIR__ . '/.encryption_key';
            
            if (file_exists($keyFile)) {
                $key = file_get_contents($keyFile);
            } else {
                $key = base64_encode(random_bytes(32));
                file_put_contents($keyFile, $key);
                chmod($keyFile, 0600);
                error_log("WARNING: Generated new encryption key. Store this securely!");
            }
        }
        
        return base64_decode($key);
    }
    
    private function encrypt($data) {
        if (empty($data)) return $data;
        
        $iv = random_bytes(16);
        $encrypted = openssl_encrypt($data, $this->encryptionMethod, $this->encryptionKey, 0, $iv);
        
        if ($encrypted === false) {
            throw new Exception('Encryption failed');
        }
        
        return base64_encode($iv . $encrypted);
    }
    
    private function decrypt($encryptedData) {
        if (empty($encryptedData)) return $encryptedData;
        
        $data = base64_decode($encryptedData);
        if ($data === false) {
            throw new Exception('Invalid encrypted data format');
        }
        
        $iv = substr($data, 0, 16);
        $encrypted = substr($data, 16);
        
        $decrypted = openssl_decrypt($encrypted, $this->encryptionMethod, $this->encryptionKey, 0, $iv);
        
        if ($decrypted === false) {
            throw new Exception('Decryption failed');
        }
        
        return $decrypted;
    }
    
    private function hashToken($token) {
        return hash('sha256', $token);
    }
    
    private function generateUuid() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }

    private function generateToken() {
        return bin2hex(random_bytes(32));
    }

    private function validatePasswordStrength($password) {
        $errors = [];
        
        if (strlen($password) < 8) {
            $errors[] = 'Password must be at least 8 characters long';
        }
        
        if (!preg_match('/[A-Z]/', $password)) {
            $errors[] = 'Password must contain at least one uppercase letter';
        }
        
        if (!preg_match('/[a-z]/', $password)) {
            $errors[] = 'Password must contain at least one lowercase letter';
        }
        
        if (!preg_match('/[0-9]/', $password)) {
            $errors[] = 'Password must contain at least one number';
        }
        
        if (!preg_match('/[^A-Za-z0-9]/', $password)) {
            $errors[] = 'Password must contain at least one special character';
        }
        
        return $errors;
    }

    private function cleanupUserSessions($userId) {
        try {
            $sql = "DELETE FROM user_sessions WHERE user_id = :userId";
            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":userId", $userId);
            $stmt->execute();
            
            $deletedCount = $stmt->rowCount();
            error_log("Cleaned up " . $deletedCount . " sessions for user: " . $userId);
            
            return $deletedCount;
        } catch (Exception $e) {
            error_log("Session cleanup failed: " . $e->getMessage());
            return 0;
        }
    }

    private function cleanupInactiveSessions() {
        try {
            $sql = "DELETE FROM user_sessions 
                    WHERE TIMESTAMPDIFF(SECOND, last_activity, NOW()) > :timeout";
            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":timeout", $this->inactivityTimeout, PDO::PARAM_INT);
            $stmt->execute();
            
            $deletedCount = $stmt->rowCount();
            if ($deletedCount > 0) {
                error_log("Cleaned up " . $deletedCount . " inactive sessions (inactive > " . $this->inactivityTimeout . " seconds)");
            }
            
            return $deletedCount;
        } catch (Exception $e) {
            error_log("Inactive session cleanup failed: " . $e->getMessage());
            return 0;
        }
    }

    // function login($data) {
    //     try {
    //         if (empty($data['email']) || empty($data['password'])) {
    //             echo json_encode([
    //                 'status' => 'error',
    //                 'message' => 'Email and password are required'
    //             ]);
    //             return;
    //         }

    //         $this->conn->beginTransaction();

    //         $sql = "SELECT u.*, r.role_name 
    //                 FROM users u 
    //                 JOIN roles r ON u.role_id = r.role_id 
    //                 WHERE u.email = :email";
    //         $stmt = $this->conn->prepare($sql);
    //         $stmt->bindValue(":email", $data['email']);
    //         $stmt->execute();
    //         $user = $stmt->fetch(PDO::FETCH_ASSOC);

    //         if (!$user) {
    //             $this->conn->rollback();
    //             echo json_encode([
    //                 'status' => 'error',
    //                 'message' => 'Invalid email or password'
    //             ]);
    //             return;
    //         }

    //         if (!$user['is_active']) {
    //             $this->conn->rollback();
    //             echo json_encode([
    //                 'status' => 'error',
    //                 'message' => 'Account inactive'
    //             ]);
    //             return;
    //         }

    //         if (!password_verify($data['password'], $user['password'])) {
    //             $this->conn->rollback();
    //             echo json_encode([
    //                 'status' => 'error',
    //                 'message' => 'Invalid email or password'
    //             ]);
    //             return;
    //         }

    //         if ($user['role_name'] === 'warehouse_manager') {
    //             $locationSql = "SELECT l.location_id, l.location_name, l.address, l.is_main_location
    //                             FROM assign_location al
    //                             JOIN locations l ON al.location_id = l.location_id
    //                             WHERE al.user_id = :userId 
    //                             AND al.is_active = 1 
    //                             AND l.location_type = 'Warehouse'
    //                             AND l.is_active = 1
    //                             LIMIT 1";
    //             $locationStmt = $this->conn->prepare($locationSql);
    //             $locationStmt->bindValue(":userId", $user['user_id']);
    //             $locationStmt->execute();
    //             $location = $locationStmt->fetch(PDO::FETCH_ASSOC);
                
    //             if (!$location) {
    //                 $this->conn->rollback();
    //                 echo json_encode([
    //                     'status' => 'error',
    //                     'message' => 'No warehouse location assigned to this user'
    //                 ]);
    //                 return;
    //             }
                
    //             $user['location_id'] = $location['location_id'];
    //             $user['location_name'] = $location['location_name'];
    //             $user['address'] = $location['address'];
    //             $user['is_main_location'] = $location['is_main_location'];
    //         }

    //         if ($user['must_change_password']) {
    //             $this->conn->rollback();
    //             unset($user['password']);
    //             echo json_encode([
    //                 'status' => 'password_change_required',
    //                 'message' => 'Password change required for first login',
    //                 'data' => $user
    //             ]);
    //             return;
    //         }

    //         $this->conn->commit();

    //         $this->conn->beginTransaction();

    //         // Clean up only THIS user's old sessions
    //         $cleanedSessions = $this->cleanupUserSessions($user['user_id']);

    //         $sessionId = $this->generateUuid();
    //         $token = $this->generateToken();
    //         $tokenHash = $this->hashToken($token);

    //         $encryptedIpAddress = $this->encrypt($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    //         $encryptedUserAgent = $this->encrypt($_SERVER['HTTP_USER_AGENT'] ?? 'unknown');

    //         $sessionSql = "INSERT INTO user_sessions (
    //                         session_id, user_id, token_hash, 
    //                         ip_address, user_agent, created_at, last_activity
    //                     ) VALUES (
    //                         :sessionId, :userId, :tokenHash,
    //                         :ipAddress, :userAgent, NOW(), NOW()
    //                     )";
            
    //         $sessionStmt = $this->conn->prepare($sessionSql);
    //         $sessionStmt->bindValue(":sessionId", $sessionId);
    //         $sessionStmt->bindValue(":userId", $user['user_id']);
    //         $sessionStmt->bindValue(":tokenHash", $tokenHash);
    //         $sessionStmt->bindValue(":ipAddress", $encryptedIpAddress);
    //         $sessionStmt->bindValue(":userAgent", $encryptedUserAgent);
            
    //         $sessionResult = $sessionStmt->execute();
            
    //         if (!$sessionResult) {
    //             error_log("Session insert failed");
    //             error_log("Error info: " . print_r($sessionStmt->errorInfo(), true));
    //             $this->conn->rollback();
    //             throw new Exception('Failed to create session');
    //         }

    //         $this->conn->commit();

    //         error_log("Login successful for user: " . $user['user_id'] . 
    //                 " (cleaned " . $cleanedSessions . " old sessions)" .
    //                 " Session ID: " . $sessionId .
    //                 " Inactivity timeout: " . $this->inactivityTimeout . " seconds");

    //         unset($user['password']);
            
    //         echo json_encode([
    //             'status' => 'success',
    //             'message' => 'Login successful',
    //             'data' => [
    //                 'user' => $user,
    //                 'token' => $token,
    //                 'inactivity_timeout' => $this->inactivityTimeout,
    //                 'server_time' => date('c')
    //             ]
    //         ]);
            
    //     } catch (Exception $e) {
    //         if ($this->conn->inTransaction()) {
    //             $this->conn->rollBack();
    //         }
    //         error_log("Login error: " . $e->getMessage());
    //         echo json_encode([
    //             'status' => 'error',
    //             'message' => 'Authentication failed: ' . $e->getMessage()
    //         ]);
    //     }
    // }
    function login($data) {
        try {
            if (empty($data['email']) || empty($data['password'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Email and password are required'
                ]);
                return;
            }

            $this->conn->beginTransaction();

            $sql = "SELECT u.*, r.role_name 
                    FROM users u 
                    JOIN roles r ON u.role_id = r.role_id 
                    WHERE u.email = :email";
            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":email", $data['email']);
            $stmt->execute();
            $user = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$user) {
                $this->conn->rollback();
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Invalid email or password'
                ]);
                return;
            }

            if (!$user['is_active']) {
                $this->conn->rollback();
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Account inactive'
                ]);
                return;
            }

            if (!password_verify($data['password'], $user['password'])) {
                $this->conn->rollback();
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Invalid email or password'
                ]);
                return;
            }

            // Warehouse assignment logic removed as requested

            if ($user['must_change_password']) {
                $this->conn->rollback();
                unset($user['password']);
                echo json_encode([
                    'status' => 'password_change_required',
                    'message' => 'Password change required for first login',
                    'data' => $user
                ]);
                return;
            }

            $this->conn->commit();

            $this->conn->beginTransaction();

            // Clean up only THIS user's old sessions
            $cleanedSessions = $this->cleanupUserSessions($user['user_id']);

            $sessionId = $this->generateUuid();
            $token = $this->generateToken();
            $tokenHash = $this->hashToken($token);

            $encryptedIpAddress = $this->encrypt($_SERVER['REMOTE_ADDR'] ?? 'unknown');
            $encryptedUserAgent = $this->encrypt($_SERVER['HTTP_USER_AGENT'] ?? 'unknown');

            $sessionSql = "INSERT INTO user_sessions (
                            session_id, user_id, token_hash, 
                            ip_address, user_agent, created_at, last_activity
                        ) VALUES (
                            :sessionId, :userId, :tokenHash,
                            :ipAddress, :userAgent, NOW(), NOW()
                        )";
            
            $sessionStmt = $this->conn->prepare($sessionSql);
            $sessionStmt->bindValue(":sessionId", $sessionId);
            $sessionStmt->bindValue(":userId", $user['user_id']);
            $sessionStmt->bindValue(":tokenHash", $tokenHash);
            $sessionStmt->bindValue(":ipAddress", $encryptedIpAddress);
            $sessionStmt->bindValue(":userAgent", $encryptedUserAgent);
            
            $sessionResult = $sessionStmt->execute();
            
            if (!$sessionResult) {
                error_log("Session insert failed");
                error_log("Error info: " . print_r($sessionStmt->errorInfo(), true));
                $this->conn->rollback();
                throw new Exception('Failed to create session');
            }

            $this->conn->commit();

            unset($user['password']);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Login successful',
                'data' => [
                    'user' => $user,
                    'token' => $token,
                    'inactivity_timeout' => $this->inactivityTimeout,
                    'server_time' => date('c')
                ]
            ]);
            
        } catch (Exception $e) {
            if ($this->conn->inTransaction()) {
                $this->conn->rollBack();
            }
            error_log("Login error: " . $e->getMessage());
            echo json_encode([
                'status' => 'error',
                'message' => 'Authentication failed: ' . $e->getMessage()
            ]);
        }
    }

    function validateSession($data) {
        try {
            if (empty($data['token'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Token is required'
                ]);
                return;
            }

            $token = trim($data['token']);
            $tokenHash = $this->hashToken($token);
            
            // Check if the session exists and get its data
            $sql = "SELECT s.*, u.*, r.role_name,
                    TIMESTAMPDIFF(SECOND, s.last_activity, NOW()) as inactive_seconds
                    FROM user_sessions s
                    JOIN users u ON s.user_id = u.user_id
                    JOIN roles r ON u.role_id = r.role_id
                    WHERE s.token_hash = :tokenHash 
                    AND u.is_active = 1";
            
            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":tokenHash", $tokenHash);
            $stmt->execute();
            $session = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$session) {
                error_log("Session validation failed - no session found for token hash");
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Invalid or expired session',
                    'expired' => true
                ]);
                return;
            }

            $inactiveSeconds = (int)$session['inactive_seconds'];

            // CRITICAL FIX: Check if session has been inactive for MORE THAN timeout
            if ($inactiveSeconds > $this->inactivityTimeout) {
                error_log("Session expired due to inactivity: " . $inactiveSeconds . " seconds (timeout: " . $this->inactivityTimeout . " seconds) for user: " . $session['user_id']);
                
                // Delete only this expired session
                $deleteSql = "DELETE FROM user_sessions WHERE token_hash = :tokenHash";
                $deleteStmt = $this->conn->prepare($deleteSql);
                $deleteStmt->bindValue(":tokenHash", $tokenHash);
                $deleteStmt->execute();
                
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Session expired due to inactivity',
                    'expired' => true,
                    'inactive_duration' => $inactiveSeconds,
                    'timeout_threshold' => $this->inactivityTimeout
                ]);
                return;
            }

            // Session is still valid - DON'T update last_activity here
            // Only updateActivity() should update last_activity

            $remainingSeconds = $this->inactivityTimeout - $inactiveSeconds;
            
            error_log("Session validation successful for user: " . $session['user_id'] . 
                    " - Inactive: " . $inactiveSeconds . "s / Timeout: " . $this->inactivityTimeout . "s / Remaining: " . $remainingSeconds . "s");

            unset($session['password']);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Session valid',
                'data' => [
                    'user' => [
                        'user_id' => $session['user_id'],
                        'email' => $session['email'],
                        'full_name' => $session['full_name'],
                        'role_name' => $session['role_name'],
                        'phone' => $session['phone']
                    ],
                    'last_activity' => $session['last_activity'],
                    'inactivity_timeout' => $this->inactivityTimeout,
                    'remaining_seconds' => $remainingSeconds,
                    'inactive_seconds' => $inactiveSeconds
                ]
            ]);
            
        } catch (Exception $e) {
            error_log("Session validation exception: " . $e->getMessage());
            echo json_encode([
                'status' => 'error',
                'message' => 'Session validation failed: ' . $e->getMessage()
            ]);
        }
    }

    function updateActivity($data) {
        try {
            if (empty($data['token'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Token is required'
                ]);
                return;
            }

            $tokenHash = $this->hashToken($data['token']);
            
            // First check if session exists and is not expired
            $checkSql = "SELECT TIMESTAMPDIFF(SECOND, last_activity, NOW()) as inactive_seconds
                        FROM user_sessions 
                        WHERE token_hash = :tokenHash";
            
            $checkStmt = $this->conn->prepare($checkSql);
            $checkStmt->bindValue(":tokenHash", $tokenHash);
            $checkStmt->execute();
            $sessionCheck = $checkStmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$sessionCheck) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Session not found',
                    'expired' => true
                ]);
                return;
            }
            
            $inactiveSeconds = (int)$sessionCheck['inactive_seconds'];
            
            // Check if already expired
            if ($inactiveSeconds > $this->inactivityTimeout) {
                // Delete expired session
                $deleteSql = "DELETE FROM user_sessions WHERE token_hash = :tokenHash";
                $deleteStmt = $this->conn->prepare($deleteSql);
                $deleteStmt->bindValue(":tokenHash", $tokenHash);
                $deleteStmt->execute();
                
                error_log("Activity update failed - session already expired: " . $inactiveSeconds . "s (timeout: " . $this->inactivityTimeout . "s)");
                
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Session expired',
                    'expired' => true,
                    'inactive_duration' => $inactiveSeconds
                ]);
                return;
            }
            
            // Update activity if session is still valid
            $updateSql = "UPDATE user_sessions 
                        SET last_activity = NOW() 
                        WHERE token_hash = :tokenHash";
            
            $updateStmt = $this->conn->prepare($updateSql);
            $updateStmt->bindValue(":tokenHash", $tokenHash);
            $updateStmt->execute();
            
            if ($updateStmt->rowCount() > 0) {
                error_log("Activity updated - was inactive for: " . $inactiveSeconds . "s (timeout: " . $this->inactivityTimeout . "s)");
                
                echo json_encode([
                    'status' => 'success',
                    'message' => 'Activity updated',
                    'inactive_seconds' => $inactiveSeconds,
                    'remaining_seconds' => $this->inactivityTimeout - $inactiveSeconds
                ]);
            } else {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Failed to update activity'
                ]);
            }
            
        } catch (Exception $e) {
            error_log("Activity update error: " . $e->getMessage());
            echo json_encode([
                'status' => 'error',
                'message' => 'Activity update failed: ' . $e->getMessage()
            ]);
        }
    }

    function logout($data) {
        try {
            if (empty($data['token'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Token is required'
                ]);
                return;
            }

            $tokenHash = $this->hashToken($data['token']);

            $getUserSql = "SELECT user_id FROM user_sessions WHERE token_hash = :tokenHash";
            $getUserStmt = $this->conn->prepare($getUserSql);
            $getUserStmt->bindValue(":tokenHash", $tokenHash);
            $getUserStmt->execute();
            $userData = $getUserStmt->fetch(PDO::FETCH_ASSOC);

            if ($userData) {
                $cleanedCount = $this->cleanupUserSessions($userData['user_id']);
                error_log("Logout completed for user: " . $userData['user_id'] . 
                         " (cleaned " . $cleanedCount . " sessions)");
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Logged out successfully'
            ]);
            
        } catch (Exception $e) {
            error_log("Logout error: " . $e->getMessage());
            echo json_encode([
                'status' => 'error',
                'message' => 'Logout failed: ' . $e->getMessage()
            ]);
        }
    }

    function changeFirstLoginPassword($data) {
        try {
            $this->conn->beginTransaction();
            
            $required = ['user_id', 'current_password', 'new_password'];
            foreach ($required as $field) {
                if (empty($data[$field])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => "Missing required field: $field"
                    ]);
                    return;
                }
            }

            $passwordErrors = $this->validatePasswordStrength($data['new_password']);
            if (!empty($passwordErrors)) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Password validation failed',
                    'errors' => $passwordErrors
                ]);
                return;
            }

            $sql = "SELECT * FROM users WHERE user_id = :userId";
            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":userId", $data['user_id']);
            $stmt->execute();
            $user = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$user) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'User not found'
                ]);
                return;
            }

            if (!password_verify($data['current_password'], $user['password'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Current password is incorrect'
                ]);
                return;
            }

            if (password_verify($data['new_password'], $user['password'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'New password must be different from current password'
                ]);
                return;
            }

            $hashedPassword = password_hash($data['new_password'], PASSWORD_DEFAULT);

            $updateSql = "UPDATE users SET 
                            password = :newPassword, 
                            must_change_password = 0,
                            updated_at = CURRENT_TIMESTAMP
                        WHERE user_id = :userId";
            
            $updateStmt = $this->conn->prepare($updateSql);
            $updateStmt->bindValue(":newPassword", $hashedPassword);
            $updateStmt->bindValue(":userId", $data['user_id']);
            
            if (!$updateStmt->execute()) {
                throw new Exception('Failed to update password');
            }

            $this->cleanupUserSessions($data['user_id']);

            $this->conn->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Password changed successfully'
            ]);

        } catch (Exception $e) {
            $this->conn->rollBack();
            echo json_encode([
                'status' => 'error',
                'message' => 'Password change failed: ' . $e->getMessage()
            ]);
        }
    }

    function cleanupInactiveSessionsPublic() {
        try {
            $deletedCount = $this->cleanupInactiveSessions();

            echo json_encode([
                'status' => 'success',
                'message' => 'Cleanup completed',
                'data' => ['deleted_sessions' => $deletedCount]
            ]);
            
        } catch (Exception $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Cleanup failed: ' . $e->getMessage()
            ]);
        }
    }

    function ping() {
        try {
            echo json_encode([
                'status' => 'success',
                'message' => 'Server is reachable',
                'timestamp' => date('c'),
                'server_time' => time()
            ]);
        } catch (Exception $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Server error: ' . $e->getMessage()
            ]);
        }
    }
}

$auth = new SecureAuthService();
$operation = $_GET['operation'] ?? $_POST['operation'] ?? '';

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

switch ($operation) {
    case "login":
        $auth->login($data);
        break;
    case "changeFirstLoginPassword":
        $auth->changeFirstLoginPassword($data);
        break;
    case "validateSession":
        $auth->validateSession($data);
        break;
    case "updateActivity":
        $auth->updateActivity($data);
        break;
    case "logout":
        $auth->logout($data);
        break;
    case "cleanupInactiveSessions":
        $auth->cleanupInactiveSessionsPublic();
        break;
    case "ping":
        $auth->ping();
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation',
            'available_operations' => [
                'login',
                'changeFirstLoginPassword', 
                'validateSession',
                'updateActivity',
                'logout',
                'cleanupInactiveSessions',
                'ping'
            ]
        ]);
}
?>