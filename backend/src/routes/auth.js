const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const pool = require('../db/pool');
const {
  isNonEmptyString,
  isLogin,
  isPassword,
  isFullNameRu,
  isPhoneRu,
  isEmail,
  pickSafeUser,
} = require('../utils/validators');

const router = express.Router();

const ADMIN_LOGIN = 'adminka';
const ADMIN_PASSWORD = 'cleanservic';

function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '2h' });
}

// Регистрация пользователя
router.post('/register', async (req, res) => {
  try {
    const { login, password, fullName, phone, email } = req.body;

    if (!isNonEmptyString(login)) return res.status(400).json({ message: 'Логин обязателен' });
    if (!isLogin(login)) return res.status(400).json({ message: 'Логин: латиница/цифры/_, 3–50 символов' });

    if (!isNonEmptyString(password)) return res.status(400).json({ message: 'Пароль обязателен' });
    if (!isPassword(password)) return res.status(400).json({ message: 'Пароль должен быть минимум 8 символов' });

    if (!isNonEmptyString(fullName)) return res.status(400).json({ message: 'ФИО обязательно' });
    if (!isFullNameRu(fullName)) return res.status(400).json({ message: 'ФИО: только кириллица и пробелы' });

    if (!isNonEmptyString(phone)) return res.status(400).json({ message: 'Телефон обязателен' });
    if (!isPhoneRu(phone)) return res.status(400).json({ message: 'Телефон: +7(XXX)-XXX-XX-XX' });

    if (!isNonEmptyString(email)) return res.status(400).json({ message: 'Email обязателен' });
    if (!isEmail(email)) return res.status(400).json({ message: 'Некорректный формат email' });

    // запрет на логин админа
    if (login.trim() === ADMIN_LOGIN) {
      return res.status(400).json({ message: 'Этот логин занят' });
    }

    const exists = await pool.query('SELECT id FROM users WHERE login = $1', [login.trim()]);
    if (exists.rows.length > 0) {
      return res.status(409).json({ message: 'Логин уже используется' });
    }

    const passwordHash = await bcrypt.hash(password.trim(), 10);

    const created = await pool.query(
      `INSERT INTO users (login, password_hash, full_name, phone, email)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [login.trim(), passwordHash, fullName.trim(), phone.trim(), email.trim()]
    );

    const user = created.rows[0];
    const token = signToken({ id: user.id, login: user.login, role: 'user' });

    return res.status(201).json({
      message: 'Регистрация успешна',
      token,
      user: pickSafeUser(user),
    });
  } catch (e) {
    return res.status(500).json({ message: 'Ошибка сервера' });
  }
});

// Авторизация (пользователь + админ по фиксированным данным)
router.post('/login', async (req, res) => {
  try {
    const { login, password } = req.body;

    if (!isNonEmptyString(login)) return res.status(400).json({ message: 'Логин обязателен' });
    if (!isNonEmptyString(password)) return res.status(400).json({ message: 'Пароль обязателен' });

    // Админка по ТЗ (без записи в БД)
    if (login.trim() === ADMIN_LOGIN && password.trim() === ADMIN_PASSWORD) {
      const token = signToken({ id: 0, login: ADMIN_LOGIN, role: 'admin' });
      return res.json({
        message: 'Вход администратора выполнен',
        token,
        user: { id: 0, login: ADMIN_LOGIN, role: 'admin' },
      });
    }

    const found = await pool.query('SELECT * FROM users WHERE login = $1', [login.trim()]);
    if (found.rows.length === 0) {
      return res.status(401).json({ message: 'Неверный логин или пароль' });
    }

    const user = found.rows[0];
    const ok = await bcrypt.compare(password.trim(), user.password_hash);
    if (!ok) {
      return res.status(401).json({ message: 'Неверный логин или пароль' });
    }

    const token = signToken({ id: user.id, login: user.login, role: 'user' });

    return res.json({
      message: 'Вход выполнен',
      token,
      user: pickSafeUser(user),
    });
  } catch (e) {
    return res.status(500).json({ message: 'Ошибка сервера' });
  }
});

module.exports = router;
