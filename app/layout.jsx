import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "@fontsource/barlow-condensed/latin-900-italic.css";
import "./style.css";
export const metadata = {
  title: "RUSH 237 • Course arcade",
  description: "Courses arcade au Cameroun en solo ou entre amis.",
};
export default function Layout({ children }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
