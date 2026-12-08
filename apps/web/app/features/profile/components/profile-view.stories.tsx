import type { PublicProfile, PublicQuote } from "@framerate/contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { publicQuotes, sessions } from "~/shared/storybook/fixtures";
import { ProfileView } from "./profile-view";

/** /perfil y /u/:username: Vitrina, elegida entre tres variantes el 08-12-2026. */
const meta = { title: "Cuenta/Perfil", parameters: { layout: "fullscreen" } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const ana: PublicProfile = {
  username: "ana",
  displayName: "Ana Rojas",
  avatarUrl: "https://cdn.discordapp.com/embed/avatars/1.png",
  bio: "Armo PCs para streaming en Valparaíso. Fan de las fuentes silenciosas y de los gabinetes chicos.",
  createdAt: "2026-09-04T12:00:00.000Z",
};

const author = { username: "ana", displayName: "Ana Rojas", avatarUrl: null };
const dates = ["2026-12-03", "2026-11-21", "2026-11-08", "2026-10-15", "2026-09-28"];
const visibilities: PublicQuote["visibility"][] = ["public", "unlisted", "public", "private", "public"];

/** Las cotizaciones del inicio como si fueran de Ana, con una con link y una privada (sólo las ve ella). */
const quotes: PublicQuote[] = publicQuotes.map((q, i) => ({
  ...q,
  author,
  updatedAt: `${dates[i % dates.length]}T12:00:00.000Z`,
  visibility: visibilities[i % visibilities.length],
}));

export const CabeceraPropio: Story = {
  name: "Perfil propio",
  parameters: { session: sessions.user },
  render: () => <ProfileView profile={ana} isOwner quotes={quotes} />,
};

export const CabeceraPublico: Story = {
  name: "Público, visitante",
  render: () => <ProfileView profile={ana} isOwner={false} quotes={quotes.filter((q) => q.visibility === "public")} />,
};

export const SinCotizaciones: Story = {
  name: "Sin cotizaciones (propio)",
  parameters: { session: sessions.user },
  render: () => <ProfileView profile={ana} isOwner quotes={[]} />,
};

export const SinFotoNiBio: Story = {
  name: "Sin foto ni bio",
  render: () => (
    <ProfileView profile={{ ...ana, avatarUrl: null, bio: null }} isOwner={false} quotes={quotes.slice(0, 1)} />
  ),
};

export const NombreLargo: Story = {
  name: "Nombre largo",
  render: () => (
    <ProfileView
      profile={{ ...ana, displayName: "María Ignacia de los Ángeles Fernández Cortés", username: "mariaignacia_fc" }}
      isOwner
      quotes={quotes}
    />
  ),
};
