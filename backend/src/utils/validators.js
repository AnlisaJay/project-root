function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

// логин оставляем простым и предсказуемым
function isLogin(value) {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  return /^[a-zA-Z0-9_]{3,50}$/.test(v);
}

function isPassword(value) {
  if (typeof value !== 'string') return false;
  return value.trim().length >= 8;
}

// только кириллица и пробелы
function isFullNameRu(value) {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  return /^[А-Яа-яЁё\s]+$/.test(v) && v.length >= 3;
}

// формат +7(XXX)-XXX-XX-XX
function isPhoneRu(value) {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  return /^\+7\(\d{3}\)-\d{3}-\d{2}-\d{2}$/.test(v);
}

// более гибкая проверка телефона (для контактов в заявках)
// поддерживает разные форматы
function isPhone(value) {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  // Поддержка: +7(XXX)-XXX-XX-XX, 8XXXXXXXXXX, +7XXXXXXXXXX и т.д.
  return /^\+?[78][\d\s\-\(\)]{9,}$/.test(v);
}

function isEmail(value) {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

// Проверка что дата в будущем или сейчас
function isFutureOrNowDate(value) {
  if (!value) return false;
  try {
    const date = new Date(value);
    if (isNaN(date.getTime())) return false;
    // Разрешаем даты начиная со вчерашнего дня (небольшой запас)
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return date >= yesterday;
  } catch {
    return false;
  }
}

function pickSafeUser(userRow) {
  return {
    id: userRow.id,
    login: userRow.login,
    fullName: userRow.full_name,
    phone: userRow.phone,
    email: userRow.email,
    createdAt: userRow.created_at,
  };
}

module.exports = {
  isNonEmptyString,
  isLogin,
  isPassword,
  isFullNameRu,
  isPhoneRu,
  isPhone,
  isEmail,
  isFutureOrNowDate,
  pickSafeUser,
};