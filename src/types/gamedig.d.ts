declare module "gamedig" {
  export interface QueryOptions {
    type: string;
    host: string;
    port: number;
    timeout?: number;
    socketTimeout?: number;
    attemptTimeout?: number;
    maxRetries?: number;
    maxAttempts?: number;
    [key: string]: unknown;
  }

  export interface Player {
    name?: string;
    score?: number;
    duration?: number;
    [key: string]: unknown;
  }

  export interface QueryResult {
    name?: string;
    map?: string;
    players?: number | Player[];
    numplayers?: number;
    maxPlayers?: number;
    maxplayers?: number;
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
    clients?: Player[];
    raw?: {
      header?: Record<string, unknown>;
      info?: Record<string, unknown>;
      rules?: Record<string, unknown>;
      players?: Player[];
    };
    [key: string]: unknown;
  }

  export interface GameDigLike {
    query(options: QueryOptions): Promise<QueryResult>;
  }

  export const GameDig: GameDigLike | undefined;
  export const query: ((options: QueryOptions) => Promise<QueryResult>) | undefined;

  const _default: GameDigLike | undefined;
  export default _default;
}