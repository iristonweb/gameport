// gamedig v5 ships NO TypeScript types and there is no @types/gamedig.
// This ambient declaration matches the real v5 API (named export GameDig).
declare module "gamedig" {
  export interface QueryOptions {
    type: string;
    host: string;
    port?: number;
    givenPortOnly?: boolean;
    maxRetries?: number;
    socketTimeout?: number;
    attemptTimeout?: number;
    requestRules?: boolean | string[];
    requestPlayers?: boolean;
    debug?: boolean;
  }
  export interface Player { name: string; raw?: Record<string, unknown> }
  export interface QueryResult {
    name: string;
    map: string;
    password: boolean;
    numplayers: number;
    maxplayers: number;
    players: Player[];
    bots: Player[];
    connect: string;
    ping?: number;
    queryPort?: number;
    raw: Record<string, unknown>;
  }
  export class GameDig {
    static query(options: QueryOptions): Promise<QueryResult>;
  }
}