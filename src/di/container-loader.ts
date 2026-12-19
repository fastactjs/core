import path from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { glob } from 'node:fs/promises';
import { colorTag } from '../internal/utils/index.js';
import type { ContainerInstance, Provider } from './types.js';
import { Container } from './container.js';

/** @internal Loads declarative dependency modules into the container. */
export async function createContainer(): Promise<ContainerInstance> {
  const container = new Container();
  let moduleErrorName: string | undefined;

  try {
    const entryPoint = process.env.pm_exec_path ?? process.argv[1];

    if (!entryPoint) {
      throw new Error('Unable to determine application entry point');
    }

    const runDir = path.dirname(path.resolve(entryPoint));
    const root = findProjectRoot(runDir);
    const config = await loadConfig(root);

    const isTypeScriptRuntime =
      /\.(?:ts|mts|cts)$/.test(entryPoint) ||
      typeof (globalThis as typeof globalThis & { Bun?: unknown }).Bun !==
        'undefined';

    const masks = isTypeScriptRuntime
      ? config.modulesTs && config.modulesTs.length > 0
        ? config.modulesTs
        : ['src/**/*.module.ts']
      : config.modules && config.modules.length > 0
        ? config.modules
        : ['dist/**/*.module.js'];

    for (const mask of masks) {
      const cleanPathMask = mask.startsWith('./') ? mask.slice(2) : mask;
      const modulesGlob = glob(cleanPathMask, {
        cwd: root,
        exclude: (p) =>
          p.includes('node_modules') ||
          p.includes('.git') ||
          (isTypeScriptRuntime ? p.endsWith('.js') : p.endsWith('.ts')),
      });

      for await (const relativePath of modulesGlob) {
        const fullPath = path.resolve(root, relativePath);
        moduleErrorName = fullPath;

        const fileUrl = pathToFileURL(fullPath).href;
        const moduleExport = await import(fileUrl);
        const createContainerModule = moduleExport.createContainerModule;

        if (typeof createContainerModule !== 'function') {
          throw new Error(
            `Missing required "export function createContainerModule() { ... }"`
          );
        }

        const moduleProviders = await createContainerModule();
        if (!Array.isArray(moduleProviders)) {
          throw new Error(
            '"createContainerModule" must return an array of providers'
          );
        }
        addProviders(container, moduleProviders);
      }
    }
  } catch (err) {
    console.error(
      `${colorTag.ERROR} DI auto-load failed: ${err instanceof Error ? err.message : err} in the module: ${moduleErrorName}`
    );
  }

  return container as unknown as ContainerInstance;
}

function addProviders(container: Container, providers: Provider[]): void {
  for (const provider of providers) {
    if ('useValue' in provider) {
      container.registerValue(provider.provide, provider.useValue);
    } else if ('useFactory' in provider) {
      container.register(
        provider.provide,
        provider.useFactory,
        provider.inject ?? []
      );
    } else {
      container.register(
        provider.provide,
        (...deps) => new provider.useClass(...deps),
        provider.inject ?? []
      );
    }
  }
}

function findProjectRoot(startDir: string): string {
  let currentDir = startDir;

  while (currentDir !== path.parse(currentDir).root) {
    if (existsSync(path.join(currentDir, 'package.json'))) {
      return currentDir;
    }
    currentDir = path.dirname(currentDir);
  }
  return startDir;
}

async function loadConfig(
  projectRootDir: string
): Promise<{ modules?: string[]; modulesTs?: string[] }> {
  const extensions = ['.ts', '.js', '.mts', '.mjs', '.cts', '.cjs'];
  let configPath = '';

  for (const ext of extensions) {
    const file = path.join(projectRootDir, `fastact.config${ext}`);
    if (existsSync(file)) {
      configPath = file;
      break;
    }
  }

  if (!configPath) return {};

  try {
    const fileUrl = pathToFileURL(configPath).href;
    const configModule = await import(fileUrl);

    return configModule.default || configModule;
  } catch (err) {
    console.error(
      `${colorTag.ERROR} Failed to load config file: ${err instanceof Error ? err.message : err}`
    );
    return {};
  }
}
