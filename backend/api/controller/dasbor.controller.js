// Controller ringkasan Dasbor Relawan Destana.
const { buildDasborSummary } = require("../service/destana.service");

const summary =
  ({ db }) =>
  async (req, res) => {
    const volcanoCode = typeof req.query.volcanoCode === "string" && req.query.volcanoCode.trim()
      ? req.query.volcanoCode.trim().toUpperCase()
      : undefined;
    const data = await buildDasborSummary(db, { volcanoCode });
    res.json(data);
  };

module.exports = { summary };
