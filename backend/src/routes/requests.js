const express = require('express');
const pool = require('../db/pool');
const { authRequired } = require('../middleware/auth');
const { isNonEmptyString, isEmail, isPhone, isFutureOrNowDate } = require('../utils/validators');

const router = express.Router();

const SERVICES = new Set(['common', 'general', 'post_construction', 'carpet_furniture', 'other']);
const PAYMENTS = new Set(['cash', 'card']);

// История заявок пользователя
router.get('/my', authRequired, async (req, res) => {
  try {
    if (req.user.role !== 'user') {
      return res.status(403).json({ message: 'Доступ запрещён' });
    }

    const result = await pool.query(
      `SELECT id, address, contact_name, contact_phone, contact_email,
              service, other_service_text, desired_at, payment, status, cancel_reason,
              created_at, updated_at
       FROM requests
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    return res.json({ items: result.rows });
  } catch (e) {
    return res.status(500).json({ message: 'Ошибка сервера' });
  }
});

// Создать заявку
router.post('/', authRequired, async (req, res) => {
  try {
    if (req.user.role !== 'user') {
      return res.status(403).json({ message: 'Доступ запрещён' });
    }

    const {
      address,
      contactName,
      contactPhone,
      contactEmail,
      service,
      otherServiceText,
      desiredAt,
      payment,
    } = req.body;

    if (!isNonEmptyString(address)) return res.status(400).json({ message: 'Адрес обязателен' });
    if (!isNonEmptyString(contactName)) return res.status(400).json({ message: 'Контактное лицо обязательно' });
    if (!isPhone(contactPhone)) return res.status(400).json({ message: 'Телефон заполнен некорректно' });
    if (!isEmail(contactEmail)) return res.status(400).json({ message: 'Email заполнен некорректно' });

    if (!isNonEmptyString(service) || !SERVICES.has(service)) {
      return res.status(400).json({ message: 'Выберите вид услуги' });
    }

    if (service === 'other') {
      if (!isNonEmptyString(otherServiceText)) {
        return res.status(400).json({ message: 'Опишите иную услугу' });
      }
    }

    if (!isFutureOrNowDate(desiredAt)) {
      return res.status(400).json({ message: 'Дата/время должны быть корректными' });
    }

    if (!isNonEmptyString(payment) || !PAYMENTS.has(payment)) {
      return res.status(400).json({ message: 'Выберите способ оплаты' });
    }

    const created = await pool.query(
      `INSERT INTO requests
        (user_id, address, contact_name, contact_phone, contact_email,
         service, other_service_text, desired_at, payment)
       VALUES
        ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, address, contact_name, contact_phone, contact_email,
                 service, other_service_text, desired_at, payment, status, cancel_reason,
                 created_at, updated_at`,
      [
        req.user.id,
        address.trim(),
        contactName.trim(),
        contactPhone.trim(),
        contactEmail.trim(),
        service,
        service === 'other' ? otherServiceText.trim() : '',
        new Date(desiredAt),
        payment,
      ]
    );

    return res.status(201).json({
      message: 'Заявка создана',
      item: created.rows[0],
    });
  } catch (e) {
    return res.status(500).json({ message: 'Ошибка сервера' });
  }
});

module.exports = router;
