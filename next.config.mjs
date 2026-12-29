import { networkInterfaces } from "node:os";

// En développement, autorise les appareils du même Wi-Fi à charger le jeu
// depuis l’adresse locale du PC (test sur téléphone).
const local = Object.values(networkInterfaces())
  .flat()
  .filter((n) => n.family === "IPv4" && !n.internal)
  .map((n) => n.address);

export default { devIndicators: false, allowedDevOrigins: local };
