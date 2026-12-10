export function shouldInvalidateAuthentication(
  status: number | undefined,
  skipAuthenticationInvalidation: boolean | undefined,
): boolean {
  return status === 401 && !skipAuthenticationInvalidation;
}
