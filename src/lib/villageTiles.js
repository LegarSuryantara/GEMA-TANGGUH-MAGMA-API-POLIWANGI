import L from "leaflet";

/**
 * Tile layer kartografi desa bergaya peta lokal (canvas), mengikuti prototipe.
 * Dipakai sebagai fallback peta Beranda Warga dan peta mini Dasbor Relawan
 * saat Mode Luring aktif atau tile OpenStreetMap gagal dimuat.
 */
export function createVillageTileLayer() {
  const VillageLayer = L.GridLayer.extend({
    createTile(coords) {
      const tile = document.createElement("canvas");
      const size = this.getTileSize();
      tile.width = size.x;
      tile.height = size.y;
      const ctx = tile.getContext("2d");

      // Basis kartografi pucat
      ctx.fillStyle = "#f4f6f8";
      ctx.fillRect(0, 0, size.x, size.y);

      // Tutupan hijau / taman
      const seed = Math.abs(coords.x * 31 + coords.y * 17 + coords.z * 7);
      if (seed % 3 === 0) {
        ctx.fillStyle = "#e8efe7";
        ctx.beginPath();
        ctx.ellipse(size.x * 0.35, size.y * 0.65, 70, 48, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Kontur topografi halus
      ctx.strokeStyle = "rgba(203, 213, 225, 0.45)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        const yOff = 40 + i * 75 + ((seed * 13) % 25);
        ctx.moveTo(0, yOff);
        ctx.bezierCurveTo(
          size.x * 0.33,
          yOff - 18,
          size.x * 0.66,
          yOff + 22,
          size.x,
          yOff - 6
        );
        ctx.stroke();
      }

      // Sungai biru berkelok
      if ((coords.x + coords.y) % 2 === 0) {
        ctx.strokeStyle = "#c2dcf0";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(0, size.y * 0.72);
        ctx.bezierCurveTo(
          size.x * 0.35,
          size.y * 0.42,
          size.x * 0.68,
          size.y * 0.85,
          size.x,
          size.y * 0.3
        );
        ctx.stroke();
      }

      // Jalan desa
      ctx.strokeStyle = "#dce3eb";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(size.x * 0.18, 0);
      ctx.lineTo(size.x * 0.28, size.y);
      ctx.moveTo(0, size.y * 0.48);
      ctx.lineTo(size.x, size.y * 0.38);
      ctx.moveTo(size.x * 0.62, 0);
      ctx.lineTo(size.x * 0.56, size.y);
      ctx.moveTo(0, size.y * 0.82);
      ctx.lineTo(size.x, size.y * 0.76);
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(size.x * 0.18, 0);
      ctx.lineTo(size.x * 0.28, size.y);
      ctx.moveTo(0, size.y * 0.48);
      ctx.lineTo(size.x, size.y * 0.38);
      ctx.moveTo(size.x * 0.62, 0);
      ctx.lineTo(size.x * 0.56, size.y);
      ctx.moveTo(0, size.y * 0.82);
      ctx.lineTo(size.x, size.y * 0.76);
      ctx.stroke();

      // Blok bangunan halus
      ctx.fillStyle = "#e9eef3";
      ctx.fillRect(size.x * 0.32, size.y * 0.18, 16, 12);
      ctx.fillRect(size.x * 0.36, size.y * 0.26, 12, 10);
      ctx.fillRect(size.x * 0.7, size.y * 0.54, 18, 11);
      ctx.fillRect(size.x * 0.12, size.y * 0.56, 14, 12);

      return tile;
    },
  });

  return new VillageLayer({ tileSize: 256 });
}
