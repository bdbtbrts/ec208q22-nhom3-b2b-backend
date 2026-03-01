const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors()); // Cho phép Frontend gọi API
app.use(express.json()); // Đọc dữ liệu JSON gửi lên từ Client

// --- CẤU HÌNH KẾT NỐI POSTGRESQL (RENDER) ---
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: false // Cấu hình bắt buộc cho Render
    }
});

// Kiểm tra kết nối khi khởi động server
pool.connect((err, client, release) => {
    if (err) {
        return console.error('❌ Lỗi kết nối Database:', err.stack);
    }
    console.log('✅ Đã kết nối thành công tới PostgreSQL trên Render!');
    release(); // Giải phóng client về lại Pool
});

// ==========================================================
// CÁC ROUTE API CƠ BẢN (Dựa trên cấu trúc bảng của bạn)
// ==========================================================

// 1. Kiểm tra trạng thái Server
app.get('/', (req, res) => {
    res.json({ message: 'B2B Wholesale Portal API is running smoothly!' });
});

// 2. Lấy danh sách Nhóm khách hàng (Table: customer_groups)
app.get('/api/customer-groups', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM customer_groups ORDER BY created_at DESC');
        res.status(200).json({ success: true, data: result.rows });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Lỗi khi lấy dữ liệu nhóm khách hàng' });
    }
});

// 3. Lấy danh sách Đại lý kèm theo tên nhóm khách hàng (Table: agents JOIN customer_groups)
app.get('/api/agents', async (req, res) => {
    try {
        const query = `
            SELECT a.*, g.name as customer_group_name 
            FROM agents a 
            LEFT JOIN customer_groups g ON a.customer_group_id = g.id
            ORDER BY a.created_at DESC
        `;
        const result = await pool.query(query);
        res.status(200).json({ success: true, count: result.rowCount, data: result.rows });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Lỗi khi lấy dữ liệu đại lý' });
    }
});

// 4. Thêm mới một Đại lý (Table: agents)
app.post('/api/agents', async (req, res) => {
    const { company_name, tax_id, phone_number, email, customer_group_id, type } = req.body;
    
    try {
        const query = `
            INSERT INTO agents (company_name, tax_id, phone_number, email, customer_group_id, type)
            VALUES ($1, $2, $3, $4, $5, $6) 
            RETURNING *;
        `;
        const values = [company_name, tax_id, phone_number, email, customer_group_id, type];
        const result = await pool.query(query, values);
        
        res.status(201).json({ success: true, message: 'Tạo đại lý thành công', data: result.rows[0] });
    } catch (err) {
        console.error(err);
        // Xử lý riêng lỗi trùng Mã số thuế (tax_id là UNIQUE)
        if (err.code === '23505') {
            return res.status(400).json({ success: false, message: 'Mã số thuế này đã tồn tại trong hệ thống' });
        }
        res.status(500).json({ success: false, message: 'Lỗi server khi tạo đại lý' });
    }
});

// 5. Lấy danh sách Sản phẩm (Table: products)
app.get('/api/products', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM products ORDER BY created_at DESC');
        res.status(200).json({ success: true, data: result.rows });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Lỗi khi lấy danh sách sản phẩm' });
    }
});

// Khởi động server
app.listen(PORT, () => {
    console.log(`🚀 Server đang chạy tại: http://localhost:${PORT}`);
});