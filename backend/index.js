const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Database Connection
const db = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

db.connect(err => {
    if (err) {
        console.error('Error connecting to MySQL:', err);
        return;
    }
    console.log('Connected to MySQL database');
    
    // Create tables if they don't exist
    const createUsersTable = `
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            email VARCHAR(255) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            schoolName VARCHAR(255)
        )
    `;
    const createSchoolsTable = `
        CREATE TABLE IF NOT EXISTS schools (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            location VARCHAR(255) NOT NULL,
            principal VARCHAR(255) NOT NULL,
            students INT DEFAULT 0
        )
    `;
    db.query(createUsersTable);
    db.query(createSchoolsTable);
});

// --- AUTH ENDPOINTS ---

app.post('/api/register', async (req, res) => {
    const { email, password, schoolName } = req.body;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const query = 'INSERT INTO users (email, password, schoolName) VALUES (?, ?, ?)';
        db.query(query, [email, hashedPassword, schoolName], (err, result) => {
            if (err) return res.status(400).json({ error: 'User already exists or DB error' });
            res.status(201).json({ message: 'User registered' });
        });
    } catch (e) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    const query = 'SELECT * FROM users WHERE email = ?';
    db.query(query, [email], async (err, results) => {
        if (err || results.length === 0) return res.status(401).json({ error: 'Invalid credentials' });
        
        const user = results[0];
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(401).json({ error: 'Invalid credentials' });
        
        const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '1h' });
        res.json({ token, user: { id: user.id, email: user.email, schoolName: user.schoolName } });
    });
});

// --- SCHOOL CRUD ENDPOINTS ---

app.get('/api/schools', (req, res) => {
    db.query('SELECT * FROM schools', (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

app.post('/api/schools', (req, res) => {
    const { name, location, principal, students } = req.body;
    const query = 'INSERT INTO schools (name, location, principal, students) VALUES (?, ?, ?, ?)';
    db.query(query, [name, location, principal, students], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.status(201).json({ id: result.insertId, name, location, principal, students });
    });
});

app.put('/api/schools/:id', (req, res) => {
    const { name, location, principal, students } = req.body;
    const { id } = req.params;
    const query = 'UPDATE schools SET name=?, location=?, principal=?, students=? WHERE id=?';
    db.query(query, [name, location, principal, students, id], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id, name, location, principal, students });
    });
});

app.delete('/api/schools/:id', (req, res) => {
    db.query('DELETE FROM schools WHERE id = ?', [req.params.id], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Deleted' });
    });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
