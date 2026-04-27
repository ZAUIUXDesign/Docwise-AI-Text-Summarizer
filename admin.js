const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticate = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');

// Protect all admin routes
router.use(authenticate);
router.use(adminMiddleware);

// --- User Management ---

// Get all users
router.get('/users', async (req, res, next) => {
    try {
        const result = await db.query('SELECT id, username, email, phone, is_verified, is_admin, created_at FROM users ORDER BY created_at DESC');
        res.json(result.rows);
    } catch (err) {
        next(err);
    }
});

// Update a user (e.g., make admin)
router.put('/users/:id', async (req, res, next) => {
    const { is_admin } = req.body;
    try {
        const result = await db.query(
            'UPDATE users SET is_admin = $1 WHERE id = $2 RETURNING *',
            [is_admin, req.params.id]
        );
        if (result.rowCount === 0) return res.status(404).json({ error: 'User not found' });
        res.json(result.rows[0]);
    } catch (err) {
        next(err);
    }
});

// Delete a user
router.delete('/users/:id', async (req, res, next) => {
    try {
        await db.query('DELETE FROM users WHERE id = $1', [req.params.id]);
        res.json({ message: 'User deleted' });
    } catch (err) {
        next(err);
    }
});

// --- Summary Management ---

// Get all summaries
router.get('/summaries', async (req, res, next) => {
    try {
        const result = await db.query(`
            SELECT s.*, u.username as user_name 
            FROM summaries s 
            LEFT JOIN users u ON s.user_id = u.id 
            ORDER BY s.created_at DESC
        `);
        res.json(result.rows);
    } catch (err) {
        next(err);
    }
});

// Delete a summary
router.delete('/summaries/:id', async (req, res, next) => {
    try {
        await db.query('DELETE FROM summaries WHERE id = $1', [req.params.id]);
        res.json({ message: 'Summary deleted' });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
