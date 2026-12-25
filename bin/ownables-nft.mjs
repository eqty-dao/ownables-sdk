#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [command, name, ...options] = process.argv.slice(2);
if (!['build', 'test', 'deploy'].includes(command) || !name || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(name)) {
  console.error('Usage: yarn ownables:nft:<build|test|deploy> <ownable> [Foundry options]');
  process.exit(1);
}

const root = resolve('ownables', name, 'evm');
if (!existsSync(join(root, 'foundry.toml'))) {
  console.error(`NFT project does not exist: ${root}`);
  process.exit(1);
}

const dependenciesPath = join(root, 'dependencies.json');
if (existsSync(dependenciesPath)) {
  const dependencies = JSON.parse(readFileSync(dependenciesPath, 'utf8'));
  for (const [directory, source] of Object.entries(dependencies)) {
    if (!/^[a-zA-Z0-9_-]+$/.test(directory) || typeof source !== 'string') {
      throw new Error('Invalid Foundry dependency declaration');
    }
    if (!existsSync(join(root, 'lib', directory))) {
      const installed = spawnSync('forge', ['install', '--root', root, '--no-git', source], { stdio: 'inherit' });
      if (installed.status !== 0) process.exit(installed.status ?? 1);
    }
  }
}

const args = command !== 'deploy'
  ? [command, '--root', root]
  : ['script', '--root', root, join(root, 'script', 'Deploy.s.sol'), '--broadcast'];
const startedAt = Date.now();
const result = spawnSync('forge', [...args, ...options], { stdio: 'inherit' });
if (result.error) console.error(result.error.message);
if (result.status !== 0) process.exit(result.status ?? 1);

const configPath = join(root, 'ownable.json');
if (existsSync(configPath)) {
  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  const declaration = JSON.parse(readFileSync(resolve('ownables', name, 'contract-actions.json'), 'utf8'));
  if (typeof config.contract !== 'string' || typeof declaration.abi !== 'string' || !/^[a-zA-Z0-9_-]+\.json$/.test(declaration.abi)) {
    throw new Error('Expected a contract and package ABI filename');
  }
  const inspected = spawnSync('forge', ['inspect', '--root', root, config.contract, 'abi', '--json'], { encoding: 'utf8' });
  if (inspected.status !== 0) {
    console.error(inspected.stderr);
    process.exit(inspected.status ?? 1);
  }
  const contractAbi = JSON.parse(inspected.stdout);
  const assets = resolve('ownables', name, 'assets');
  writeFileSync(join(assets, declaration.abi), `${JSON.stringify(contractAbi, null, 2)}\n`);
}
if (command === 'test' && existsSync(resolve('ownables', name, 'Cargo.toml'))) {
  const tested = spawnSync('cargo', ['test', '--manifest-path', resolve('ownables', name, 'Cargo.toml'), '--lib'], { stdio: 'inherit' });
  if (tested.status !== 0) process.exit(tested.status ?? 1);
}
if (command !== 'deploy') process.exit(0);

try {
  const broadcastRoot = join(root, 'broadcast', 'Deploy.s.sol');
  const reports = readdirSync(broadcastRoot)
    .map((chain) => join(broadcastRoot, chain, 'run-latest.json'))
    .filter((path) => existsSync(path) && statSync(path).mtimeMs >= startedAt - 1000);
  if (reports.length !== 1) throw new Error('Expected one confirmed deployment report');
  const report = JSON.parse(readFileSync(reports[0], 'utf8'));
  const deployments = report.transactions.filter((tx) => tx.transactionType === 'CREATE' || tx.transactionType === 'CREATE2');
  if (deployments.length !== 1 || !report.receipts?.length || report.receipts.some((receipt) => receipt.status !== '0x1')) {
    throw new Error('Expected one successfully deployed NFT collection');
  }
  const nft = { network: `eip155:${report.chain}`, address: deployments[0].contractAddress };
  if (!/^eip155:[1-9][0-9]*$/.test(nft.network) || !/^0x[0-9a-f]{40}$/i.test(nft.address)) {
    throw new Error('Invalid collection identity in deployment report');
  }
  const packageRoot = resolve('ownables', name);
  writeFileSync(join(packageRoot, 'nft.json'), `${JSON.stringify(nft, null, 2)}\n`);
  const zipPath = resolve('ownables', `${name}.zip`);
  if (existsSync(zipPath)) {
    const manifestPath = join(packageRoot, 'pkg', 'package.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    writeFileSync(manifestPath, `${JSON.stringify({ ...manifest, nft }, null, 2)}\n`);
    const packed = spawnSync('zip', ['-q', '-j', zipPath, manifestPath], { stdio: 'inherit' });
    if (packed.status !== 0) throw new Error('Could not update the Ownable ZIP metadata');
  }
  console.log(`NFT collection saved for ${name}: ${nft.network} ${nft.address}`);
} catch (error) {
  console.error(`Deployment completed but package metadata could not be saved: ${error.message}`);
  process.exit(1);
}
