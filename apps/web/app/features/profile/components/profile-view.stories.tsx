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

// ─── Peor caso (break-ui) ────────────────────────────────────────────────────
// Valores reales o en el límite de la base: nombre de 60, usuario de 24, bio de 280 con saltos y un link, cotización de 100.

const worstAuthor = { username: "aleksandra_wisniewska_k", displayName: "Aleksandra", avatarUrl: null };
const worstProfile: PublicProfile = {
  username: "aleksandra_wisniewska_k",
  displayName: "Aleksandra Wiśniewska-Kowalczyk de la Fuente Valenzuela",
  // Una foto del proveedor que ya no existe: tiene que caer en la inicial.
  avatarUrl: "https://cdn.discordapp.com/avatars/000000000000000000/borrada.png",
  bio: "Hago streaming de simuladores y armo PCs para amigos.\nMis videos: https://www.youtube.com/@aleksandrawisniewskakowalczyk/streams\nSi me escribes por un armado, dime presupuesto y para qué lo vas a usar, así no te recomiendo una RTX 5090 para Excel. Respondo los fines de semana, con paciencia.",
  createdAt: "2026-01-01T03:00:00.000Z",
};

const [demo] = publicQuotes;
const worstQuotes: PublicQuote[] = [
  {
    ...demo,
    id: "W1LONGNAME",
    author: worstAuthor,
    name: "Workstation para edición de video 4K en DaVinci Resolve con dos monitores y almacenamiento rápido",
    itemCount: 14,
    likeCount: 1284,
    totalCash: 12_489_990,
    highlights: [
      { category: "cpu", name: "AMD Ryzen Threadripper PRO 7995WX 96-Core 5.1GHz sTR5" },
      { category: "gpu", name: "ASUS ROG Astral GeForce RTX 5090 32GB GDDR7 OC Edition White" },
    ],
    ramGb: 256,
    storageGb: 16000,
  },
  {
    ...demo,
    id: "W2EMPTYPC0",
    author: worstAuthor,
    name: "PC",
    visibility: "private",
    itemCount: 1,
    likeCount: 0,
    // Un solo componente sin stock ni foto: no suma total ni trae imágenes.
    totalCash: 0,
    images: [],
    highlights: [],
    ramGb: null,
    storageGb: null,
  },
  {
    ...demo,
    id: "W3UNBREAKB",
    author: worstAuthor,
    name: "Build_streaming_RTX5090_9950X3D_custom_loop_final_v3",
    visibility: "unlisted",
    itemCount: 9,
    likeCount: 1,
    images: demo.images.slice(0, 1),
  },
  {
    ...demo,
    id: "W4EMOJI000",
    author: worstAuthor,
    name: "🎮 Gamer 1440p para mi hijo (regalo de Navidad)",
    likeCount: 37,
  },
];

export const PeorCaso: Story = {
  name: "Peor caso",
  parameters: { session: sessions.user },
  render: () => <ProfileView profile={worstProfile} isOwner quotes={worstQuotes} total={worstQuotes.length} />,
};

/** Todo en 1: una cotización con un me gusta, sin foto y con un nombre que parte con emoji. */
export const Una: Story = {
  name: "Una de cada cosa",
  render: () => (
    <ProfileView
      profile={{ ...ana, displayName: "🦊 Jo", username: "jo_", avatarUrl: null, bio: null }}
      isOwner={false}
      quotes={[{ ...worstQuotes[3], likeCount: 1 }]}
      total={1}
    />
  ),
};

/** El perfil carga 50; quien tiene 137 tiene que ver 137, no 50. */
export const Muchas: Story = {
  name: "137 cotizaciones",
  render: () => (
    <ProfileView
      profile={ana}
      isOwner={false}
      quotes={Array.from({ length: 50 }, (_, i) => ({
        ...quotes[i % quotes.length],
        id: `M${i}`,
        visibility: "public" as const,
      }))}
      total={137}
    />
  ),
};
