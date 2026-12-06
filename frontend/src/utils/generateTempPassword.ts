export function generateTempPassword(length = 8) {
  const letters = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const all = letters + digits + letters.toUpperCase();
  let result = letters[Math.floor(Math.random() * letters.length)];
  result += digits[Math.floor(Math.random() * digits.length)];
  for (let i = result.length; i < length; i += 1) {
    result += all[Math.floor(Math.random() * all.length)];
  }
  return result
    .split("")
    .sort(() => Math.random() - 0.5)
    .join("");
}