// Jeu installable sur l’écran d’accueil, en plein écran et en paysage.
export default function manifest() {
  return {
    name: "RUSH 237",
    short_name: "Rush 237",
    description:
      "Courses arcade à Kribi, Douala, Yaoundé, sous l’océan et dans l’espace.",
    lang: "fr",
    start_url: "/",
    display: "fullscreen",
    orientation: "landscape",
    background_color: "#09081a",
    theme_color: "#09081a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
