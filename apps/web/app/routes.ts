import { index, type RouteConfig, route } from "@react-router/dev/routes";

export default [
  index("features/home/pages/home-page.tsx"),

  // Auth
  route("action/auth", "features/auth/pages/auth-action.tsx"),

  // Info
  route("acerca", "features/legal/pages/about-page.tsx"),
  route("privacidad", "features/legal/pages/privacy-page.tsx"),
  route("terminos", "features/legal/pages/terms-page.tsx"),
  route("desarrolladores", "features/developers/pages/developers-page.tsx"),
  route("soporte/:id", "features/support/pages/ticket-page.tsx"),

  // Products & Categories
  route("buscar", "features/search/pages/search-page.tsx"),
  route("populares", "features/search/pages/popular-page.tsx"),
  route("bajadas", "features/search/pages/drops-page.tsx"),
  route("explorar", "features/search/pages/redirect-old-explore.tsx"),
  route("categoria/:slug", "features/category/pages/category-page.tsx"),
  route("producto/:slug", "features/product/pages/product-details.tsx"),
  route("og/producto/:file", "features/product/pages/og-image.ts"),
  route("embed/discord/producto/:slug", "features/product/pages/discord-embed.ts"),
  route("black-friday", "features/black-friday/pages/black-friday-page.tsx"),
  route("cyber", "features/catalog/redirect-old-cyber.tsx"),

  // rutas protegidas (opcionales)
  route("perfil", "features/profile/pages/profile-page.tsx", { id: "profile-me" }),
  route("u/:username", "features/profile/pages/profile-page.tsx", { id: "profile-user" }),
  route("cotizacion/:slug", "features/quote/pages/quote-details.tsx"),
  route("cotizaciones", "features/quote/pages/public-quotes-page.tsx"),

  // rutas privadas (requerir inicio de sesión)
  route("ajustes", "features/settings/pages/layout.tsx", [
    index("features/settings/pages/account.tsx", { id: "settings-index" }),
    route("cuenta", "features/settings/pages/account.tsx", { id: "settings-account" }),
    route("cuenta/unir", "features/settings/pages/merge.tsx"),
    route("preferencias", "features/settings/pages/preferences.tsx"),
    route("tickets", "features/support/pages/my-tickets.tsx"),
  ]),

  // Fase 1: tiendas + flujo de reclamo (URLs en español — el sitio sirve audiencia chilena).
  route("tiendas/:slug", "features/stores/pages/store-page.tsx"),
  route("tiendas/:slug/admin", "features/stores/pages/store-admin.tsx"),
  route("reclamar", "features/stores/pages/claim-page.tsx"),

  // Fase 2: vista standalone de reseñas (mantener mientras Fase 1 no embede
  // <StoreReviewsSection /> en store-page; se conecta en el wiring cross-fase)
  route("tiendas/:slug/resenas", "features/store-reviews/pages/store-reviews-page.tsx"),

  // Redirects 301 desde URLs viejas en inglés. Mantener al menos hasta que
  // expiren los caches públicos y links externos se actualicen.
  route("stores/:slug", "features/stores/pages/redirect-old-store.tsx"),
  route("stores/:slug/admin", "features/stores/pages/redirect-old-store-admin.tsx"),
  route("claim", "features/stores/pages/redirect-old-claim.tsx"),
  route("profile", "features/profile/pages/redirect-old-profile.tsx"),
  route("privacy", "features/legal/pages/redirect-old-privacy.tsx"),
  route("terms", "features/legal/pages/redirect-old-terms.tsx"),
  route("developers", "features/developers/pages/redirect-old-developers.tsx"),
  route("settings/*", "features/settings/pages/redirect-old-settings.tsx"),

  // Admin
  route("admin", "routes/admin.tsx"),
  route("admin/estado", "features/admin-health/pages/health-page.tsx"),
  route("admin/gatekeeper", "features/gatekeeper/pages/review-dashboard.tsx"),
  // Fase 4: moderation
  route("admin/moderation", "features/moderation/pages/moderation-dashboard.tsx"),
  route("admin/users", "features/moderation/pages/users-admin.tsx"),
  // Soporte
  route("admin/support", "features/support/pages/admin-support-page.tsx"),

  // Sólo en desarrollo (el loader responde 404 en producción).
  route("lienzo", "features/canvas/pages/canvas-page.tsx"),
  route("prototipos/tarjeta", "features/prototypes/pages/product-card-prototype.tsx"),
  route("prototipos/filtros-limite", "features/prototypes/filtros-limite/page.tsx"),
  route("prototipos/alerta", "features/prototypes/alerta/page.tsx"),

  route("theme-switcher", "shared/components/theme/theme-switcher.ts"),
  route("lang-switcher", "shared/components/lang/lang-switcher.ts"),
  route("robots.txt", "routes/robots.ts"),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("llms.txt", "routes/llms.ts"),
] satisfies RouteConfig;
