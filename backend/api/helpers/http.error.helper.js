// Error yang aman ditampilkan ke klien: status HTTP + pesan.
// Error lain dianggap bug dan dijawab 500 generik oleh error.middleware.js.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = { HttpError };
