/** Creates the provider list used to configure a dependency container module. */
export type CreateContainerModule = () =>
  | Provider[]
  | Promise<Provider[]>;

/** The lifetime of a registered dependency. */
export type Lifecycle = 'singleton' | 'scoped' | 'transient';

/** A type that can be instantiated with `new`. */
export type Constructor<T> = new (...args: any[]) => T;

/**
 * A unique symbol used to identify a dependency while retaining its type.
 * The optional `__type` field exists only for TypeScript type inference.
 */
export type InjectionToken<T> = symbol & {
  readonly __type?: T;
};

/**
 * A dependency identifier accepted by the container's registration and
 * resolution methods.
 */
export type Token<T> = Constructor<T> | InjectionToken<T> | string;

export type Factory<T, Deps extends any[] = any[]> = (...deps: Deps) => T;

export interface DepEntry<T> {
  factory: Factory<T>;
  deps: Token<any>[];
  lifecycle: Lifecycle;
  instance?: T;
  isInitialized: boolean;
}

/**
 * Declarative description of a dependency the container should register.
 * Choose a class, an existing value, or a factory as its source.
 */
export type Provider<T = any> =
  | ClassProvider<T>
  | ValueProvider<T>
  | FactoryProvider<T>;

interface BaseProvider<T> {
  /**
   * Token used by other dependencies to request this provider.
   */
  provide: Token<T>;
}

export interface ClassProvider<T> extends BaseProvider<T> {
  /**
   * Class the container constructs when this token is requested.
   */
  useClass: new (...args: any[]) => T;
  /**
   * Tokens for constructor arguments, listed in the same order as the
   * class constructor parameters.
   */
  inject?: Token<any>[];
}

export interface ValueProvider<T> extends BaseProvider<T> {
  /** Ready-to-use value associated with the token. */
  useValue: T;
}

export interface FactoryProvider<T> extends BaseProvider<T> {
  /** Creates the dependency; asynchronous factories are supported. */
  useFactory: (...args: any[]) => T | Promise<T>;
  /** Tokens resolved and passed to the factory in argument order. */
  inject?: Token<any>[];
}

export interface ContainerInstance {
  get<T>(token: InjectionToken<T>): T;
}

export interface ScopedContainerInstance {
  get<T>(token: InjectionToken<T>): T;
}
