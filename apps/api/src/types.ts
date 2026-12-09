export type AppConfig = {
  jwtSecret: string;
  eventsSecret: string;
  webOrigin: string;
  apiSelfUrl: string;
};

export type AuthContext = {
  userId: string;
  contractorId: string;
  role: "owner" | "office_staff";
};

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}
