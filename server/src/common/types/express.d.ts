declare global {
  namespace Express {
    interface Request {
      id: string;
      validatedQuery?: unknown;
      user?: { id: string; role: import('../constants/enums').Role };
    }
  }
}

export {};
