#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

function fail(message) {
  console.error(message);
  process.exit(1);
}

function run(cmd, args, options = {}) {
  const result = spawnSync(cmd, args, {
    stdio: 'inherit',
    ...options,
  });

  if (result.error) {
    fail(`Failed to execute ${cmd}: ${result.error.message}`);
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasValidWasmHeader(path) {
  const header = readFileSync(path).subarray(0, 4);
  return (
    header.length === 4 &&
    header[0] === 0x00 &&
    header[1] === 0x61 &&
    header[2] === 0x73 &&
    header[3] === 0x6d
  );
}

function getOwnableExports(path) {
  const wasm = readFileSync(path);
  const module = new WebAssembly.Module(wasm);
  return WebAssembly.Module.exports(module)
    .map((entry) => entry.name)
    .filter((name) => name.startsWith('ownable_'));
}

function hasExpectedAbiExports(path) {
  const exports = getOwnableExports(path);
  return (
    exports.includes('ownable_alloc') &&
    exports.includes('ownable_free') &&
    exports.includes('ownable_instantiate') &&
    exports.includes('ownable_execute') &&
    exports.includes('ownable_query') &&
    exports.includes('ownable_register') &&
    exports.includes('ownable_ingest')
  );
}

function ensureWorkspaceMember(name) {
  const workspacePath = './ownables/Cargo.toml';
  const dir = `./ownables/${name}`;

  if (!existsSync(join(dir, 'Cargo.toml')) && !existsSync(join(dir, 'Cargo.yaml'))) {
    return;
  }

  if (!existsSync(workspacePath)) {
    return;
  }

  const content = readFileSync(workspacePath, 'utf8');
  const memberPattern = new RegExp(`"${escapeRegExp(name)}"`);
  if (memberPattern.test(content)) {
    return;
  }

  const lines = content.split(/\r?\n/);
  let inWorkspace = false;
  let inMembers = false;
  let inserted = false;
  const output = [];

  for (const line of lines) {
    if (/^\[workspace\]/.test(line)) {
      inWorkspace = true;
    }

    if (inWorkspace && !inMembers && /^[\t ]*members[\t ]*=[\t ]*\[/.test(line)) {
      inMembers = true;
      output.push(line);
      continue;
    }

    if (inMembers && /^[\t ]*\]/.test(line)) {
      output.push(`  \"${name}\",`);
      output.push(line);
      inMembers = false;
      inserted = true;
      continue;
    }

    output.push(line);
  }

  if (!inserted) {
    fail(`Unable to insert workspace member '${name}' in ${workspacePath}`);
  }

  writeFileSync(workspacePath, output.join('\n'));
}

function findPackageField(cargoToml, field) {
  const packageBlock = cargoToml.match(/\[package\][\s\S]*?(?=\n\[|$)/);
  if (!packageBlock) {
    return null;
  }

  const fieldRegex = new RegExp(`^${field}\\s*=\\s*\"([^\"]+)\"`, 'm');
  return packageBlock[0].match(fieldRegex)?.[1] ?? null;
}

function buildPackage(name) {
  const dir = `./ownables/${name}`;
  ensureWorkspaceMember(name);
  if (existsSync(join(dir, 'evm', 'foundry.toml'))) {
    run(process.execPath, ['bin/ownables-nft.mjs', 'build', name]);
  }

  const cargoTomlPath = join(dir, 'Cargo.toml');

  if (existsSync(cargoTomlPath)) {
    const cargoToml = readFileSync(cargoTomlPath, 'utf8');
    const packageName = findPackageField(cargoToml, 'name');
    const packageVersion = findPackageField(cargoToml, 'version');
    const packageDescription = findPackageField(cargoToml, 'description') ?? '';

    if (!packageName || !packageVersion) {
      fail(`Unable to determine package name/version from ${cargoTomlPath}`);
    }

    const crateName = packageName.replaceAll('-', '_');
    const wasmPath = `./ownables/target/wasm32-unknown-unknown/release/${crateName}.wasm`;
    const widgetWasmPath = wasmPath.replace(/\.wasm$/, '_widget.wasm');

    rmSync(join(dir, 'pkg'), { recursive: true, force: true });
    mkdirSync(join(dir, 'pkg'), { recursive: true });
    rmSync(wasmPath, { force: true });
    rmSync(widgetWasmPath, { force: true });

    run('cargo', ['build', '-p', packageName, '--target', 'wasm32-unknown-unknown', '--release'], {
      cwd: './ownables',
    });

    if (!hasValidWasmHeader(wasmPath)) {
      fail(`Built wasm is invalid: ${wasmPath}`);
    }
    if (!hasExpectedAbiExports(wasmPath)) {
      fail(`Built wasm uses an unsupported ABI: ${wasmPath}`);
    }

    cpSync(wasmPath, join(dir, 'pkg', 'ownable_bg.wasm'));

    if (!hasValidWasmHeader(join(dir, 'pkg', 'ownable_bg.wasm'))) {
      fail(`Packaged wasm is invalid: ${join(dir, 'pkg', 'ownable_bg.wasm')}`);
    }
    if (!hasExpectedAbiExports(join(dir, 'pkg', 'ownable_bg.wasm'))) {
      fail(`Packaged wasm uses an unsupported ABI: ${join(dir, 'pkg', 'ownable_bg.wasm')}`);
    }

    const packageJson = {
      name: packageName,
      version: packageVersion,
      description: packageDescription,
      ownablesAbi: '1',
      wireFormat: 'cbor',
    };
    const nftDeploymentPath = join(dir, 'nft.json');
    if (existsSync(nftDeploymentPath)) {
      packageJson.nft = JSON.parse(readFileSync(nftDeploymentPath, 'utf8'));
    }

    writeFileSync(join(dir, 'pkg', 'package.json'), `${JSON.stringify(packageJson, null, 2)}\n`);

    run('cargo', ['schema'], { cwd: dir });

    const schemaFiles = readdirSync(join(dir, 'schema'))
      .filter((entry) => entry.endsWith('.json'))
      .map((entry) => join(dir, 'schema', entry));
    const widgetWasm = join(dir, 'pkg', 'widget.wasm');
    const hasWidgetWasm = existsSync(widgetWasmPath);
    if (hasWidgetWasm) cpSync(widgetWasmPath, widgetWasm);

    run('zip', [
      '-r',
      '-j',
      `./ownables/${name}.zip`,
      join(dir, 'assets'),
      join(dir, 'pkg', 'ownable_bg.wasm'),
      ...(hasWidgetWasm ? [widgetWasm] : []),
      join(dir, 'pkg', 'package.json'),
      ...schemaFiles,
      ...(existsSync(join(dir, 'contract-actions.json')) ? [join(dir, 'contract-actions.json')] : []),
    ]);
    return;
  }

  const entries = readdirSync(dir).map((entry) => join(dir, entry));
  run('zip', ['-r', '-j', `./ownables/${name}.zip`, ...entries]);
}

const arg = process.argv[2];

if (arg) {
  buildPackage(arg);
} else {
  const directories = readdirSync('./ownables', { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => name !== 'target');

  for (const name of directories) {
    buildPackage(basename(name));
  }
}
