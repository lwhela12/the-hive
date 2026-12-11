/**
 * Authoritative boundary and launch flags for the isolated 2027 HIVE build.
 *
 * All live external integrations (DNA task service, hosted planet launch,
 * email/SMS delivery, Honey Pot provider) default to OFF and fail closed until
 * separately authorized and verified in a hosted 2027 environment.
 */
export type Hive2027BoundaryConfig = {
  vintage: 2026 | 2027;
  liveDnaEnabled: boolean;
  hostedPlanetLaunchEnabled: boolean;
  syntheticTaskAdapterEnabled: boolean;
  liveNotificationsEnabled: boolean;
  liveHoneyPotProviderEnabled: boolean;
};

export function isVintage2027(env: Record<string, string | undefined> = process.env): boolean {
  return env.EXPO_PUBLIC_HIVE_VINTAGE === '2027';
}

export function isLiveDnaEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return isVintage2027(env) && env.EXPO_PUBLIC_HIVE_DNA_ENABLED === 'true';
}

export function isHostedPlanetLaunchEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return isVintage2027(env) && env.EXPO_PUBLIC_HIVE_PLANET_LAUNCH === 'true';
}

/**
 * Local synthetic task adapter is strictly for local fixtures and isolated
 * browser review. It is disabled unless explicitly opted in and never runs
 * alongside a live DNA connection.
 */
export function isSyntheticTaskAdapterEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return (
    isVintage2027(env)
    && !isLiveDnaEnabled(env)
    && env.EXPO_PUBLIC_HIVE_SYNTHETIC_TASKS === 'true'
  );
}

export function getHive2027BoundaryConfig(
  env: Record<string, string | undefined> = process.env,
): Hive2027BoundaryConfig {
  const vintage2027 = isVintage2027(env);
  return {
    vintage: vintage2027 ? 2027 : 2026,
    liveDnaEnabled: isLiveDnaEnabled(env),
    hostedPlanetLaunchEnabled: isHostedPlanetLaunchEnabled(env),
    syntheticTaskAdapterEnabled: isSyntheticTaskAdapterEnabled(env),
    // Email/SMS delivery and live Honey Pot provider remain off in code until
    // hosted provider configuration and Nat's explicit sign-off are complete.
    liveNotificationsEnabled: false,
    liveHoneyPotProviderEnabled: false,
  };
}
