# Ownables SDK

![ownables](https://github.com/user-attachments/assets/1f0a642a-aaa4-4fdd-8902-7d876e418b3d)

Ownables are CosmWasm smart contracts that define ownership. In addition to running on a Cosmos blockchain, Ownables
can run directly in a wallet and integrate with Base.

The SDK contains examples and tools for developing Ownables.

## Quickstart

```
yarn install
yarn rustup
yarn ownables:build
yarn start
```

Once that is done, navigate to http://localhost:3000/ and connect a wallet (for example MetaMask). You should then see
an empty wallet that is ready to import Ownable packages.

In the wallet, click **Issue an Ownable**, then **Upload Package** and select a zipped package. The packages are located
in the `ownables` folder. After the upload, select the package under **Available Packages** to issue the Ownable.

Please read the [documentation](https://docs.ltonetwork.com/ownables/what-are-ownables) to learn more about Ownables.

# SDK Wallet

The wallet is a React application that can be used to test Ownables.

## Available Scripts

In the project directory, you can run:

### `yarn start`

Runs the app in the development mode. Open [http://localhost:3000](http://localhost:3000) to view it in the browser.
The page will reload if you make edits. You will also see any lint errors in the console.

If filesystem events are unavailable in a worktree or sandbox, use `VITE_USE_POLLING=1 yarn start` to enable file polling.

### `yarn test:e2e`

Runs all Cucumber-based end-to-end tests against the shared local E2E stack.
Start that stack in a separate terminal first:

```bash
yarn test:e2e:setup
```

The setup command builds any missing ZIPs for the wallet's example catalog,
starts Anvil, deploys and configures the test contracts, and starts a
PostgreSQL-backed Hub and Vite. All scenarios use this same
environment. Each setup run writes process and setup logs under
`artifacts/e2e/<run-id>/` and prints that directory when the stack is ready.
The directory remains after cleanup to diagnose failures.

For the headed manual wallet pass, start the same shared stack with normal
wallet connectors instead of the controlled E2E wallet:

```bash
E2E_EXTERNAL_WALLET=1 yarn test:e2e:setup
```

This mode sets `VITE_E2E=0`; it does not create a second stack or change the
Hub, Anvil, contract, or database setup.

### `yarn verify:main-list-discovery`

Runs the accepted Vitest/jsdom verifier for Hub-backed main-list discovery,
strict Hub import origin guards, per-account dismiss persistence, and the
combined imported-plus-available list behavior, including wallet/account
switching while the next discovery fetch is in flight.

### `yarn build`

Builds the app for production to the `build` folder. It correctly bundles React in production mode and optimizes the
build for the best performance.

The build is minified and the filenames include the hashes. Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

> Note: Due to compartibility and version related issues it is preferable to use Node version 20.

# Ownables

## Prerequisites

Rustup, so that you can set up the wasm32 target:

```
curl https://sh.rustup.rs -sSf | sh
curl https://rustwasm.github.io/wasm-pack/installer/init.sh -sSf | sh

rustup default stable
cargo version

rustup update stable

rustup target list --installed
rustup target add wasm32-unknown-unknown
```

Alternatively run `yarn rustup`.

## Build

Build a single package:
```
yarn ownables:build car
```

Build all packages:
```
yarn ownables:build
```

## NFT contracts

Run the Foundry project in an Ownable's `evm/` folder from the SDK root.

```bash
yarn ownables:copy nft my-nft
yarn ownables:nft:test my-nft
yarn ownables:build my-nft
yarn ownables:nft:deploy my-nft --rpc-url https://sepolia.base.org --account issuer.json
```

The starter displays a static widget and binds its Ownable to an ERC-721 token.
`ownables:nft:test` runs both the Solidity and Rust tests. The package build also
builds the Solidity contract selected in `evm/ownable.json` and includes its ABI
under the filename declared in `contract-actions.json`. Foundry dependencies
declared in `evm/dependencies.json` are installed automatically when needed.

The deploy command broadcasts `evm/script/Deploy.s.sol` and records its single
deployed collection in `ownables/my-nft/nft.json`. It updates the NFT network and
address in an existing ZIP's `package.json`. Later package builds include that
same deployment metadata. Issuing the package uses this binding automatically
and mints the NFT to the connected issuer during the issuance procedure.

Widget actions select functions and arguments through the package declaration.
The packaged ABI determines whether the function is payable. For a payable
function, the wallet looks for its `quote` function in that ABI, using the same
arguments and caller. Without a quote the wallet sends zero ETH. A single call can publish multiple
public events, which the Ownable replays in receipt order.

## Examples

### Car

A static Ownable, with a widget that shows an MP4 loop of a car.

![Car Ownable](https://user-images.githubusercontent.com/100821/221386676-a74db23f-db45-4e64-9342-3843a861cba6.gif)

### Potion

An basic stateful Ownable. The potion gets a random color when instantiated. You can
drink a portion of the potion, until it's empty.

![Potion Ownable](https://user-images.githubusercontent.com/100821/221386764-82a7021f-0216-4e8f-9b50-4ccfb2da1993.png)

### Robot

An Ownable to showcase Consumables. The robot will change as it consumes an upgrade.

![Robot Ownable](https://user-images.githubusercontent.com/100821/221386802-c4c6823c-e266-43a4-ad3b-126f6c66b0e5.png)

Consumables are Ownables with a `consume` method. The following Consumables are available for the robot:

#### Paint

A Consumable with a random color. Consume it to change the color of the robot.

![Paint Ownable](https://user-images.githubusercontent.com/100821/221386814-ce9d6595-39d3-4e5a-bfe5-beb598b3403a.png)

#### Antenna

Adds an antenna to the robot. Only one antenna can be added.

![Antenna Ownable](https://user-images.githubusercontent.com/100821/221386914-6159640f-aa7c-4999-8d26-b8ec7d951e3b.png)

#### Speakers

Adds speakers to the robot. Only one set of speakers can be added.

![screenshot-demo ownables info-2023 02 25-21_13_08](https://user-images.githubusercontent.com/100821/221386976-200d047e-ed36-41e1-a674-b34660bf7adb.png)

#### Armor

Adds a shield to the robot. Select Armor in the wallet to forge it. Only one shield can be added.

![Armor Ownable](https://user-images.githubusercontent.com/100821/221386885-7fa3d0f4-8a15-44c6-80a4-c76d71120ab7.png)


## Environment variables

Create a .env file in the project root (or use your existing one) and ensure the following variables are set:

- VITE_E2E
- VITE_E2E_MNEMONIC
- VITE_E2E_ADDRESS_INDEX
- VITE_E2E_RPC_URL
- VITE_HUB
- VITE_RELAY
- VITE_LOCAL
- VITE_OWNABLE_EXAMPLES_URL
- VITE_BUILDER
- VITE_BUILDER_SERVER_WALLETS_ENDPOINT (optional, default: `/api/v1/ServerWalletAddresses`)
- VITE_BUILDER_NETWORK_PARAM (optional, default: `networkId`)
- VITE_WALLETCONNECT_PROJECT_ID

Without a WalletConnect Cloud Project ID, the wallet supports installed browser wallets such as MetaMask. Set a Project ID to also enable WalletConnect and the full list of popular wallets.

Run `node bin/verify-wallet-modal-focus.mjs` to check wallet/network modal focus on desktop and mobile. It uses a regular frontend with `VITE_E2E=0` and a configured Project ID at `WALLET_CONNECT_BASE_URL` (default `http://127.0.0.1:4391`), plus the existing demo stack at `LETSRUNIT_BASE_URL` (default `http://127.0.0.1:4387`).

1) Go to https://cloud.walletconnect.com/ and create a project.
2) Copy the Project ID and set it in your .env:

```
VITE_WALLETCONNECT_PROJECT_ID=your-project-id-here
```

Notes:
- This project uses Vite. Environment variables must be prefixed with VITE_ to be available in the browser.
- `VITE_HUB` is required for active Hub upload, download, delivery-status, inbox discovery, and Hub import flows. It is one Hub origin, such as `https://hub.ownables.me`, without a network path. Hub download URLs are rejected unless their origin matches `new URL(VITE_HUB).origin`.
- `VITE_RELAY` and `VITE_LOCAL` remain legacy-only compatibility knobs and are no longer part of the active Hub receive path.
- On localhost, when `VITE_HUB` is configured, the SDK looks for available ownables at `GET /<network>/inbox/<address>` and renders them directly in the main list with import and dismiss actions. The companion live-update stream is `GET /<network>/streams/inbox/<address>`. The SDK selects `base` or `base-sepolia` from the connected wallet chain; Hub responses retain the canonical CAIP-10 owner for account-scoped state.
- The accepted manual localhost wallet-A-to-wallet-B smoke for this receive path is documented in `DEVELOPMENT.md`.
- If you change .env while the dev server is running, you may need to restart yarn start to pick up the changes.
