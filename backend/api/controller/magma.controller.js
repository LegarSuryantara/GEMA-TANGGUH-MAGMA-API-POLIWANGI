// Data bahaya MAGMA untuk warga. Hanya membaca cache: request tidak pernah memanggil MAGMA.
const { HttpError } = require("../helpers/http.error.helper");
const { buildHazards } = require("../service/hazard.service");

const hazards =
  ({ db }) =>
  async (req, res) => {
    const body = await buildHazards(db);
    if (!body) throw new HttpError(503, "Data MAGMA belum tersedia. Coba lagi nanti.");
    res.json(body);
  };

module.exports = { hazards };
