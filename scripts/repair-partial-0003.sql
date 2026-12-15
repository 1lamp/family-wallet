-- فقط برای دیتابیسی اجرا شود که Migration شماره 0003 قبلاً در آن شکست خورده
-- و هنوز هیچ حساب کاربری جدیدی در آن ساخته نشده است.
-- ابتدا از دیتابیس backup بگیرید.
-- این اسکریپت فقط ستون‌های احراز هویت نیمه‌اضافه‌شده توسط Migration ناموفق را برمی‌گرداند.
ALTER TABLE family_members
  DROP INDEX family_members_username_unique,
  DROP COLUMN username,
  DROP COLUMN password_hash,
  DROP COLUMN role,
  DROP COLUMN last_login_at;
