# Terminal 1 (Servidor blockchain)
cd ~/Documents/TFG/blockchain && npm install && npx hardhat node

# Terminal 2 (Servidor web)
cd ~/Documents/TFG/blockchain/ && npx hardhat run ignition/modules/deployFactory.ts --network localhost | tail -1 | awk '{printf "const FACTORY_ADDRESS = \"%s\";\n\nexport default FACTORY_ADDRESS;", $NF}' > ../frontend/src/contract/factoryAddress.ts && npx hardhat run ignition/modules/deployMockPriceFeed.ts --network localhost | tail -1 | awk '{printf "const PRICE_FEED_ADDRESS = \"%s\";\n\nexport default PRICE_FEED_ADDRESS;", $NF}' > ../frontend/src/contract/priceFeedAddress.ts && cd ~/Documents/TFG/frontend/ && pnpm install && pnpm dev
