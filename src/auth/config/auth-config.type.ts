export type AuthConfig = {
  appName?: string;
  secret?: string;
  baseUrl: string;
  trustedOrigins: string[];
  enableSchemaSync: boolean;
  bootstrapAdminEmail?: string;
  cookieDomain?: string;
};
