CREATE TABLE warehouse_stock_transfer (
    transfer_id CHAR(36) PRIMARY KEY,
    from_warehouse_id CHAR(36) NOT NULL,
    to_warehouse_id CHAR(36) NOT NULL,
    status ENUM('pending','approved','in_transit','completed','cancelled') DEFAULT 'pending',
    created_by CHAR(36) NOT NULL,
    requested_date DATE NOT NULL,
    approved_date DATE,
    dispatched_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (from_warehouse_id) REFERENCES warehouses(warehouse_id),
    FOREIGN KEY (to_warehouse_id) REFERENCES warehouses(warehouse_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE warehouse_stock_transfer_items (
    transfer_item_id CHAR(36) PRIMARY KEY,
    transfer_id CHAR(36) NOT NULL,
    product_id CHAR(36) NOT NULL,
    request_quantity INT NOT NULL,
    unit_price DECIMAL(10,2),
    FOREIGN KEY (transfer_id) REFERENCES warehouse_stock_transfer(transfer_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id)
);