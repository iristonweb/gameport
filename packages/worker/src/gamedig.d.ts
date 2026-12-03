declare module "gamedig" {
  export interface QueryOptions {
    type: string;
    host: string;
    port?: number;
    maxAttempts?: number;
    socketTimeout?: number;
    attemptTimeout?: number;
  }
  export interface QueryResult {
    name?: string;
    map?: string;
    numplayers?: number;
    maxplayers?: number;
    players?: unknown[];
    bots?: unknown[];
  }
  const Gamedig: {
    query(options: QueryOptions): Promise<QueryResult>;
  };
  export default Gamedig;
}
