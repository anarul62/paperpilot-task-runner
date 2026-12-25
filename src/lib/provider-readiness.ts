/** Live money movement stays off until each retained provider path has been verified. */
export function providerVerificationReady(): boolean { return false; }

/**
 * AstroPay deposits go live only once the owner has switched the gateway on and
 * saved this site's own merchant and secret keys; every callback must then
 * carry a valid signature made with that secret.
 */
export function astroDepositsReady(settings: { gateway_enabled: boolean; astro_merchant_key: string; astro_secret_key: string }): boolean {
  return settings.gateway_enabled && settings.astro_merchant_key.trim().length > 0 && settings.astro_secret_key.trim().length > 0;
}
