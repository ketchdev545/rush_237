import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "@fontsource/barlow-condensed/latin-900-italic.css";
import "./style.css";

const title = "RUSH 237 • Course arcade";
const description =
  "Courses arcade à Kribi, Douala, Yaoundé, sous l’océan et dans l’espace, en solo ou entre amis.";

export const metadata = {
  // Sur Vercel, l’adresse du site est détectée automatiquement.
  ...(process.env.NEXT_PUBLIC_SITE_URL && {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL),
  }),
  title,
  description,
  appleWebApp: {
    capable: true,
    title: "Rush 237",
    statusBarStyle: "black-translucent",
  },
  openGraph: { title, description, type: "website", locale: "fr_FR" },
  twitter: { card: "summary_large_image", title, description },
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#09081a",
};

export default function Layout({ children }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
