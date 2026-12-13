export type AppConfig = {
  nodeEnv: string;
  name: string;
  workingDirectory: string;
  frontendDomain?: string;
  clientFrontendUrl: string;
  contractorFrontendUrl: string;
  backendDomain: string;
  port: number;
  host: string;
  apiPrefix: string;
  fallbackLanguage: string;
  headerLanguage: string;
  swaggerUsername: string;
  swaggerPassword: string;
};
