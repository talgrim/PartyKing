// Mirrors PartyKing.Contract.V1.Site.SiteSettingsDto
export type SiteSettingsDto = {
  /** How long a Resistance plot card window waits for the players who hold a card, in seconds; 0 means it never times out. A game may override it. */
  plotWindowTimeoutSeconds: number;
};

/** The shortest plot card timeout, in seconds (0 switches it off); the server rejects less. */
export const MIN_PLOT_WINDOW_TIMEOUT_SECONDS = 10;

/** The longest plot card timeout, in seconds; the server rejects more. */
export const MAX_PLOT_WINDOW_TIMEOUT_SECONDS = 600;
