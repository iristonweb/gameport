declare module "gamedig" {
  export interface QueryOptions {
    type: string;
    host: string;
    port: number;
    timeout?: number;
    maxAttempts?: number;
    [key: string]: unknown;
  }
  export interface Player {
    name?: string;
    score?: number;
    duration?: number;
  }
  export interface QueryResult {
    name: string;
    map?: string;
    players?: number;
    maxPlayers?: number;
    bots?: number;
    password?: boolean;
    idle?: number;
    connect?: string;
    version?: string;
    product?: string;
    ping?: number;
    gamemode?: string;
    visibility?: boolean;
    dedicated?: boolean;
    playerCount?: number;
    clients?: Player[];
    raw?: {
      header?: Record<string, unknown>;
      info?: Record<string, unknown>;
      rules?: Record<string, unknown>;
      players?: Player[];
    };
    [key: string]: unknown;
  }
  export function query(options: QueryOptions): Promise<QueryResult>;
  const gamedig: {
    query: typeof query;
    sources: Record<string, unknown>;
    protocols: Record<string, unknown>;
  };
  export default gamedig;
}