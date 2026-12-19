import type { FastifyPluginAsync } from 'fastify';
import type { ContainerInstance } from '../di/types.js';

declare module 'fastify' {
  interface FastifyInstance {
    container: ContainerInstance;
  }
}

export const fastactPlugin: FastifyPluginAsync<{
  container: ContainerInstance;
}> = async (fastify, options) => {
  const { container } = options;

  fastify.decorate('container', container);
};