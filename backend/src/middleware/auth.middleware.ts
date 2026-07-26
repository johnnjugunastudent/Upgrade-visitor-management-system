export const authenticate = (req: any, res: any, next: any) => { next(); };
export const requireRole = (...roles: string[]) => (req: any, res: any, next: any) => { next(); };
