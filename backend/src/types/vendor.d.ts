// Ambient declarations for runtime dependencies whose @types packages can't
// be installed in this environment (npm registry unreachable). Types cover
// only the surface the backend actually uses — replace with the official
// @types packages once `npm install` works.

declare module 'cors' {
  import type { RequestHandler } from 'express';

  interface CorsOptions {
    origin?:
      | boolean
      | string
      | RegExp
      | Array<string | RegExp>
      | ((origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) => void);
    methods?: string | string[];
    allowedHeaders?: string | string[];
    exposedHeaders?: string | string[];
    credentials?: boolean;
    maxAge?: number;
  }

  function cors(options?: CorsOptions): RequestHandler;
  export default cors;
}

declare module 'jsonwebtoken' {
  export interface JwtPayload {
    userId?: string;
    email?: string;
    role?: string;
    organizationId?: string;
    locationId?: string;
    iat?: number;
    exp?: number;
  }

  export function sign(
    payload: string | object,
    secretOrPrivateKey: string,
    options?: object,
  ): string;
  export function verify(token: string, secretOrPublicKey: string): string | JwtPayload;

  const jwt: {
    sign: typeof sign;
    verify: typeof verify;
  };
  export default jwt;
}
