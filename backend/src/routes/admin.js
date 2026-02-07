const express = require('express');
const pool = require('../db/pool');
const { authRequired, adminOnly } = require('../middleware/auth');
const { isNonEmptyString } = require('../utils/validators');

const router = express.Router();

const STATUSES = new Set(['new', 'in_progress', 'done', 'canceled']);

// список всех заявок, фильтр по статусу, пагинация
router.get('/requests', authRequired, adminOnly, async (req, res) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(20, Math.max(1, Number(req.query.limit || 10)));
    const offset = (page - 1) * limit;

    const where = [];
    const params = [];

    if (status && STATUSES.has(status)) {
      params.push(status);
      where.push(`r.status = $${params.length}`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const totalRes = await pool.query(
      `SELECT COUNT(*)::int AS cnt
       FROM requests r
       ${whereSql}`,
      params
    );

    params.push(limit);
    params.push(offset);

    const listRes = await pool.query(
      `SELECT r.id, r.address, r.contact_name, r.contact_phone, r.contact_email,
              r.service, r.other_service_text, r.desired_at, r.payment, r.status, r.cancel_reason,
              r.created_at, r.updated_at,
              u.id AS user_id, u.login AS user_login, u.full_name AS user_full_name
       FROM requests r
       JOIN users u ON u.id = r.user_id
       ${whereSql}
       ORDER BY r.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return res.json({
      page,
      limit,
      total: totalRes.rows[0].cnt,
      items: listRes.rows,
    });
  } catch (e) {
    return res.status(500).json({ message: 'Ошибка сервера' });
  }
});

// изменение статуса, при canceled обязателен cancelReason
router.patch('/requests/:id', authRequired, adminOnly, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Некорректный id' });
    }

    const { status, cancelReason } = req.body;

    if (!isNonEmptyString(status) || !STATUSES.has(status)) {
      return res.status(400).json({ message: 'Некорректный статус' });
    }

    if (status === 'canceled') {
      if (!isNonEmptyString(cancelReason)) {
        return res.status(400).json({ message: 'Укажите причину отмены' });
      }
    }

    const updated = await pool.query(
      `UPDATE requests
       SET status = $1,
           cancel_reason = $2
       WHERE id = $3
       RETURNING id, address, contact_name, contact_phone, contact_email,
                 service, other_service_text, desired_at, payment, status, cancel_reason,
                 created_at, updated_at`,
      [status, status === 'canceled' ? cancelReason.trim() : '', id]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ message: 'Заявка не найдена' });
    }

    return res.json({
      message: 'Статус обновлён',
      item: updated.rows[0],
    });
  } catch (e) {
    return res.status(500).json({ message: 'Ошибка сервера' });
  }
});

module.exports = router;
