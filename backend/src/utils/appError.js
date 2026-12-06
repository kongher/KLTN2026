class AppError extends Error {
  constructor(message, statusCode = 500, code, affectedBookings) {
    super(message);
    this.statusCode = statusCode;
    this.success = false;
    this.isOperational = true;
    if (code) {
      this.code = code;
    }
    if (affectedBookings) {
      this.affectedBookings = affectedBookings;
    }
  }
}

module.exports = AppError;
