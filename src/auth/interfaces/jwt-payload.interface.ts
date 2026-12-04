/** Claims signed into every access token. */
export interface JwtPayload {
  /** User id */
  sub: string;
  email: string;
}
